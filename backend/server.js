const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const dotenv = require('dotenv');

// Load configurations
dotenv.config();

const connectDB = require('./config/db');
const socketService = require('./services/socketService');
const coinGeckoService = require('./services/coinGeckoService');
const newsService = require('./services/newsService');
const errorHandler = require('./middleware/errorHandler');

// Route imports
const authRoutes = require('./routes/authRoutes');
const walletRoutes = require('./routes/walletRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const marketRoutes = require('./routes/marketRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const adminRoutes = require('./routes/adminRoutes');

// Initialize database
connectDB();

const app = express();
const server = http.createServer(app);

// Initialize WebSockets
socketService.init(server);

// Start CoinGecko real-time updates scheduler
coinGeckoService.startPricingScheduler();
// Start live crypto news scheduler
newsService.startNewsScheduler();

// Security Headers
app.use(helmet({
  contentSecurityPolicy: false // Disable in development to allow dynamic CDN loading
}));

// CORS Configuration
app.use(cors({
  origin: '*', // Allow all in dev, secure in production
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Rate Limiting to prevent brute-force attacks
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300, // Limit each IP to 300 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP node. Access temporarily throttled.'
  }
});
app.use('/api/', apiLimiter);

// Body Parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Map API Routes
app.use('/api/auth', authRoutes);
app.use('/api/wallets', walletRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/admin', adminRoutes);

// Base Route
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'CryptoVault Node Protocol is active and synced.',
    timestamp: new Date()
  });
});

// Centralized Error Mapping Middleware
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`CryptoVault server active in ${process.env.NODE_ENV} mode on port ${PORT}`);
});
