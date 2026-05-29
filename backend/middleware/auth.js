const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Protect route - middleware to verify JWT
 */
const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    // Extract token from header
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. Authentication protocol required.'
    });
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecretjwtkey123456!');
    
    // Fetch user and append to request
    req.user = await User.findById(decoded.id).select('+role');
    
    if (!req.user) {
      return res.status(404).json({
        success: false,
        message: 'Account not found under token identity.'
      });
    }

    next();
  } catch (error) {
    console.error('JWT Verification Error:', error.message);
    return res.status(401).json({
      success: false,
      message: 'Cryptographic signature is invalid or expired. Re-authenticate.'
    });
  }
};

/**
 * Authorize roles - middleware to check user permissions
 * @param {...string} roles - Permitted roles (e.g. 'USER', 'ADMIN')
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden. Role '${req.user?.role || 'Guest'}' is unauthorized to perform this node action.`
      });
    }
    next();
  };
};

module.exports = {
  protect,
  authorize
};
