const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema(
  {
    addressLine: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    country: { type: String, default: 'India' },
    pinCode: { type: String, default: '' },
  },
  { _id: false }
);

const gstSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: false },
    businessName: { type: String, default: '' },
    gstin: { type: String, default: '' },
    businessAddress: { type: String, default: '' },
    state: { type: String, default: '' },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    userId: { type: String, unique: true, required: true },
    name: { type: String, default: '' },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    mobile: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Active', 'Inactive'],
      default: 'Active',
    },
    billingAddress: { type: addressSchema, default: () => ({}) },
    shippingAddress: { type: addressSchema, default: () => ({}) },
    gstDetails: { type: gstSchema, default: () => ({}) },
    wishlist: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        addedAt: { type: Date, default: Date.now },
      },
    ],
    otp: {
      codeHash: { type: String, default: null },
      expiresAt: { type: Date, default: null },
      lastSentAt: { type: Date, default: null },
      requestCount: { type: Number, default: 0 },
      requestWindowStart: { type: Date, default: null },
      invalidAttempts: { type: Number, default: 0 },
      lockedUntil: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
