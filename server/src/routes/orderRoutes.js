const express = require('express');
const router = express.Router();
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Config = require('../models/Config');
const { authenticateUser } = require('../middleware/auth');
const { isValidEmail, isValidGstin, generateCode } = require('../utils/helpers');
const { sendOrderSuccessEmails, sendOrderFailedEmails } = require('../services/emailService');
const { generateInvoicePdf } = require('../services/invoiceService');

router.use(authenticateUser);

function validateAddress(addr, label) {
  if (!addr) return `${label} is required.`;
  const required = ['addressLine', 'city', 'state', 'country', 'pinCode'];
  for (const field of required) {
    if (!String(addr[field] || '').trim()) {
      return `${label}: ${field} is required.`;
    }
  }
  return null;
}

// POST /api/orders/checkout
router.post('/checkout', async (req, res) => {
  try {
    const {
      customerDetails,
      shippingAddress,
      billingAddress,
      sameAsShipping = true,
      gstDetails,
      paymentSimulation,
    } = req.body;

    if (!['success', 'failed'].includes(paymentSimulation)) {
      return res.status(400).json({ success: false, message: 'Invalid payment simulation option.' });
    }

    if (
      !customerDetails ||
      !String(customerDetails.name || '').trim() ||
      !isValidEmail(customerDetails.email) ||
      !String(customerDetails.mobile || '').trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Customer name, valid email address, and mobile number are required.',
      });
    }

    const shipErr = validateAddress(shippingAddress, 'Shipping address');
    if (shipErr) return res.status(400).json({ success: false, message: shipErr });

    const finalBilling = sameAsShipping ? shippingAddress : billingAddress;
    const billErr = validateAddress(finalBilling, 'Billing address');
    if (billErr) return res.status(400).json({ success: false, message: billErr });

    let normalizedGst = { hasGst: false, businessName: '', gstin: '', businessAddress: '', state: '' };
    if (gstDetails && gstDetails.hasGst) {
      if (
        !String(gstDetails.businessName || '').trim() ||
        !String(gstDetails.businessAddress || '').trim() ||
        !String(gstDetails.state || '').trim()
      ) {
        return res.status(400).json({
          success: false,
          message: 'Business name, business address, and state are required when GST is enabled.',
        });
      }
      if (!isValidGstin(gstDetails.gstin)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid GSTIN format (expected 15-character GSTIN, e.g. 33AABCR1234F1Z5).',
        });
      }
      normalizedGst = {
        hasGst: true,
        businessName: String(gstDetails.businessName).trim(),
        gstin: String(gstDetails.gstin).trim().toUpperCase(),
        businessAddress: String(gstDetails.businessAddress).trim(),
        state: String(gstDetails.state).trim(),
      };
    }

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart || cart.items.length === 0) {
      return res.status(400).json({ success: false, message: 'Your cart is empty.' });
    }

    const config = await Config.getGlobalConfig();
    const orderItems = [];
    let subtotal = 0;
    let totalMrp = 0;
    let taxTotal = 0;

    // 1. Validate all products & variant stocks on backend
    for (const ci of cart.items) {
      const product = await Product.findById(ci.product);
      if (!product || product.status !== 'Active') {
        return res.status(409).json({
          success: false,
          code: 'OUT_OF_STOCK',
          message: `One of the products in your cart is no longer active or available.`,
        });
      }

      const available = product.getVariantStock(ci.colour, ci.size);
      if (available <= 0 || available < ci.quantity) {
        return res.status(409).json({
          success: false,
          code: 'OUT_OF_STOCK',
          message:
            available <= 0
              ? `${product.name} (${ci.colour} / ${ci.size}) is out of stock.`
              : `Insufficient stock for ${product.name} (${ci.colour} / ${ci.size}). Only ${available} available.`,
        });
      }

      const itemTotal = Number((product.offerPrice * ci.quantity).toFixed(2));
      const taxAmount = product.gstApplicable
        ? Number(((itemTotal * (product.gstPercentage || 0)) / 100).toFixed(2))
        : 0;

      subtotal += itemTotal;
      totalMrp += product.mrp * ci.quantity;
      taxTotal += taxAmount;

      orderItems.push({
        product: product._id,
        productId: product.productId,
        name: product.name,
        image: product.images?.[0] || '',
        colour: ci.colour,
        size: ci.size,
        quantity: ci.quantity,
        mrp: product.mrp,
        offerPrice: product.offerPrice,
        gstApplicable: product.gstApplicable,
        gstPercentage: product.gstPercentage,
        itemTotal,
        taxAmount,
      });
    }

    const shippingCharges =
      subtotal >= (config.freeShippingThreshold ?? 999) ? 0 : config.shippingCharge ?? 49;
    const finalPayable = Number((subtotal + taxTotal + shippingCharges).toFixed(2));
    const totalDiscount = Number(Math.max(0, totalMrp - subtotal).toFixed(2));

    const orderId = generateCode('ORD');
    const now = new Date();
    const isSuccess = paymentSimulation === 'success';

    // 2. If payment success, atomically deduct stock before saving order
    const deductedItems = [];
    if (isSuccess) {
      for (const item of orderItems) {
        const updated = await Product.findOneAndUpdate(
          {
            _id: item.product,
            status: 'Active',
            variants: {
              $elemMatch: {
                colour: item.colour,
                size: item.size,
                stock: { $gte: item.quantity },
              },
            },
          },
          { $inc: { 'variants.$.stock': -item.quantity } },
          { new: true }
        );

        if (!updated) {
          // Rollback already-deducted items
          for (const prev of deductedItems) {
            await Product.updateOne(
              {
                _id: prev.product,
                variants: { $elemMatch: { colour: prev.colour, size: prev.size } },
              },
              { $inc: { 'variants.$.stock': prev.quantity } }
            );
          }
          return res.status(409).json({
            success: false,
            code: 'OUT_OF_STOCK',
            message: `${item.name} (${item.colour} / ${item.size}) went out of stock during checkout.`,
          });
        }
        deductedItems.push(item);
      }
    }

    const order = await Order.create({
      orderId,
      user: req.user._id,
      items: orderItems,
      customerDetails: {
        name: String(customerDetails.name).trim(),
        email: String(customerDetails.email).trim().toLowerCase(),
        mobile: String(customerDetails.mobile).trim(),
      },
      billingAddress: {
        addressLine: String(finalBilling.addressLine).trim(),
        city: String(finalBilling.city).trim(),
        state: String(finalBilling.state).trim(),
        country: String(finalBilling.country).trim(),
        pinCode: String(finalBilling.pinCode).trim(),
      },
      shippingAddress: {
        addressLine: String(shippingAddress.addressLine).trim(),
        city: String(shippingAddress.city).trim(),
        state: String(shippingAddress.state).trim(),
        country: String(shippingAddress.country).trim(),
        pinCode: String(shippingAddress.pinCode).trim(),
      },
      sameAsShipping: Boolean(sameAsShipping),
      gstDetails: normalizedGst,
      pricing: {
        subtotal: Number(subtotal.toFixed(2)),
        totalMrp: Number(totalMrp.toFixed(2)),
        totalDiscount,
        taxTotal: Number(taxTotal.toFixed(2)),
        shippingCharges: Number(shippingCharges.toFixed(2)),
        finalPayable,
      },
      paymentStatus: isSuccess ? 'Success' : 'Failed',
      orderStatus: isSuccess ? 'On Process' : 'Pending Payment',
      visibleToUser: isSuccess,
      stockDeducted: isSuccess,
      invoice: isSuccess
        ? { invoiceNumber: generateCode('INV'), generatedAt: now }
        : { invoiceNumber: null, generatedAt: null },
      statusHistory: [
        {
          status: isSuccess ? 'On Process' : 'Pending Payment',
          paymentStatus: isSuccess ? 'Success' : 'Failed',
          note: isSuccess
            ? 'Payment successful; order placed and moved to On Process'
            : 'Payment failed during simulated checkout',
          updatedByType: 'System',
          updatedByName: 'Checkout Engine',
          timestamp: now,
        },
      ],
    });

    // Clear cart only on successful order
    if (isSuccess) {
      cart.items = [];
      await cart.save();
    }

    // Send emails safely without failing or duplicating order
    const emailLogs = isSuccess
      ? await sendOrderSuccessEmails(order)
      : await sendOrderFailedEmails(order);

    await Order.updateOne({ _id: order._id }, { $push: { emailLog: { $each: emailLogs } } });

    return res.status(201).json({
      success: true,
      paymentStatus: order.paymentStatus,
      order: {
        _id: order._id,
        orderId: order.orderId,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        pricing: order.pricing,
        invoice: order.invoice,
        createdAt: order.createdAt,
      },
      message: isSuccess
        ? 'Order placed successfully!'
        : 'Payment failed. Order recorded for admin review; no stock was deducted.',
    });
  } catch (err) {
    console.error('Checkout error:', err);
    return res.status(500).json({ success: false, message: 'Checkout processing failed.' });
  }
});

// GET /api/orders/my-summary - User Dashboard overview
router.get('/my-summary', async (req, res) => {
  try {
    const userId = req.user._id;
    const [totalSuccessful, processing, shipped, delivered, recentOrders] = await Promise.all([
      Order.countDocuments({ user: userId, visibleToUser: true, paymentStatus: 'Success' }),
      Order.countDocuments({ user: userId, visibleToUser: true, orderStatus: 'On Process' }),
      Order.countDocuments({ user: userId, visibleToUser: true, orderStatus: 'Shipped' }),
      Order.countDocuments({ user: userId, visibleToUser: true, orderStatus: 'Delivered' }),
      Order.find({ user: userId, visibleToUser: true })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('orderId createdAt items pricing paymentStatus orderStatus invoice shipment'),
    ]);

    return res.json({
      success: true,
      summary: {
        totalSuccessfulOrders: totalSuccessful,
        processingOrders: processing,
        shippedOrders: shipped,
        deliveredOrders: delivered,
        wishlistCount: (req.user.wishlist || []).length,
        recentOrders,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load dashboard summary.' });
  }
});

// GET /api/orders/my-orders - User My Orders table (visibleToUser: true only)
router.get('/my-orders', async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id, visibleToUser: true }).sort({
      createdAt: -1,
    });
    return res.json({ success: true, orders });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load orders.' });
  }
});

// GET /api/orders/my-orders/:orderId - Order details with ownership check
router.get('/my-orders/:orderId', async (req, res) => {
  try {
    const order = await Order.findOne({
      orderId: req.params.orderId,
      user: req.user._id,
      visibleToUser: true,
    });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    return res.json({ success: true, order });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load order details.' });
  }
});

// GET /api/orders/my-orders/:orderId/invoice - Download PDF invoice
router.get('/my-orders/:orderId/invoice', async (req, res) => {
  try {
    const order = await Order.findOne({
      orderId: req.params.orderId,
      user: req.user._id,
      visibleToUser: true,
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    if (order.paymentStatus !== 'Success' || order.orderStatus === 'Cancelled' || !order.invoice?.invoiceNumber) {
      return res.status(403).json({
        success: false,
        message: 'Invoice is only available for successful, non-cancelled orders.',
      });
    }

    return generateInvoicePdf(order, res);
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to generate PDF invoice.' });
  }
});

module.exports = router;
