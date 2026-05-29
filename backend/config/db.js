const mongoose = require('mongoose');

const connectDB = async () => {
  const connStr = process.env.MONGODB_URI;
  
  if (!connStr) {
    console.error('Database Connection Error: MONGODB_URI is not defined in .env.');
    process.exit(1);
  }

  const options = {
    autoIndex: true
  };

  try {
    console.log('Connecting directly to MongoDB Atlas...');
    const conn = await mongoose.connect(connStr, options);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`Database Connection Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
