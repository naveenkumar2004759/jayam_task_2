const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const router = express.Router();

const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');
const Config = require('../models/Config');
const { authenticateAdmin } = require('../middleware/auth');
const { isValidHttpUrl, generateCode } = require('../utils/helpers');
const { computeAutoDeliverDate } = require('../services/schedulerService');
const {
  sendFailedOrderApprovedEmail,
  sendOrderCancelledEmail,
  sendOrderShippedEmail,
} = require('../services/emailService');
const { generateInvoicePdf } = require('../services/invoiceService');

// Image upload setup
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.png';
    cb(null, `prd-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.use(authenticateAdmin);

// POST /api/admin/upload
router.post('/upload', upload.array('images', 6), (req, res) => {
  const urls = (req.files || []).map((f) => `/uploads/${f.filename}`);
  return res.json({ success: true, urls });
});

// GET /api/admin/overview
router.get('/overview', async (req, res) => {
  try {
    const [
      totalOrders,
      successfulOrders,
      failedOrders,
      cancelledOrders,
      onProcessOrders,
      shippedOrders,
      deliveredOrders,
      totalCustomers,
      totalProducts,
      salesAgg,
    ] = await Promise.all([
      Order.countDocuments(),
      Order.countDocuments({ paymentStatus: 'Success', orderStatus: { $ne: 'Cancelled' } }),
      Order.countDocuments({ paymentStatus: 'Failed' }),
      Order.countDocuments({ orderStatus: 'Cancelled' }),
      Order.countDocuments({ paymentStatus: 'Success', orderStatus: 'On Process' }),
      Order.countDocuments({ paymentStatus: 'Success', orderStatus: 'Shipped' }),
      Order.countDocuments({ paymentStatus: 'Success', orderStatus: 'Delivered' }),
      User.countDocuments(),
      Product.countDocuments(),
      Order.aggregate([
        { $match: { paymentStatus: 'Success', orderStatus: { $ne: 'Cancelled' } } },
        { $group: { _id: null, totalSales: { $sum: '$pricing.finalPayable' } } },
      ]),
    ]);

    const totalSales = salesAgg[0]?.totalSales || 0;

    return res.json({
      success: true,
      overview: {
        totalOrders,
        successfulOrders,
        failedOrders,
        cancelledOrders,
        onProcessOrders,
        shippedOrders,
        deliveredOrders,
        totalSales: Number(totalSales.toFixed(2)),
        totalCustomers,
        totalProducts,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load admin overview.' });
  }
});

// GET /api/admin/reports - Sales details & reports (Successful sales only)
router.get('/reports', async (req, res) => {
  try {
    const validSalesMatch = { paymentStatus: 'Success', orderStatus: { $ne: 'Cancelled' } };

    const [productWise, dateWise, monthlyWise] = await Promise.all([
      Order.aggregate([
        { $match: validSalesMatch },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.productId',
            name: { $first: '$items.name' },
            unitsSold: { $sum: '$items.quantity' },
            revenue: { $sum: { $add: ['$items.itemTotal', { $ifNull: ['$items.taxAmount', 0] }] } },
          },
        },
        { $sort: { revenue: -1 } },
      ]),
      Order.aggregate([
        { $match: validSalesMatch },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            ordersCount: { $sum: 1 },
            revenue: { $sum: '$pricing.finalPayable' },
          },
        },
        { $sort: { _id: -1 } },
        { $limit: 30 },
      ]),
      Order.aggregate([
        { $match: validSalesMatch },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            ordersCount: { $sum: 1 },
            revenue: { $sum: '$pricing.finalPayable' },
          },
        },
        { $sort: { _id: -1 } },
        { $limit: 12 },
      ]),
    ]);

    return res.json({
      success: true,
      reports: {
        productWise,
        dateWise,
        monthlyWise,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to generate sales reports.' });
  }
});

// ---------------- ORDER MANAGEMENT ----------------

// GET /api/admin/orders
router.get('/orders', async (req, res) => {
  try {
    const { search, paymentStatus, orderStatus, startDate, endDate } = req.query;
    const query = {};

    if (paymentStatus) query.paymentStatus = paymentStatus;
    if (orderStatus) query.orderStatus = orderStatus;

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }

    if (search) {
      const regex = new RegExp(String(search).trim(), 'i');
      query.$or = [
        { orderId: regex },
        { 'customerDetails.name': regex },
        { 'customerDetails.email': regex },
      ];
    }

    const orders = await Order.find(query).sort({ createdAt: -1 });
    return res.json({ success: true, orders });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch orders.' });
  }
});

// GET /api/admin/orders/:orderId
router.get('/orders/:orderId', async (req, res) => {
  try {
    const order = await Order.findOne({ orderId: req.params.orderId }).populate('user', 'userId name email');
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    return res.json({ success: true, order });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load order details.' });
  }
});

// GET /api/admin/orders/:orderId/invoice
router.get('/orders/:orderId/invoice', async (req, res) => {
  try {
    const order = await Order.findOne({ orderId: req.params.orderId });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    if (order.paymentStatus !== 'Success' || order.orderStatus === 'Cancelled' || !order.invoice?.invoiceNumber) {
      return res.status(403).json({ success: false, message: 'Invoice not available for this order.' });
    }
    return generateInvoicePdf(order, res);
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to generate invoice.' });
  }
});

// POST /api/admin/orders/:orderId/approve-failed
router.post('/orders/:orderId/approve-failed', async (req, res) => {
  try {
    const order = await Order.findOne({ orderId: req.params.orderId });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    // Prevent duplicate processing
    if (order.paymentStatus !== 'Failed' || order.orderStatus === 'Cancelled' || order.stockDeducted) {
      return res.status(400).json({
        success: false,
        message: 'Only pending failed orders that have not been processed can be approved as Success.',
      });
    }

    // Revalidate stock for every item
    for (const item of order.items) {
      const product = await Product.findById(item.product);
      if (!product || product.status !== 'Active') {
        return res.status(409).json({
          success: false,
          message: `Cannot approve: ${item.name} is no longer active.`,
        });
      }
      const available = product.getVariantStock(item.colour, item.size);
      if (available < item.quantity) {
        return res.status(409).json({
          success: false,
          message: `Insufficient stock for ${item.name} (${item.colour} / ${item.size}). Available: ${available}, Required: ${item.quantity}.`,
        });
      }
    }

    // Atomically deduct stock
    const deducted = [];
    for (const item of order.items) {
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
        for (const prev of deducted) {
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
          message: `Stock conflict while deducting ${item.name} (${item.colour} / ${item.size}).`,
        });
      }
      deducted.push(item);
    }

    const now = new Date();
    const prevPay = order.paymentStatus;
    const prevStatus = order.orderStatus;

    order.paymentStatus = 'Success';
    order.orderStatus = 'On Process';
    order.visibleToUser = true;
    order.stockDeducted = true;
    order.invoice = {
      invoiceNumber: generateCode('INV'),
      generatedAt: now,
    };

    order.statusHistory.push({
      status: 'On Process',
      paymentStatus: 'Success',
      note: 'Failed order approved as Success by Admin',
      updatedByType: 'Admin',
      updatedByName: req.admin.email,
      timestamp: now,
    });

    order.adminActionHistory.push({
      action: 'APPROVE_FAILED_TO_SUCCESS',
      previousPaymentStatus: prevPay,
      previousOrderStatus: prevStatus,
      newPaymentStatus: 'Success',
      newOrderStatus: 'On Process',
      adminEmail: req.admin.email,
      note: req.body.note || 'Approved failed payment as successful',
      timestamp: now,
    });

    const emailLog = await sendFailedOrderApprovedEmail(order);
    order.emailLog.push(emailLog);
    await order.save();

    return res.json({
      success: true,
      message: 'Failed order approved as Success. Stock deducted and invoice generated.',
      order,
    });
  } catch (err) {
    console.error('approve-failed error:', err);
    return res.status(500).json({ success: false, message: 'Failed to approve order.' });
  }
});

// POST /api/admin/orders/:orderId/cancel-failed
router.post('/orders/:orderId/cancel-failed', async (req, res) => {
  try {
    const order = await Order.findOne({ orderId: req.params.orderId });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    if (order.paymentStatus !== 'Failed' || order.orderStatus === 'Cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Only pending failed orders can be marked as Cancelled via this action.',
      });
    }

    const now = new Date();
    const prevPay = order.paymentStatus;
    const prevStatus = order.orderStatus;

    order.orderStatus = 'Cancelled';
    order.visibleToUser = true;

    order.statusHistory.push({
      status: 'Cancelled',
      paymentStatus: order.paymentStatus,
      note: 'Failed order marked as Cancelled by Admin',
      updatedByType: 'Admin',
      updatedByName: req.admin.email,
      timestamp: now,
    });

    order.adminActionHistory.push({
      action: 'CANCEL_FAILED_ORDER',
      previousPaymentStatus: prevPay,
      previousOrderStatus: prevStatus,
      newPaymentStatus: order.paymentStatus,
      newOrderStatus: 'Cancelled',
      adminEmail: req.admin.email,
      note: req.body.note || 'Cancelled failed order',
      timestamp: now,
    });

    const emailLog = await sendOrderCancelledEmail(order);
    order.emailLog.push(emailLog);
    await order.save();

    return res.json({
      success: true,
      message: 'Failed order marked as Cancelled. No stock deducted and no invoice generated.',
      order,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to cancel order.' });
  }
});

// POST /api/admin/orders/:orderId/ship
router.post('/orders/:orderId/ship', async (req, res) => {
  try {
    const trackingId = String(req.body.trackingId || '').trim();
    const trackingLink = String(req.body.trackingLink || '').trim();

    if (!trackingId) {
      return res.status(400).json({ success: false, message: 'Shipment Tracking ID is mandatory.' });
    }
    if (!isValidHttpUrl(trackingLink)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid Tracking Link URL starting with http:// or https://.',
      });
    }

    const order = await Order.findOne({ orderId: req.params.orderId });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    if (order.paymentStatus !== 'Success' || order.orderStatus !== 'On Process') {
      return res.status(400).json({
        success: false,
        message: 'Only successful orders in On Process state can be marked as Shipped.',
      });
    }

    const config = await Config.getGlobalConfig();
    const now = new Date();
    const autoDeliverAt = computeAutoDeliverDate(
      now,
      config.autoDeliveryDuration,
      config.autoDeliveryTimeUnit
    );

    const prevStatus = order.orderStatus;
    order.orderStatus = 'Shipped';
    order.shipment = {
      trackingId,
      trackingLink,
      shippedAt: now,
      autoDeliverAt,
      deliveredAt: null,
    };

    order.statusHistory.push({
      status: 'Shipped',
      paymentStatus: order.paymentStatus,
      note: `Shipped (Tracking ID: ${trackingId}). Auto-delivery scheduled for ${autoDeliverAt.toISOString()}`,
      updatedByType: 'Admin',
      updatedByName: req.admin.email,
      timestamp: now,
    });

    order.adminActionHistory.push({
      action: 'MARK_SHIPPED',
      previousPaymentStatus: order.paymentStatus,
      previousOrderStatus: prevStatus,
      newPaymentStatus: order.paymentStatus,
      newOrderStatus: 'Shipped',
      adminEmail: req.admin.email,
      note: `Tracking: ${trackingId}`,
      timestamp: now,
    });

    const emailLog = await sendOrderShippedEmail(order);
    order.emailLog.push(emailLog);
    await order.save();

    return res.json({
      success: true,
      message: `Order marked as Shipped. Auto-delivery scheduled in ${config.autoDeliveryDuration} ${config.autoDeliveryTimeUnit}.`,
      order,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update shipment.' });
  }
});

// POST /api/admin/orders/:orderId/cancel - Cancel an eligible On Process order
router.post('/orders/:orderId/cancel', async (req, res) => {
  try {
    const order = await Order.findOne({ orderId: req.params.orderId });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    if (order.orderStatus !== 'On Process') {
      return res.status(400).json({
        success: false,
        message: 'Only On Process orders can be cancelled.',
      });
    }

    // Restore stock if deducted
    if (order.stockDeducted) {
      for (const item of order.items) {
        await Product.updateOne(
          {
            _id: item.product,
            variants: { $elemMatch: { colour: item.colour, size: item.size } },
          },
          { $inc: { 'variants.$.stock': item.quantity } }
        );
      }
      order.stockDeducted = false;
    }

    const now = new Date();
    const prevStatus = order.orderStatus;
    order.orderStatus = 'Cancelled';
    order.statusHistory.push({
      status: 'Cancelled',
      paymentStatus: order.paymentStatus,
      note: 'Order cancelled by Admin (stock restored)',
      updatedByType: 'Admin',
      updatedByName: req.admin.email,
      timestamp: now,
    });
    order.adminActionHistory.push({
      action: 'CANCEL_ORDER',
      previousPaymentStatus: order.paymentStatus,
      previousOrderStatus: prevStatus,
      newPaymentStatus: order.paymentStatus,
      newOrderStatus: 'Cancelled',
      adminEmail: req.admin.email,
      note: req.body.note || 'Cancelled by admin',
      timestamp: now,
    });

    const emailLog = await sendOrderCancelledEmail(order);
    order.emailLog.push(emailLog);
    await order.save();

    return res.json({ success: true, message: 'Order cancelled and stock restored.', order });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to cancel order.' });
  }
});

// ---------------- PRODUCT MANAGEMENT ----------------

// GET /api/admin/products
router.get('/products', async (req, res) => {
  try {
    const { search, category, status, sort } = req.query;
    const query = {};
    if (search) {
      const regex = new RegExp(String(search).trim(), 'i');
      query.$or = [{ name: regex }, { productId: regex }, { category: regex }];
    }
    if (category) query.category = category;
    if (status) query.status = status;

    let sortObj = { createdAt: -1 };
    if (sort === 'price_asc') sortObj = { offerPrice: 1 };
    else if (sort === 'price_desc') sortObj = { offerPrice: -1 };

    const products = await Product.find(query).sort(sortObj);
    return res.json({ success: true, products });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load products.' });
  }
});

// POST /api/admin/products
router.post('/products', async (req, res) => {
  try {
    const {
      name,
      description,
      category,
      images = [],
      mrp,
      offerPrice,
      gstApplicable = false,
      gstPercentage = 0,
      status = 'Active',
      featured = false,
      colours = [],
      sizes = [],
      variants = [],
    } = req.body;

    if (!String(name || '').trim() || !String(category || '').trim()) {
      return res.status(400).json({ success: false, message: 'Product name and category are required.' });
    }
    if (Number(mrp) <= 0 || Number(offerPrice) <= 0 || Number(offerPrice) > Number(mrp)) {
      return res.status(400).json({
        success: false,
        message: 'Valid MRP and Offer Price (Offer Price <= MRP) are required.',
      });
    }
    if (gstApplicable && (Number(gstPercentage) < 0 || Number(gstPercentage) > 100)) {
      return res.status(400).json({ success: false, message: 'Valid GST % (0–100) is required.' });
    }

    const sanitizedVariants = (Array.isArray(variants) ? variants : []).map((v) => ({
      colour: String(v.colour).trim(),
      size: String(v.size).trim(),
      stock: Math.max(0, Number(v.stock) || 0),
    }));

    const derivedColours = colours.length
      ? colours.map((c) => String(c).trim()).filter(Boolean)
      : [...new Set(sanitizedVariants.map((v) => v.colour))];
    const derivedSizes = sizes.length
      ? sizes.map((s) => String(s).trim()).filter(Boolean)
      : [...new Set(sanitizedVariants.map((v) => v.size))];

    const product = await Product.create({
      productId: generateCode('PRD'),
      name: String(name).trim(),
      description: String(description || ''),
      category: String(category).trim(),
      images: Array.isArray(images) ? images : [],
      mrp: Number(mrp),
      offerPrice: Number(offerPrice),
      gstApplicable: Boolean(gstApplicable),
      gstPercentage: gstApplicable ? Number(gstPercentage) || 0 : 0,
      status: status === 'Inactive' ? 'Inactive' : 'Active',
      featured: Boolean(featured),
      colours: derivedColours,
      sizes: derivedSizes,
      variants: sanitizedVariants,
    });

    return res.status(201).json({ success: true, message: 'Product created.', product });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to create product.' });
  }
});

// PUT /api/admin/products/:id
router.put('/products/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

    const {
      name,
      description,
      category,
      images,
      mrp,
      offerPrice,
      gstApplicable,
      gstPercentage,
      status,
      featured,
      colours,
      sizes,
      variants,
    } = req.body;

    if (name !== undefined) product.name = String(name).trim();
    if (description !== undefined) product.description = String(description);
    if (category !== undefined) product.category = String(category).trim();
    if (images !== undefined) product.images = Array.isArray(images) ? images : product.images;
    if (mrp !== undefined) product.mrp = Number(mrp);
    if (offerPrice !== undefined) product.offerPrice = Number(offerPrice);
    if (gstApplicable !== undefined) product.gstApplicable = Boolean(gstApplicable);
    if (gstPercentage !== undefined) {
      product.gstPercentage = product.gstApplicable ? Number(gstPercentage) || 0 : 0;
    }
    if (status !== undefined) product.status = status === 'Inactive' ? 'Inactive' : 'Active';
    if (featured !== undefined) product.featured = Boolean(featured);

    if (variants !== undefined && Array.isArray(variants)) {
      product.variants = variants.map((v) => ({
        colour: String(v.colour).trim(),
        size: String(v.size).trim(),
        stock: Math.max(0, Number(v.stock) || 0),
      }));
      product.colours =
        colours && colours.length
          ? colours.map((c) => String(c).trim()).filter(Boolean)
          : [...new Set(product.variants.map((v) => v.colour))];
      product.sizes =
        sizes && sizes.length
          ? sizes.map((s) => String(s).trim()).filter(Boolean)
          : [...new Set(product.variants.map((v) => v.size))];
    } else {
      if (colours !== undefined) product.colours = colours;
      if (sizes !== undefined) product.sizes = sizes;
    }

    await product.save();
    return res.json({ success: true, message: 'Product updated.', product });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update product.' });
  }
});

// DELETE /api/admin/products/:id
router.delete('/products/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });

    // Safe deactivation if product appears in past orders; otherwise allow deletion
    const referencedInOrder = await Order.exists({ 'items.product': product._id });
    if (referencedInOrder) {
      product.status = 'Inactive';
      await product.save();
      return res.json({
        success: true,
        deactivated: true,
        message: 'Product has existing orders, so it was safely deactivated (Inactive).',
      });
    }

    await Product.deleteOne({ _id: product._id });
    return res.json({ success: true, message: 'Product deleted.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to delete product.' });
  }
});

// ---------------- USER MANAGEMENT ----------------

// GET /api/admin/users
router.get('/users', async (req, res) => {
  try {
    const { search, status } = req.query;
    const query = {};
    if (status) query.status = status;
    if (search) {
      const regex = new RegExp(String(search).trim(), 'i');
      query.$or = [{ name: regex }, { email: regex }, { userId: regex }, { mobile: regex }];
    }

    const users = await User.find(query).sort({ createdAt: -1 }).select('-otp');

    const orderStats = await Order.aggregate([
      { $match: { paymentStatus: 'Success', orderStatus: { $ne: 'Cancelled' } } },
      {
        $group: {
          _id: '$user',
          successfulOrders: { $sum: 1 },
          totalPurchaseAmount: { $sum: '$pricing.finalPayable' },
        },
      },
    ]);
    const statsMap = new Map(orderStats.map((s) => [s._id.toString(), s]));

    const enriched = users.map((u) => {
      const st = statsMap.get(u._id.toString()) || { successfulOrders: 0, totalPurchaseAmount: 0 };
      return {
        ...u.toObject(),
        successfulOrders: st.successfulOrders,
        totalPurchaseAmount: Number(st.totalPurchaseAmount.toFixed(2)),
      };
    });

    return res.json({ success: true, users: enriched });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load users.' });
  }
});

// GET /api/admin/users/:id
router.get('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-otp').populate('wishlist.product');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    const orders = await Order.find({ user: user._id }).sort({ createdAt: -1 });
    return res.json({ success: true, user, orders });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load user details.' });
  }
});

// PATCH /api/admin/users/:id/status
router.patch('/users/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['Active', 'Inactive'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be Active or Inactive.' });
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).select('-otp');

    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    return res.json({ success: true, message: `User account ${status}.`, user });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update user status.' });
  }
});

// ---------------- CONFIGURATION SETTINGS ----------------

// GET /api/admin/config
router.get('/config', async (req, res) => {
  try {
    const config = await Config.getGlobalConfig();
    return res.json({ success: true, config });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load configuration.' });
  }
});

// PUT /api/admin/config
router.put('/config', async (req, res) => {
  try {
    const {
      maxInvalidOtpAttempts,
      loginLockoutDurationMinutes,
      otpExpiryMinutes,
      autoDeliveryDuration,
      autoDeliveryTimeUnit,
      shippingCharge,
      freeShippingThreshold,
    } = req.body;

    const numericFields = [
      ['maxInvalidOtpAttempts', maxInvalidOtpAttempts, 1],
      ['loginLockoutDurationMinutes', loginLockoutDurationMinutes, 1],
      ['otpExpiryMinutes', otpExpiryMinutes, 1],
      ['autoDeliveryDuration', autoDeliveryDuration, 1],
      ['shippingCharge', shippingCharge, 0],
      ['freeShippingThreshold', freeShippingThreshold, 0],
    ];

    for (const [label, val, minVal] of numericFields) {
      if (val !== undefined && (Number.isNaN(Number(val)) || Number(val) < minVal)) {
        return res.status(400).json({
          success: false,
          message: `${label} must be a valid number >= ${minVal}.`,
        });
      }
    }

    if (
      autoDeliveryTimeUnit !== undefined &&
      !['Seconds', 'Minutes', 'Hours', 'Days'].includes(autoDeliveryTimeUnit)
    ) {
      return res.status(400).json({
        success: false,
        message: 'autoDeliveryTimeUnit must be Seconds, Minutes, Hours, or Days.',
      });
    }

    const config = await Config.getGlobalConfig();
    if (maxInvalidOtpAttempts !== undefined) config.maxInvalidOtpAttempts = Number(maxInvalidOtpAttempts);
    if (loginLockoutDurationMinutes !== undefined)
      config.loginLockoutDurationMinutes = Number(loginLockoutDurationMinutes);
    if (otpExpiryMinutes !== undefined) config.otpExpiryMinutes = Number(otpExpiryMinutes);
    if (autoDeliveryDuration !== undefined) config.autoDeliveryDuration = Number(autoDeliveryDuration);
    if (autoDeliveryTimeUnit !== undefined) config.autoDeliveryTimeUnit = autoDeliveryTimeUnit;
    if (shippingCharge !== undefined) config.shippingCharge = Number(shippingCharge);
    if (freeShippingThreshold !== undefined) config.freeShippingThreshold = Number(freeShippingThreshold);
    config.updatedBy = req.admin._id;

    await config.save();
    return res.json({ success: true, message: 'Configuration saved.', config });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to save configuration.' });
  }
});

module.exports = router;
