const axios = require('axios');
const socketService = require('./socketService');

// Cached memory data to reduce external dependencies and handle rate limits
let coinsCache = [];
const DEFAULT_COIN_IDS = [
  'bitcoin', 'ethereum', 'solana', 'binancecoin', 'ripple', 'cardano', 'dogecoin',
  'polkadot', 'avalanche-2', 'chainlink', 'uniswap', 'polygon', 'near', 'litecoin'
];

// Initialize developer fallback list
const MOCK_COINS = [
  { id: 'bitcoin', name: 'Bitcoin', symbol: 'btc', current_price: 68432.10, price_change_percentage_24h: 2.1, market_cap: 1345672000000, total_volume: 28400000000, circulating_supply: 19690000, market_cap_rank: 1 },
  { id: 'ethereum', name: 'Ethereum', symbol: 'eth', current_price: 3845.22, price_change_percentage_24h: -0.5, market_cap: 462100000000, total_volume: 14500000000, circulating_supply: 120100000, market_cap_rank: 2 },
  { id: 'solana', name: 'Solana', symbol: 'sol', current_price: 148.90, price_change_percentage_24h: 8.4, market_cap: 67340000000, total_volume: 3800000000, circulating_supply: 446000000, market_cap_rank: 5 },
  { id: 'binancecoin', name: 'BNB', symbol: 'bnb', current_price: 582.40, price_change_percentage_24h: 1.2, market_cap: 89000000000, total_volume: 1200000000, circulating_supply: 149500000, market_cap_rank: 4 },
  { id: 'ripple', name: 'XRP', symbol: 'xrp', current_price: 0.52, price_change_percentage_24h: -1.8, market_cap: 29000000000, total_volume: 890000000, circulating_supply: 55000000000, market_cap_rank: 7 },
  { id: 'cardano', name: 'Cardano', symbol: 'ada', current_price: 0.46, price_change_percentage_24h: 0.8, market_cap: 16000000000, total_volume: 340000000, circulating_supply: 35600000000, market_cap_rank: 10 },
  { id: 'dogecoin', name: 'Dogecoin', symbol: 'doge', current_price: 0.14, price_change_percentage_24h: 4.6, market_cap: 21000000000, total_volume: 1800000000, circulating_supply: 144000000000, market_cap_rank: 8 },
  { id: 'polkadot', name: 'Polkadot', symbol: 'dot', current_price: 7.24, price_change_percentage_24h: 3.5, market_cap: 9800000000, total_volume: 180000000, circulating_supply: 1350000000, market_cap_rank: 14 },
  { id: 'avalanche-2', name: 'Avalanche', symbol: 'avax', current_price: 36.50, price_change_percentage_24h: 5.1, market_cap: 14200000000, total_volume: 420000000, circulating_supply: 390000000, market_cap_rank: 12 },
  { id: 'chainlink', name: 'Chainlink', symbol: 'link', current_price: 18.20, price_change_percentage_24h: -0.9, market_cap: 10600000000, total_volume: 310000000, circulating_supply: 580000000, market_cap_rank: 15 },
  { id: 'uniswap', name: 'Uniswap', symbol: 'uni', current_price: 7.80, price_change_percentage_24h: 2.3, market_cap: 4600000000, total_volume: 150000000, circulating_supply: 590000000, market_cap_rank: 19 },
  { id: 'polygon', name: 'Polygon', symbol: 'matic', current_price: 0.72, price_change_percentage_24h: -2.3, market_cap: 7200000000, total_volume: 240000000, circulating_supply: 9900000000, market_cap_rank: 20 },
  { id: 'near', name: 'NEAR Protocol', symbol: 'near', current_price: 6.12, price_change_percentage_24h: 6.7, market_cap: 6500000000, total_volume: 280000000, circulating_supply: 1060000000, market_cap_rank: 18 },
  { id: 'litecoin', name: 'Litecoin', symbol: 'ltc', current_price: 82.40, price_change_percentage_24h: -1.1, market_cap: 6100000000, total_volume: 390000000, circulating_supply: 74000000, market_cap_rank: 21 }
];

/**
 * Fetch live data from CoinGecko or fallback to mock simulations
 */
async function fetchCoinsData() {
  try {
    const idsString = DEFAULT_COIN_IDS.join(',');
    const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${idsString}&order=market_cap_desc`;
    
    // Add CoinGecko API Key header if available
    const config = {};
    if (process.env.COINGECKO_API_KEY) {
      config.headers = { 'x-cg-demo-api-key': process.env.COINGECKO_API_KEY };
    }

    const response = await axios.get(url, config);
    if (response.data && Array.isArray(response.data)) {
      coinsCache = response.data;
      console.log("Live CoinGecko prices updated successfully.");
      return coinsCache;
    }
  } catch (error) {
    console.warn("CoinGecko API unavailable (Rate limit or network issues). Falling back to mock generator.");
    
    // If cache is empty, seed it with mock list
    if (coinsCache.length === 0) {
      coinsCache = JSON.parse(JSON.stringify(MOCK_COINS));
    }
    
    // Simulate minor fluctuations in cached assets
    coinsCache = coinsCache.map(coin => {
      const volatility = 0.015; // 1.5% max shift
      const deltaPercent = (Math.random() - 0.5) * volatility;
      const originalPrice = coin.current_price;
      const newPrice = originalPrice * (1 + deltaPercent);
      
      return {
        ...coin,
        current_price: parseFloat(newPrice.toFixed(4)),
        price_change_percentage_24h: parseFloat((coin.price_change_percentage_24h + (deltaPercent * 100)).toFixed(2)),
        total_volume: Math.round(coin.total_volume * (1 + (Math.random() - 0.5) * 0.05))
      };
    });
  }
  
  // Send websocket pricing update notification to all listeners
  socketService.broadcast('price_update', coinsCache);
  
  return coinsCache;
}

/**
 * Return current cached coins data
 */
async function getCoinsData() {
  if (coinsCache.length === 0) {
    await fetchCoinsData();
  }
  return coinsCache;
}

/**
 * Get historical price points for portfolio charts
 */
async function getCoinHistory(coinId, days = 7) {
  try {
    const url = `https://api.coingecko.com/api/v3/coins/${coinId}/market_chart?vs_currency=usd&days=${days}`;
    const config = {};
    if (process.env.COINGECKO_API_KEY) {
      config.headers = { 'x-cg-demo-api-key': process.env.COINGECKO_API_KEY };
    }
    
    const response = await axios.get(url, config);
    if (response.data && response.data.prices) {
      return response.data.prices.map(([timestamp, price]) => ({
        timestamp,
        price
      }));
    }
  } catch (error) {
    // Generate realistic simulated mock historical data
    console.warn(`Generating simulated history for '${coinId}'`);
    const history = [];
    const pointsCount = days * 4; // 4 points per day
    const now = Date.now();
    const targetCoin = MOCK_COINS.find(c => c.id === coinId) || MOCK_COINS[0];
    let initialPrice = targetCoin.current_price * 0.9; // Start slightly lower
    
    for (let i = 0; i < pointsCount; i++) {
      const timeOffset = (pointsCount - i) * (24 / 4) * 60 * 60 * 1000;
      initialPrice = initialPrice * (1 + (Math.random() - 0.48) * 0.02); // upward biased random walk
      history.push({
        timestamp: now - timeOffset,
        price: parseFloat(initialPrice.toFixed(4))
      });
    }
    return history;
  }
}

// Set up periodic real-time pricing updates
let cronInterval = null;
function startPricingScheduler() {
  if (!cronInterval) {
    cronInterval = setInterval(fetchCoinsData, 30000); // 30 seconds
    console.log("WebSocket Market pricing schedule started (30s interval).");
  }
}

module.exports = {
  getCoinsData,
  getCoinHistory,
  fetchCoinsData,
  startPricingScheduler
};
