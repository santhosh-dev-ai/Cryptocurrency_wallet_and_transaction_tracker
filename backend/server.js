const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const dotenv = require('dotenv');
const cookieParser = require('cookie-parser');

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
const chatRoutes = require('./routes/chatRoutes');
const aiRoutes = require('./routes/aiRoutes');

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
// Start live whale alerts monitoring
const whaleService = require('./services/whaleService');
whaleService.startWhaleScheduler();

const { noSqlInjectionPrevent, xssPrevent } = require('./middleware/security');

// Security Headers
app.use(helmet({
  contentSecurityPolicy: false // Disable in development to allow dynamic CDN loading
}));

// CORS Configuration (Updated to support credentialed HTTP-only cookies)
const allowedOrigins = process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : ['http://localhost:3000', 'http://localhost:5173'];
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl) or if origin is allowed
    if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cookie']
}));

// Rate Limiting to prevent brute-force attacks (increased limit for dev/testing cycles)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5000, // Limit each IP to 5000 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP node. Access temporarily throttled.'
  }
});
app.use('/api/', apiLimiter);

// Strict rate limit for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Safe limit for dev testing/verification cycles
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts from this node. Rate limit triggered.'
  }
});
app.use('/api/auth/', authLimiter);

// Body Parser & Cookie Parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Apply NoSQL and XSS preventions
app.use(noSqlInjectionPrevent);
app.use(xssPrevent);

// Map API Routes
app.use('/api/auth', authRoutes);
app.use('/api/wallets', walletRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/ai', aiRoutes);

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
