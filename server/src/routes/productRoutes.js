const express = require('express');
const router = express.Router();
const Product = require('../models/Product');

// GET /api/products/meta - categories, colours, sizes for filters
router.get('/meta', async (req, res) => {
  try {
    const activeProducts = await Product.find({ status: 'Active' }).select('category colours sizes offerPrice');
    const categories = [...new Set(activeProducts.map((p) => p.category))].sort();
    const colours = [...new Set(activeProducts.flatMap((p) => p.colours || []))].sort();
    const sizes = [...new Set(activeProducts.flatMap((p) => p.sizes || []))];
    const prices = activeProducts.map((p) => p.offerPrice);
    const minPrice = prices.length ? Math.min(...prices) : 0;
    const maxPrice = prices.length ? Math.max(...prices) : 10000;

    return res.json({ success: true, categories, colours, sizes, minPrice, maxPrice });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load product metadata.' });
  }
});

// GET /api/products - public active products with filters & sorting
router.get('/', async (req, res) => {
  try {
    const { search, category, minPrice, maxPrice, colour, size, sort, featured, offers } = req.query;
    const query = { status: 'Active' };

    if (search) {
      const regex = new RegExp(String(search).trim(), 'i');
      query.$or = [{ name: regex }, { description: regex }, { category: regex }];
    }
    if (category) {
      query.category = String(category).trim();
    }
    if (featured === 'true') {
      query.featured = true;
    }
    if (offers === 'true') {
      query.$expr = { $lt: ['$offerPrice', '$mrp'] };
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      query.offerPrice = {};
      if (minPrice !== undefined && minPrice !== '') query.offerPrice.$gte = Number(minPrice);
      if (maxPrice !== undefined && maxPrice !== '') query.offerPrice.$lte = Number(maxPrice);
    }
    if (colour) {
      query.colours = { $in: [new RegExp(`^${String(colour).trim()}$`, 'i')] };
    }
    if (size) {
      query.sizes = { $in: [new RegExp(`^${String(size).trim()}$`, 'i')] };
    }

    let sortObj = { createdAt: -1 };
    if (sort === 'price_asc') sortObj = { offerPrice: 1 };
    else if (sort === 'price_desc') sortObj = { offerPrice: -1 };
    else if (sort === 'latest') sortObj = { createdAt: -1 };

    const products = await Product.find(query).sort(sortObj);
    return res.json({ success: true, products });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch products.' });
  }
});

// GET /api/products/:id - single active product (or by productId)
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(id);
    const query = isObjectId ? { _id: id } : { productId: id };
    const product = await Product.findOne(query);

    if (!product || product.status !== 'Active') {
      return res.status(404).json({ success: false, message: 'Product not found or currently unavailable.' });
    }

    return res.json({ success: true, product });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch product details.' });
  }
});

module.exports = router;
