const express = require('express');
const router = express.Router();
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Config = require('../models/Config');
const { authenticateUser } = require('../middleware/auth');

async function buildEnrichedCart(items) {
  const config = await Config.getGlobalConfig();
  const productIds = items.map((i) => i.product?._id || i.product);
  const products = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  let subtotal = 0;
  let totalMrp = 0;
  let taxTotal = 0;
  let hasStockIssues = false;

  const enrichedItems = items.map((item) => {
    const pid = (item.product?._id || item.product).toString();
    const product = productMap.get(pid);

    if (!product || product.status !== 'Active') {
      hasStockIssues = true;
      return {
        _id: item._id,
        productId: pid,
        name: product?.name || 'Unavailable Product',
        image: product?.images?.[0] || '',
        colour: item.colour,
        size: item.size,
        quantity: item.quantity,
        mrp: product?.mrp || 0,
        offerPrice: product?.offerPrice || 0,
        availableStock: 0,
        isAvailable: false,
        stockIssue: 'Product is inactive or no longer available.',
        itemTotal: 0,
      };
    }

    const availableStock = product.getVariantStock(item.colour, item.size);
    const isAvailable = availableStock >= item.quantity && availableStock > 0;
    let stockIssue = null;

    if (availableStock <= 0) {
      hasStockIssues = true;
      stockIssue = `${product.name} (${item.colour} / ${item.size}) is now out of stock.`;
    } else if (item.quantity > availableStock) {
      hasStockIssues = true;
      stockIssue = `Only ${availableStock} unit(s) left in stock for ${product.name} (${item.colour} / ${item.size}).`;
    }

    const itemTotal = product.offerPrice * item.quantity;
    const itemTax = product.gstApplicable ? (itemTotal * (product.gstPercentage || 0)) / 100 : 0;

    subtotal += itemTotal;
    totalMrp += product.mrp * item.quantity;
    taxTotal += itemTax;

    return {
      _id: item._id,
      product: product._id,
      productCode: product.productId,
      name: product.name,
      image: product.images?.[0] || '',
      colour: item.colour,
      size: item.size,
      quantity: item.quantity,
      mrp: product.mrp,
      offerPrice: product.offerPrice,
      gstApplicable: product.gstApplicable,
      gstPercentage: product.gstPercentage,
      availableStock,
      isAvailable,
      stockIssue,
      itemTotal,
      taxAmount: Number(itemTax.toFixed(2)),
    };
  });

  const shippingCharges =
    subtotal === 0 || subtotal >= (config.freeShippingThreshold ?? 999)
      ? 0
      : config.shippingCharge ?? 49;

  const finalPayable = Number((subtotal + taxTotal + shippingCharges).toFixed(2));

  return {
    items: enrichedItems,
    hasStockIssues,
    pricing: {
      subtotal: Number(subtotal.toFixed(2)),
      totalMrp: Number(totalMrp.toFixed(2)),
      totalDiscount: Number(Math.max(0, totalMrp - subtotal).toFixed(2)),
      taxTotal: Number(taxTotal.toFixed(2)),
      shippingCharges: Number(shippingCharges.toFixed(2)),
      finalPayable,
    },
  };
}

// POST /api/cart/validate-guest - public stock validation for guest side cart
router.post('/validate-guest', async (req, res) => {
  try {
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
    const normalized = rawItems.map((i, idx) => ({
      _id: i._id || `guest-${idx}`,
      product: i.product,
      colour: i.colour,
      size: i.size,
      quantity: Math.max(1, Number(i.quantity) || 1),
    }));
    const result = await buildEnrichedCart(normalized);
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to validate cart.' });
  }
});

router.use(authenticateUser);

// GET /api/cart - returns cart with live stock validation
router.get('/', async (req, res) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = await Cart.create({ user: req.user._id, items: [] });
    }
    const result = await buildEnrichedCart(cart.items);
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load cart.' });
  }
});

// POST /api/cart/sync - merge guest cart items on login
router.post('/sync', async (req, res) => {
  try {
    const guestItems = Array.isArray(req.body.items) ? req.body.items : [];
    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) cart = new Cart({ user: req.user._id, items: [] });

    for (const gi of guestItems) {
      const product = await Product.findById(gi.product);
      if (!product || product.status !== 'Active') continue;
      const available = product.getVariantStock(gi.colour, gi.size);
      if (available <= 0) continue;

      const existing = cart.items.find(
        (i) =>
          i.product.toString() === product._id.toString() &&
          i.colour.toLowerCase() === String(gi.colour).toLowerCase() &&
          i.size.toLowerCase() === String(gi.size).toLowerCase()
      );
      const desiredQty = Math.min(available, Math.max(1, Number(gi.quantity) || 1));

      if (existing) {
        existing.quantity = Math.min(available, existing.quantity + desiredQty);
      } else {
        cart.items.push({
          product: product._id,
          colour: gi.colour,
          size: gi.size,
          quantity: desiredQty,
        });
      }
    }

    await cart.save();
    const result = await buildEnrichedCart(cart.items);
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to sync cart.' });
  }
});

// POST /api/cart/add - add to cart with strict backend stock validation
router.post('/add', async (req, res) => {
  try {
    const { productId, colour, size, quantity = 1 } = req.body;
    const qty = Number(quantity);
    if (!productId || !colour || !size || !Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({ success: false, message: 'Product, colour, size, and valid quantity are required.' });
    }

    const product = await Product.findById(productId);
    if (!product || product.status !== 'Active') {
      return res.status(404).json({ success: false, message: 'Product not found or currently inactive.' });
    }

    const availableStock = product.getVariantStock(colour, size);
    if (availableStock <= 0) {
      return res.status(400).json({ success: false, message: `${colour} / ${size} is out of stock.` });
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) cart = new Cart({ user: req.user._id, items: [] });

    const existing = cart.items.find(
      (i) =>
        i.product.toString() === product._id.toString() &&
        i.colour.toLowerCase() === String(colour).toLowerCase() &&
        i.size.toLowerCase() === String(size).toLowerCase()
    );

    const newQuantity = (existing ? existing.quantity : 0) + qty;
    if (newQuantity > availableStock) {
      return res.status(400).json({
        success: false,
        message: `Cannot add ${qty}. Only ${availableStock} unit(s) available in stock for ${colour} / ${size}.`,
      });
    }

    if (existing) {
      existing.quantity = newQuantity;
    } else {
      cart.items.push({ product: product._id, colour, size, quantity: qty });
    }

    await cart.save();
    const result = await buildEnrichedCart(cart.items);
    return res.json({ success: true, message: 'Added to cart.', ...result });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to add to cart.' });
  }
});

// PATCH /api/cart/item/:itemId - update quantity with stock validation
router.patch('/item/:itemId', async (req, res) => {
  try {
    const qty = Number(req.body.quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({ success: false, message: 'Quantity must be at least 1.' });
    }

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ success: false, message: 'Cart not found.' });

    const item = cart.items.id(req.params.itemId);
    if (!item) return res.status(404).json({ success: false, message: 'Cart item not found.' });

    const product = await Product.findById(item.product);
    if (!product || product.status !== 'Active') {
      return res.status(400).json({ success: false, message: 'Product is inactive or unavailable.' });
    }

    const availableStock = product.getVariantStock(item.colour, item.size);
    if (qty > availableStock) {
      return res.status(400).json({
        success: false,
        message: `Only ${availableStock} unit(s) available for ${product.name} (${item.colour} / ${item.size}).`,
      });
    }

    item.quantity = qty;
    await cart.save();
    const result = await buildEnrichedCart(cart.items);
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update cart item.' });
  }
});

// DELETE /api/cart/item/:itemId
router.delete('/item/:itemId', async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ success: false, message: 'Cart not found.' });

    cart.items = cart.items.filter((i) => i._id.toString() !== req.params.itemId);
    await cart.save();
    const result = await buildEnrichedCart(cart.items);
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to remove cart item.' });
  }
});

module.exports = router;
module.exports.buildEnrichedCart = buildEnrichedCart;
