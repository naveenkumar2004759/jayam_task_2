const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productId: { type: String, required: true },
    name: { type: String, required: true },
    image: { type: String, default: '' },
    colour: { type: String, required: true },
    size: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    mrp: { type: Number, required: true },
    offerPrice: { type: Number, required: true },
    gstApplicable: { type: Boolean, default: false },
    gstPercentage: { type: Number, default: 0 },
    itemTotal: { type: Number, required: true },
    taxAmount: { type: Number, default: 0 },
  },
  { _id: false }
);

const addressSnapshotSchema = new mongoose.Schema(
  {
    addressLine: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    country: { type: String, required: true },
    pinCode: { type: String, required: true },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderId: { type: String, unique: true, required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: { type: [orderItemSchema], required: true },
    customerDetails: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      mobile: { type: String, required: true },
    },
    billingAddress: { type: addressSnapshotSchema, required: true },
    shippingAddress: { type: addressSnapshotSchema, required: true },
    sameAsShipping: { type: Boolean, default: true },
    gstDetails: {
      hasGst: { type: Boolean, default: false },
      businessName: { type: String, default: '' },
      gstin: { type: String, default: '' },
      businessAddress: { type: String, default: '' },
      state: { type: String, default: '' },
    },
    pricing: {
      subtotal: { type: Number, required: true },
      totalMrp: { type: Number, required: true },
      totalDiscount: { type: Number, required: true },
      taxTotal: { type: Number, required: true },
      shippingCharges: { type: Number, required: true },
      finalPayable: { type: Number, required: true },
    },
    // Payment status and Order status maintained separately
    paymentStatus: {
      type: String,
      enum: ['Success', 'Failed'],
      required: true,
      index: true,
    },
    orderStatus: {
      type: String,
      enum: ['Pending Payment', 'On Process', 'Shipped', 'Delivered', 'Cancelled'],
      required: true,
      index: true,
    },
    // Failed orders are NOT visible to user initially until admin approves/cancels
    visibleToUser: {
      type: Boolean,
      default: true,
      index: true,
    },
    stockDeducted: {
      type: Boolean,
      default: false,
    },
    invoice: {
      invoiceNumber: { type: String, default: null },
      generatedAt: { type: Date, default: null },
    },
    shipment: {
      trackingId: { type: String, default: '' },
      trackingLink: { type: String, default: '' },
      shippedAt: { type: Date, default: null },
      autoDeliverAt: { type: Date, default: null, index: true },
      deliveredAt: { type: Date, default: null },
    },
    statusHistory: [
      {
        status: String,
        paymentStatus: String,
        note: String,
        updatedByType: { type: String, enum: ['System', 'Admin', 'Customer'] },
        updatedByName: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    adminActionHistory: [
      {
        action: String,
        previousPaymentStatus: String,
        previousOrderStatus: String,
        newPaymentStatus: String,
        newOrderStatus: String,
        adminEmail: String,
        note: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    emailLog: [
      {
        type: { type: String },
        to: String,
        status: { type: String, enum: ['Sent', 'Failed'] },
        messageId: String,
        previewUrl: String,
        error: String,
        sentAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);
