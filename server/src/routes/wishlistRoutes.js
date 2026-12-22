const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const { authenticateUser } = require('../middleware/auth');

router.use(authenticateUser);

// GET /api/wishlist
router.get('/', async (req, res) => {
  try {
    await req.user.populate('wishlist.product');
    const items = (req.user.wishlist || []).map((entry) => {
      const p = entry.product;
      if (!p) {
        return {
          productId: null,
          isUnavailable: true,
          unavailableReason: 'Product removed',
          addedAt: entry.addedAt,
        };
      }
      const isInactive = p.status !== 'Active';
      const totalStock = p.totalStock || 0;
      return {
        _id: p._id,
        productId: p.productId,
        name: p.name,
        images: p.images,
        mrp: p.mrp,
        offerPrice: p.offerPrice,
        discountPercentage: p.discountPercentage,
        status: p.status,
        totalStock,
        colours: p.colours,
        sizes: p.sizes,
        variants: p.variants,
        isInactive,
        isOutOfStock: totalStock <= 0,
        addedAt: entry.addedAt,
      };
    });

    return res.json({ success: true, wishlist: items });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load wishlist.' });
  }
});

// POST /api/wishlist/:productId
router.post('/:productId', async (req, res) => {
  try {
    const { productId } = req.params;
    const product = await Product.findById(productId);
    if (!product || product.status !== 'Active') {
      return res.status(404).json({ success: false, message: 'Product not found or inactive.' });
    }

    const exists = req.user.wishlist.some((w) => w.product.toString() === product._id.toString());
    if (!exists) {
      req.user.wishlist.push({ product: product._id });
      await req.user.save();
    }

    return res.json({ success: true, message: 'Added to wishlist.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to add to wishlist.' });
  }
});

// DELETE /api/wishlist/:productId
router.delete('/:productId', async (req, res) => {
  try {
    const { productId } = req.params;
    req.user.wishlist = req.user.wishlist.filter((w) => w.product.toString() !== productId);
    await req.user.save();
    return res.json({ success: true, message: 'Removed from wishlist.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to remove from wishlist.' });
  }
});

// POST /api/wishlist/:productId/move-to-cart
router.post('/:productId/move-to-cart', async (req, res) => {
  try {
    const { productId } = req.params;
    const { colour, size, quantity = 1 } = req.body;

    const product = await Product.findById(productId);
    if (!product || product.status !== 'Active') {
      return res.status(400).json({ success: false, message: 'This product is currently inactive or unavailable.' });
    }

    // Pick requested variant or first in-stock variant
    let selectedVariant = null;
    if (colour && size) {
      selectedVariant = product.variants.find(
        (v) =>
          v.colour.toLowerCase() === String(colour).toLowerCase() &&
          v.size.toLowerCase() === String(size).toLowerCase()
      );
    } else {
      selectedVariant = product.variants.find((v) => v.stock > 0);
    }

    if (!selectedVariant || selectedVariant.stock < Number(quantity)) {
      return res.status(400).json({
        success: false,
        message: 'Selected product variant is out of stock.',
      });
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) cart = new Cart({ user: req.user._id, items: [] });

    const existingItem = cart.items.find(
      (i) =>
        i.product.toString() === product._id.toString() &&
        i.colour.toLowerCase() === selectedVariant.colour.toLowerCase() &&
        i.size.toLowerCase() === selectedVariant.size.toLowerCase()
    );

    const nextQty = (existingItem ? existingItem.quantity : 0) + Number(quantity);
    if (nextQty > selectedVariant.stock) {
      return res.status(400).json({
        success: false,
        message: `Only ${selectedVariant.stock} unit(s) available for ${selectedVariant.colour} / ${selectedVariant.size}.`,
      });
    }

    if (existingItem) {
      existingItem.quantity = nextQty;
    } else {
      cart.items.push({
        product: product._id,
        colour: selectedVariant.colour,
        size: selectedVariant.size,
        quantity: Number(quantity),
      });
    }

    await cart.save();
    req.user.wishlist = req.user.wishlist.filter((w) => w.product.toString() !== product._id.toString());
    await req.user.save();

    return res.json({ success: true, message: 'Moved to cart.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to move item to cart.' });
  }
});

module.exports = router;
