const mongoose = require('mongoose');

// Disable query buffering globally so database requests fail immediately when there is no connection
mongoose.set('bufferCommands', false);

const connectDB = async () => {
  const connStr = process.env.MONGODB_URI;

  
  if (!connStr) {
    console.warn('Database Connection Warning: MONGODB_URI is not defined in .env.');
    return;
  }

  // Check for placeholder credentials in MongoDB connection string
  if (
    connStr.includes('YOUR_DATABASE_USER') ||
    connStr.includes('YOUR_DATABASE_PASSWORD') ||
    connStr.includes('YOUR_CLUSTER')
  ) {
    console.warn('\n========================================================================');
    console.warn('DATABASE CONFIGURATION WARNING:');
    console.warn('You are using placeholder credentials in your MONGODB_URI inside backend/.env.');
    console.warn('Please configure your MongoDB Atlas credentials to enable database features.');
    console.warn('  - YOUR_DATABASE_USER (your database username)');
    console.warn('  - YOUR_DATABASE_PASSWORD (your database password)');
    console.warn('  - YOUR_CLUSTER (your database cluster hostname)');
    console.warn('The server will start, but database operations will fail.');
    console.warn('========================================================================\n');
    return;
  }

  const options = {
    autoIndex: true
  };

  try {
    console.log('Connecting to database...');
    const conn = await mongoose.connect(connStr, options);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`Database Connection Error: ${error.message}`);
    console.warn('The server will start, but database operations will fail.');
  }
};

module.exports = connectDB;


