const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

const connectDB = require('./config/db');
const User = require('./models/User');
const Wallet = require('./models/Wallet');
const Session = require('./models/Session');
const ActivityLog = require('./models/ActivityLog');
const Transaction = require('./models/Transaction');

const cleanup = async () => {
  try {
    await connectDB();
    console.log('Database connected for cleanup.');

    // Delete all users and wallets to start from a clean verified state for test validation
    const deletedUsers = await User.deleteMany({});
    const deletedWallets = await Wallet.deleteMany({});
    const deletedSessions = await Session.deleteMany({});
    const deletedLogs = await ActivityLog.deleteMany({});
    const deletedTxs = await Transaction.deleteMany({});

    console.log(`Cleaned up database:
      - Deleted Users: ${deletedUsers.deletedCount}
      - Deleted Wallets: ${deletedWallets.deletedCount}
      - Deleted Sessions: ${deletedSessions.deletedCount}
      - Deleted Logs: ${deletedLogs.deletedCount}
      - Deleted Transactions: ${deletedTxs.deletedCount}`);

    process.exit(0);
  } catch (err) {
    console.error('Cleanup failed:', err);
    process.exit(1);
  }
};

cleanup();
