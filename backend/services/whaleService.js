const socketService = require('./socketService');
const aiService = require('./aiService');

const recentWhaleAlerts = [];
const MAX_ALERTS = 40;

const COINS = [
  { symbol: 'BTC', name: 'Bitcoin', scale: 100 },
  { symbol: 'ETH', name: 'Ethereum', scale: 1000 },
  { symbol: 'SOL', name: 'Solana', scale: 5000 },
  { symbol: 'MATIC', name: 'Polygon', scale: 50000 }
];

const EXCHANGES = ['Binance', 'Coinbase', 'OKX', 'Kraken'];

const generateMockImpactExplanation = (alert) => {
  const { type, amount, coin, from, to } = alert;
  
  if (type === 'Exchange Inflow') {
    return `Transfer of ${amount.toLocaleString()} ${coin} to ${to} indicates potential whale liquidation pressure. Traders should watch for support levels at nearest indicators.`;
  }
  if (type === 'Exchange Outflow') {
    return `Withdrawal of ${amount.toLocaleString()} ${coin} from ${from} suggests high institutional accumulation and holding sentiment. Positive for medium-term spot price.`;
  }
  if (type === 'Large Transfer') {
    return `Peer-to-peer reallocation of ${amount.toLocaleString()} ${coin} between private ledger nodes. Neutral impact, likely OTC settlement.`;
  }
  return `Whale purchase of ${amount.toLocaleString()} ${coin} registered. Expected short-term bullish momentum in trading order book.`;
};

const startWhaleScheduler = () => {
  console.log("Whale Alerts Monitoring Service Node initialized.");

  setInterval(async () => {
    try {
      const coin = COINS[Math.floor(Math.random() * COINS.length)];
      const amount = Math.floor(Math.random() * coin.scale) + Math.floor(coin.scale / 2);
      
      const alertTypes = ['Exchange Inflow', 'Exchange Outflow', 'Large Transfer', 'Whale Buying'];
      const type = alertTypes[Math.floor(Math.random() * alertTypes.length)];
      
      let from = '0x' + Math.random().toString(16).substr(2, 8) + '...' + Math.random().toString(16).substr(2, 4);
      let to = '0x' + Math.random().toString(16).substr(2, 8) + '...' + Math.random().toString(16).substr(2, 4);
      
      if (type === 'Exchange Inflow') {
        to = EXCHANGES[Math.floor(Math.random() * EXCHANGES.length)];
      } else if (type === 'Exchange Outflow') {
        from = EXCHANGES[Math.floor(Math.random() * EXCHANGES.length)];
      }

      const valueUSD = amount * (coin.symbol === 'BTC' ? 68000 : coin.symbol === 'ETH' ? 3500 : coin.symbol === 'SOL' ? 140 : 0.6);

      const alert = {
        id: Math.random().toString(36).substr(2, 9),
        coin: coin.symbol,
        coinName: coin.name,
        amount,
        valueUSD,
        type,
        from,
        to,
        timestamp: new Date(),
        txHash: '0x' + Math.random().toString(16).substr(2, 16) + Math.random().toString(16).substr(2, 16)
      };

      // Try generating via Gemini for extra precision
      try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (apiKey) {
          const { GoogleGenerativeAI } = require('@google/generative-ai');
          const genAI = new GoogleGenerativeAI(apiKey);
          const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
          const prompt = `A whale alert event just triggered:
Type: ${type}
Amount: ${amount} ${coin.symbol}
USD Value: $${valueUSD.toLocaleString()}
From: ${from}
To: ${to}

Provide a 1-2 sentence beginner-friendly assessment explaining the possible market impact of this transaction. Do not include formatting.`;
          const result = await model.generateContent(prompt);
          alert.impactExplanation = result.response.text().trim();
        }
      } catch (geminiErr) {
        // Safe fallback
      }

      if (!alert.impactExplanation) {
        alert.impactExplanation = generateMockImpactExplanation(alert);
      }

      recentWhaleAlerts.unshift(alert);
      if (recentWhaleAlerts.length > MAX_ALERTS) {
        recentWhaleAlerts.pop();
      }

      // Broadcast alert to frontend
      socketService.broadcast('whale_alert', alert);
    } catch (err) {
      console.error("Error in Whale alert scheduler loop:", err);
    }
  }, 45000); // Trigger alert simulation every 45 seconds
};

const getRecentAlerts = () => {
  return recentWhaleAlerts;
};

module.exports = {
  startWhaleScheduler,
  getRecentAlerts
};
