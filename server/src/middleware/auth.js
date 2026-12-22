const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Admin = require('../models/Admin');

function getUserJwtSecret() {
  return process.env.USER_JWT_SECRET || 'round_user_jwt_secret_dev_2026';
}

function getAdminJwtSecret() {
  return process.env.ADMIN_JWT_SECRET || 'round_admin_jwt_secret_dev_2026';
}

function signUserToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), userId: user.userId, email: user.email, type: 'user' },
    getUserJwtSecret(),
    { expiresIn: process.env.USER_JWT_EXPIRES_IN || '7d' }
  );
}

function signAdminToken(admin) {
  return jwt.sign(
    { sub: admin._id.toString(), email: admin.email, role: admin.role, type: 'admin' },
    getAdminJwtSecret(),
    { expiresIn: process.env.ADMIN_JWT_EXPIRES_IN || '1d' }
  );
}

function extractBearerToken(req, headerName = 'authorization') {
  const raw = req.headers[headerName];
  if (!raw) return null;
  if (raw.startsWith('Bearer ')) return raw.slice(7).trim();
  return raw.trim();
}

async function authenticateUser(req, res, next) {
  try {
    const token = extractBearerToken(req, 'authorization') || extractBearerToken(req, 'x-user-token');
    if (!token) {
      return res.status(401).json({ success: false, message: 'Customer authentication required.' });
    }

    const decoded = jwt.verify(token, getUserJwtSecret());
    if (decoded.type !== 'user') {
      return res.status(403).json({ success: false, message: 'Invalid customer session token.' });
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Customer account not found.' });
    }
    if (user.status !== 'Active') {
      return res.status(403).json({ success: false, message: 'Your account is inactive. Please contact support.' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Session expired or invalid. Please log in again.' });
  }
}

async function authenticateAdmin(req, res, next) {
  try {
    const token = extractBearerToken(req, 'x-admin-token') || extractBearerToken(req, 'authorization');
    if (!token) {
      return res.status(401).json({ success: false, message: 'Admin authentication required.' });
    }

    const decoded = jwt.verify(token, getAdminJwtSecret());
    if (decoded.type !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied. Admin session required.' });
    }

    const admin = await Admin.findById(decoded.sub);
    if (!admin || !admin.isActive) {
      return res.status(401).json({ success: false, message: 'Admin account not found or inactive.' });
    }

    req.admin = admin;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Admin session expired or invalid.' });
  }
}

module.exports = {
  signUserToken,
  signAdminToken,
  authenticateUser,
  authenticateAdmin,
};
