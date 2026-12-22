const mongoose = require('mongoose');

const configSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'global' },
    maxInvalidOtpAttempts: { type: Number, default: 3, min: 1, max: 20 },
    loginLockoutDurationMinutes: { type: Number, default: 10, min: 1, max: 1440 },
    otpExpiryMinutes: { type: Number, default: 5, min: 1, max: 60 },
    autoDeliveryDuration: { type: Number, default: 2, min: 1, max: 36500 },
    autoDeliveryTimeUnit: {
      type: String,
      enum: ['Seconds', 'Minutes', 'Hours', 'Days'],
      default: 'Days',
    },
    shippingCharge: { type: Number, default: 49, min: 0 },
    freeShippingThreshold: { type: Number, default: 999, min: 0 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true }
);

configSchema.statics.getGlobalConfig = async function () {
  let config = await this.findOne({ key: 'global' });
  if (!config) {
    config = await this.create({ key: 'global' });
  }
  return config;
};

module.exports = mongoose.model('Config', configSchema);
