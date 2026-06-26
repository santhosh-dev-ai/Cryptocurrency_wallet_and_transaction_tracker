/**
 * Global Error Handler Middleware
 */
const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // Log error to console for developer audit
  console.error("Centralized Error Logged:", err);

  // Mongoose connection offline/buffering error
  if (err.message && (
    err.message.includes('initial connection') || 
    err.message.includes('buffering timed out') || 
    err.message.includes('bufferCommands')
  )) {
    const message = 'Database services are currently offline. Please configure your MongoDB Atlas credentials in your .env file.';
    return res.status(503).json({ success: false, message });
  }

  // Mongoose Bad ObjectId Error
  if (err.name === 'CastError') {

    const message = `Resource not found. Invalid ID format: ${err.value}`;
    return res.status(400).json({ success: false, message });
  }

  // Mongoose Duplicate Key Error
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    const message = `Duplicate value entered: '${err.keyValue[field]}' is already registered.`;
    return res.status(400).json({ success: false, message });
  }

  // Mongoose Validation Error
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map(val => val.message).join(', ');
    return res.status(400).json({ success: false, message });
  }

  // Fallback to 500 Internal Server Error
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || 'Fatal Node protocol exception. Contact Admin.'
  });
};

module.exports = errorHandler;
