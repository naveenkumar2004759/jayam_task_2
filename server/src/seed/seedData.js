const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const Config = require('../models/Config');
const Product = require('../models/Product');
const User = require('../models/User');

const INITIAL_PRODUCTS = [
  {
    productId: 'PRD-1001',
    name: 'Essential Heavyweight Cotton T-Shirt',
    description:
      '240 GSM combed ring-spun organic cotton tee with a relaxed tailored fit, reinforced ribbed collar, and breathable weave for all-day comfort.',
    category: 'T-Shirts',
    images: [
      'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=900&q=80',
    ],
    mrp: 1299,
    offerPrice: 799,
    gstApplicable: true,
    gstPercentage: 5,
    status: 'Active',
    featured: true,
    colours: ['Red', 'Blue', 'Black'],
    sizes: ['S', 'M', 'L'],
    variants: [
      { colour: 'Red', size: 'S', stock: 10 },
      { colour: 'Red', size: 'M', stock: 15 },
      { colour: 'Red', size: 'L', stock: 5 },
      { colour: 'Blue', size: 'S', stock: 8 },
      { colour: 'Blue', size: 'M', stock: 12 },
      { colour: 'Blue', size: 'L', stock: 0 },
      { colour: 'Black', size: 'S', stock: 10 },
      { colour: 'Black', size: 'M', stock: 0 },
      { colour: 'Black', size: 'L', stock: 7 },
    ],
  },
  {
    productId: 'PRD-1002',
    name: 'Urban Fleece Pullover Hoodie',
    description:
      'Brushed interior 380 GSM French terry hoodie with double-lined hood, kangaroo pocket, and anti-pill finish.',
    category: 'Hoodies',
    images: [
      'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1578768079052-aa76e52ff62e?auto=format&fit=crop&w=900&q=80',
    ],
    mrp: 2999,
    offerPrice: 1899,
    gstApplicable: true,
    gstPercentage: 12,
    status: 'Active',
    featured: true,
    colours: ['Charcoal', 'Forest Green', 'Sand'],
    sizes: ['M', 'L', 'XL'],
    variants: [
      { colour: 'Charcoal', size: 'M', stock: 10 },
      { colour: 'Charcoal', size: 'L', stock: 8 },
      { colour: 'Charcoal', size: 'XL', stock: 4 },
      { colour: 'Forest Green', size: 'M', stock: 6 },
      { colour: 'Forest Green', size: 'L', stock: 5 },
      { colour: 'Forest Green', size: 'XL', stock: 0 },
      { colour: 'Sand', size: 'M', stock: 7 },
      { colour: 'Sand', size: 'L', stock: 5 },
      { colour: 'Sand', size: 'XL', stock: 3 },
    ],
  },
  {
    productId: 'PRD-1003',
    name: 'Slim Tapered Stretch Denim',
    description:
      'Comfort-stretch 11.5 oz selvedge-inspired denim engineered for mobility with classic 5-pocket styling.',
    category: 'Denim',
    images: [
      'https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=900&q=80',
    ],
    mrp: 3499,
    offerPrice: 2299,
    gstApplicable: true,
    gstPercentage: 12,
    status: 'Active',
    featured: true,
    colours: ['Indigo', 'Washed Black'],
    sizes: ['30', '32', '34'],
    variants: [
      { colour: 'Indigo', size: '30', stock: 9 },
      { colour: 'Indigo', size: '32', stock: 14 },
      { colour: 'Indigo', size: '34', stock: 6 },
      { colour: 'Washed Black', size: '30', stock: 5 },
      { colour: 'Washed Black', size: '32', stock: 8 },
      { colour: 'Washed Black', size: '34', stock: 2 },
    ],
  },
  {
    productId: 'PRD-1004',
    name: 'AeroStride Knit Running Sneakers',
    description:
      'Lightweight engineered mesh upper with dual-density EVA midsole for responsive daily road runs and city walking.',
    category: 'Footwear',
    images: [
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=900&q=80',
    ],
    mrp: 4999,
    offerPrice: 3299,
    gstApplicable: true,
    gstPercentage: 12,
    status: 'Active',
    featured: true,
    colours: ['Crimson', 'Slate White'],
    sizes: ['8', '9', '10'],
    variants: [
      { colour: 'Crimson', size: '8', stock: 6 },
      { colour: 'Crimson', size: '9', stock: 10 },
      { colour: 'Crimson', size: '10', stock: 4 },
      { colour: 'Slate White', size: '8', stock: 5 },
      { colour: 'Slate White', size: '9', stock: 7 },
      { colour: 'Slate White', size: '10', stock: 0 },
    ],
  },
  {
    productId: 'PRD-1005',
    name: 'Minimalist Leather Everyday Tote',
    description:
      'Full-grain pebble leather carryall with padded 15-inch laptop sleeve, magnetic snap closure, and reinforced handles.',
    category: 'Accessories',
    images: [
      'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=900&q=80',
    ],
    mrp: 4299,
    offerPrice: 2899,
    gstApplicable: true,
    gstPercentage: 18,
    status: 'Active',
    featured: false,
    colours: ['Tan', 'Espresso'],
    sizes: ['One Size'],
    variants: [
      { colour: 'Tan', size: 'One Size', stock: 8 },
      { colour: 'Espresso', size: 'One Size', stock: 5 },
    ],
  },
  {
    productId: 'PRD-1006',
    name: 'Linen Breeze Mandarin Collar Shirt',
    description:
      'European flax linen-cotton blend shirt designed for warm weather with mother-of-pearl buttons and breathable drape.',
    category: 'Shirts',
    images: [
      'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=80',
    ],
    mrp: 2499,
    offerPrice: 1599,
    gstApplicable: true,
    gstPercentage: 12,
    status: 'Active',
    featured: false,
    colours: ['Ivory', 'Sky Blue'],
    sizes: ['S', 'M', 'L'],
    variants: [
      { colour: 'Ivory', size: 'S', stock: 6 },
      { colour: 'Ivory', size: 'M', stock: 9 },
      { colour: 'Ivory', size: 'L', stock: 4 },
      { colour: 'Sky Blue', size: 'S', stock: 5 },
      { colour: 'Sky Blue', size: 'M', stock: 7 },
      { colour: 'Sky Blue', size: 'L', stock: 3 },
    ],
  },
  {
    productId: 'PRD-1007',
    name: 'Studio ANC Wireless Headphones',
    description:
      'Hybrid active noise cancellation, 45-hour battery life, USB-C fast charging, and plush memory-foam ear cushions.',
    category: 'Electronics',
    images: [
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
    ],
    mrp: 7999,
    offerPrice: 5499,
    gstApplicable: true,
    gstPercentage: 18,
    status: 'Active',
    featured: true,
    colours: ['Matte Black', 'Silver'],
    sizes: ['Standard'],
    variants: [
      { colour: 'Matte Black', size: 'Standard', stock: 12 },
      { colour: 'Silver', size: 'Standard', stock: 6 },
    ],
  },
  {
    productId: 'PRD-1008',
    name: 'Chrono Classic Steel Watch',
    description:
      '316L brushed stainless steel case with sapphire-coated mineral glass, Japanese quartz movement, and 5 ATM water resistance.',
    category: 'Accessories',
    images: [
      'https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=900&q=80',
    ],
    mrp: 5999,
    offerPrice: 4499,
    gstApplicable: true,
    gstPercentage: 18,
    status: 'Active',
    featured: false,
    colours: ['Silver', 'Midnight Blue'],
    sizes: ['40mm'],
    variants: [
      { colour: 'Silver', size: '40mm', stock: 5 },
      { colour: 'Midnight Blue', size: '40mm', stock: 7 },
    ],
  },
];

async function ensureInitialData() {
  // 1. Ensure Global Config
  await Config.getGlobalConfig();

  // 2. Ensure Default Admin
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@roundstore.com').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123456';
  const adminName = process.env.ADMIN_NAME || 'Store Administrator';

  const existingAdmin = await Admin.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await Admin.create({
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: 'superadmin',
      isActive: true,
    });
    console.log(`Seeded default Admin: ${adminEmail}`);
  }

  // 3. Ensure Initial Products if collection is empty
  const productCount = await Product.countDocuments();
  if (productCount === 0) {
    await Product.insertMany(INITIAL_PRODUCTS);
    console.log(`Seeded ${INITIAL_PRODUCTS.length} initial products.`);
  }

  // 4. Ensure a demo customer record exists for quick inspection
  const demoEmail = 'customer@roundstore.com';
  const existingUser = await User.findOne({ email: demoEmail });
  if (!existingUser) {
    await User.create({
      userId: 'USR-1001',
      name: 'Arjun Kumar',
      email: demoEmail,
      mobile: '9876543210',
      billingAddress: {
        addressLine: '18 Cathedral Road',
        city: 'Chennai',
        state: 'Tamil Nadu',
        country: 'India',
        pinCode: '600086',
      },
      shippingAddress: {
        addressLine: '18 Cathedral Road',
        city: 'Chennai',
        state: 'Tamil Nadu',
        country: 'India',
        pinCode: '600086',
      },
    });
  }
}

module.exports = { ensureInitialData, INITIAL_PRODUCTS };

if (require.main === module) {
  require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
  const { connectDB, disconnectDB } = require('../config/db');
  connectDB()
    .then(ensureInitialData)
    .then(() => {
      console.log('Seed completed successfully.');
      return disconnectDB();
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
