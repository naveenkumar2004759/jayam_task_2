const mongoose = require('mongoose');

const variantSchema = new mongoose.Schema(
  {
    colour: { type: String, required: true, trim: true },
    size: { type: String, required: true, trim: true },
    stock: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    productId: { type: String, unique: true, required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    category: { type: String, required: true, trim: true, index: true },
    images: { type: [String], default: [] },
    mrp: { type: Number, required: true, min: 0 },
    offerPrice: { type: Number, required: true, min: 0 },
    gstApplicable: { type: Boolean, default: false },
    gstPercentage: { type: Number, default: 0, min: 0, max: 100 },
    status: {
      type: String,
      enum: ['Active', 'Inactive'],
      default: 'Active',
      index: true,
    },
    featured: { type: Boolean, default: false },
    colours: { type: [String], default: [] },
    sizes: { type: [String], default: [] },
    variants: { type: [variantSchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

productSchema.virtual('totalStock').get(function () {
  return (this.variants || []).reduce((sum, v) => sum + (v.stock || 0), 0);
});

productSchema.virtual('discountPercentage').get(function () {
  if (!this.mrp || this.mrp <= 0 || this.offerPrice >= this.mrp) return 0;
  return Math.round(((this.mrp - this.offerPrice) / this.mrp) * 100);
});

productSchema.methods.getVariantStock = function (colour, size) {
  const variant = (this.variants || []).find(
    (v) =>
      v.colour.toLowerCase() === String(colour).toLowerCase() &&
      v.size.toLowerCase() === String(size).toLowerCase()
  );
  return variant ? variant.stock : 0;
};

module.exports = mongoose.model('Product', productSchema);
