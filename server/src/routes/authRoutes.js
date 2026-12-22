const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Config = require('../models/Config');
const { authenticateUser, signUserToken } = require('../middleware/auth');
const { sendOtpEmail } = require('../services/emailService');
const { isValidEmail, generateNumericOtp, hashOtp, generateCode } = require('../utils/helpers');

// POST /api/auth/request-otp
router.post('/request-otp', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }

    const config = await Config.getGlobalConfig();
    let user = await User.findOne({ email });

    if (!user) {
      user = await User.create({
        userId: generateCode('USR'),
        email,
        name: email.split('@')[0],
      });
    }

    if (user.status !== 'Active') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated by the administrator.',
      });
    }

    const now = new Date();

    // Check active lockout
    if (user.otp?.lockedUntil && user.otp.lockedUntil > now) {
      const remainingSec = Math.ceil((user.otp.lockedUntil - now) / 1000);
      const remainingMin = Math.ceil(remainingSec / 60);
      return res.status(429).json({
        success: false,
        lockedUntil: user.otp.lockedUntil,
        message: `Too many invalid attempts. Account is locked for ${remainingMin} minute(s).`,
      });
    }

    // Clear expired lockout if any
    if (user.otp?.lockedUntil && user.otp.lockedUntil <= now) {
      user.otp.lockedUntil = null;
      user.otp.invalidAttempts = 0;
    }

    // Rate limiting: 30s cooldown between resends
    if (user.otp?.lastSentAt && now - user.otp.lastSentAt < 30 * 1000) {
      const waitSec = Math.ceil((30 * 1000 - (now - user.otp.lastSentAt)) / 1000);
      return res.status(429).json({
        success: false,
        message: `Please wait ${waitSec} seconds before requesting another OTP.`,
      });
    }

    // Rate limiting: max 5 requests per 15 minutes
    const windowMs = 15 * 60 * 1000;
    if (!user.otp?.requestWindowStart || now - user.otp.requestWindowStart > windowMs) {
      user.otp.requestWindowStart = now;
      user.otp.requestCount = 0;
    }
    if (user.otp.requestCount >= 5) {
      return res.status(429).json({
        success: false,
        message: 'OTP request limit exceeded. Please try again after 15 minutes.',
      });
    }

    const otp = generateNumericOtp(6);
    const expiryMinutes = config.otpExpiryMinutes || 5;

    user.otp.codeHash = hashOtp(otp);
    user.otp.expiresAt = new Date(now.getTime() + expiryMinutes * 60 * 1000);
    user.otp.lastSentAt = now;
    user.otp.requestCount += 1;
    await user.save();

    const emailResult = await sendOtpEmail({ to: email, otp, expiryMinutes });

    const response = {
      success: true,
      message: `OTP sent to ${email}. Valid for ${expiryMinutes} minutes.`,
      expiresInMinutes: expiryMinutes,
    };

    // Expose Ethereal preview URL or dev OTP only when real SMTP is not configured
    if (!process.env.SMTP_HOST) {
      response.devOtpPreview = emailResult.previewUrl || null;
      response.devOtpCode = otp;
    }

    return res.json(response);
  } catch (err) {
    console.error('request-otp error:', err);
    return res.status(500).json({ success: false, message: 'Failed to generate OTP.' });
  }
});

// POST /api/auth/verify-otp
router.post('/verify-otp', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const otp = String(req.body.otp || '').trim();

    if (!isValidEmail(email) || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ success: false, message: 'Valid email and 6-digit OTP are required.' });
    }

    const config = await Config.getGlobalConfig();
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ success: false, message: 'No OTP request found for this email.' });
    }

    if (user.status !== 'Active') {
      return res.status(403).json({ success: false, message: 'Account is inactive.' });
    }

    const now = new Date();

    if (user.otp?.lockedUntil && user.otp.lockedUntil > now) {
      const remainingMin = Math.ceil((user.otp.lockedUntil - now) / 60000);
      return res.status(429).json({
        success: false,
        lockedUntil: user.otp.lockedUntil,
        message: `Account locked due to invalid OTP attempts. Try again in ${remainingMin} minute(s).`,
      });
    }

    if (!user.otp?.codeHash || !user.otp?.expiresAt) {
      return res.status(400).json({ success: false, message: 'No active OTP. Please request a new OTP.' });
    }

    if (user.otp.expiresAt < now) {
      user.otp.codeHash = null;
      user.otp.expiresAt = null;
      await user.save();
      return res.status(400).json({ success: false, message: 'OTP has expired. Please request a new OTP.' });
    }

    if (hashOtp(otp) !== user.otp.codeHash) {
      const nextAttempts = (user.otp.invalidAttempts || 0) + 1;
      const maxAttempts = config.maxInvalidOtpAttempts || 3;

      if (nextAttempts >= maxAttempts) {
        const lockoutMinutes = config.loginLockoutDurationMinutes || 10;
        user.otp.invalidAttempts = nextAttempts;
        user.otp.lockedUntil = new Date(now.getTime() + lockoutMinutes * 60 * 1000);
        user.otp.codeHash = null;
        user.otp.expiresAt = null;
        await user.save();

        return res.status(429).json({
          success: false,
          lockedUntil: user.otp.lockedUntil,
          message: `Maximum invalid OTP attempts (${maxAttempts}) reached. Login locked for ${lockoutMinutes} minutes.`,
        });
      }

      user.otp.invalidAttempts = nextAttempts;
      await user.save();

      return res.status(401).json({
        success: false,
        attemptsRemaining: maxAttempts - nextAttempts,
        message: `Invalid OTP. ${maxAttempts - nextAttempts} attempt(s) remaining.`,
      });
    }

    // Success: invalidate OTP immediately
    user.otp.codeHash = null;
    user.otp.expiresAt = null;
    user.otp.invalidAttempts = 0;
    user.otp.lockedUntil = null;
    await user.save();

    const token = signUserToken(user);

    return res.json({
      success: true,
      token,
      user: {
        _id: user._id,
        userId: user.userId,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        billingAddress: user.billingAddress,
        shippingAddress: user.shippingAddress,
        gstDetails: user.gstDetails,
      },
    });
  } catch (err) {
    console.error('verify-otp error:', err);
    return res.status(500).json({ success: false, message: 'OTP verification failed.' });
  }
});

// GET /api/auth/me
router.get('/me', authenticateUser, async (req, res) => {
  const user = req.user;
  return res.json({
    success: true,
    user: {
      _id: user._id,
      userId: user.userId,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      status: user.status,
      billingAddress: user.billingAddress,
      shippingAddress: user.shippingAddress,
      gstDetails: user.gstDetails,
      createdAt: user.createdAt,
    },
  });
});

// PUT /api/auth/profile
router.put('/profile', authenticateUser, async (req, res) => {
  try {
    const { name, mobile, billingAddress, shippingAddress, gstDetails } = req.body;
    const user = req.user;

    if (name !== undefined) user.name = String(name).trim();
    if (mobile !== undefined) user.mobile = String(mobile).trim();
    if (billingAddress) user.billingAddress = { ...user.billingAddress.toObject(), ...billingAddress };
    if (shippingAddress) user.shippingAddress = { ...user.shippingAddress.toObject(), ...shippingAddress };
    if (gstDetails) user.gstDetails = { ...user.gstDetails.toObject(), ...gstDetails };

    await user.save();
    return res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: {
        _id: user._id,
        userId: user.userId,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        billingAddress: user.billingAddress,
        shippingAddress: user.shippingAddress,
        gstDetails: user.gstDetails,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
});

module.exports = router;
