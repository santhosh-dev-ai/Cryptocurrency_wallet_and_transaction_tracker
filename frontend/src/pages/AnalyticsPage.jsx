import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { fetchLivePrices, fetchCoinHistory } from '../store/marketSlice';

// 14 assets high-fidelity mock fallback matching design screenshots
const MOCK_PRICES_FALLBACK = [
  { id: 'bitcoin', name: 'Bitcoin', symbol: 'btc', current_price: 73263.00, price_change_percentage_24h: 0.12, market_cap: 1468285595495, total_volume: 32488272850, circulating_supply: 20035998, market_cap_rank: 1 },
  { id: 'ethereum', name: 'Ethereum', symbol: 'eth', current_price: 1999.97, price_change_percentage_24h: 1.01, market_cap: 241458000000, total_volume: 14500000000, circulating_supply: 120100000, market_cap_rank: 2 },
  { id: 'binancecoin', name: 'BNB', symbol: 'bnb', current_price: 635.77, price_change_percentage_24h: 0.96, market_cap: 95340000000, total_volume: 1200000000, circulating_supply: 149500000, market_cap_rank: 4 },
  { id: 'ripple', name: 'XRP', symbol: 'xrp', current_price: 1.31, price_change_percentage_24h: 1.71, market_cap: 72000000000, total_volume: 890000000, circulating_supply: 55000000000, market_cap_rank: 5 },
  { id: 'solana', name: 'Solana', symbol: 'sol', current_price: 81.60, price_change_percentage_24h: 1.19, market_cap: 47180000000, total_volume: 3800000000, circulating_supply: 446000000, market_cap_rank: 7 },
  { id: 'dogecoin', name: 'Dogecoin', symbol: 'doge', current_price: 0.0907, price_change_percentage_24h: 1.49, market_cap: 13278000000, total_volume: 1800000000, circulating_supply: 144000000000, market_cap_rank: 10 },
  { id: 'cardano', name: 'Cardano', symbol: 'ada', current_price: 0.2328, price_change_percentage_24h: 1.63, market_cap: 8638000000, total_volume: 340000000, circulating_supply: 35600000000, market_cap_rank: 16 },
  { id: 'chainlink', name: 'Chainlink', symbol: 'link', current_price: 8.92, price_change_percentage_24h: 0.95, market_cap: 5120000000, total_volume: 310000000, circulating_supply: 580000000, market_cap_rank: 19 },
  { id: 'polkadot', name: 'Polkadot', symbol: 'dot', current_price: 7.24, price_change_percentage_24h: 3.5, market_cap: 9800000000, total_volume: 180000000, circulating_supply: 1350000000, market_cap_rank: 14 },
  { id: 'avalanche-2', name: 'Avalanche', symbol: 'avax', current_price: 36.50, price_change_percentage_24h: 5.1, market_cap: 14200000000, total_volume: 420000000, circulating_supply: 390000000, market_cap_rank: 12 },
  { id: 'uniswap', name: 'Uniswap', symbol: 'uni', current_price: 7.80, price_change_percentage_24h: 2.3, market_cap: 4600000000, total_volume: 150000000, circulating_supply: 590000000, market_cap_rank: 20 },
  { id: 'polygon', name: 'Polygon', symbol: 'matic', current_price: 0.72, price_change_percentage_24h: -2.3, market_cap: 7200000000, total_volume: 240000000, circulating_supply: 9900000000, market_cap_rank: 22 },
  { id: 'near', name: 'NEAR Protocol', symbol: 'near', current_price: 6.12, price_change_percentage_24h: 6.7, market_cap: 6500000000, total_volume: 280000000, circulating_supply: 1060000000, market_cap_rank: 18 },
  { id: 'litecoin', name: 'Litecoin', symbol: 'lite', current_price: 82.40, price_change_percentage_24h: -1.1, market_cap: 6100000000, total_volume: 390000000, circulating_supply: 74000000, market_cap_rank: 21 }
];

// 14 official digital asset brand icons mapping
const COIN_LOGOS = {
  bitcoin: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/btc.png',
  ethereum: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/eth.png',
  solana: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/sol.png',
  binancecoin: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/bnb.png',
  ripple: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/xrp.png',
  cardano: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/ada.png',
  dogecoin: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/doge.png',
  polkadot: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/dot.png',
  'avalanche-2': 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/avax.png',
  chainlink: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/link.png',
  uniswap: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/uni.png',
  polygon: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/matic.png',
  near: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/near.png',
  litecoin: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/ltc.png'
};

export default function AnalyticsPage() {
  const dispatch = useDispatch();
  const location = useLocation();
  const { prices, history, loading: marketLoading } = useSelector((state) => state.market);

  const [activeAssetId, setActiveAssetId] = useState('bitcoin');
  const [timeframe, setTimeframe] = useState(7); // default 7 days
  const [searchQuery, setSearchQuery] = useState('');
  const [historyLoading, setHistoryLoading] = useState(false);

  // Compute actual prices source
  const displayPrices = prices.length > 0 ? prices : MOCK_PRICES_FALLBACK;

  // React Router pre-selection listener
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const coinParam = searchParams.get('coin');
    if (coinParam) {
      setActiveAssetId(coinParam);
    } else if (location.state && location.state.selectAssetId) {
      setActiveAssetId(location.state.selectAssetId);
    }
  }, [location.search, location.state]);

  useEffect(() => {
    dispatch(fetchLivePrices());
  }, [dispatch]);

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      await dispatch(fetchCoinHistory({ coinId: activeAssetId, days: timeframe })).unwrap();
    } catch (err) {
      console.error('Failed to load coin history:', err);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [activeAssetId, timeframe]);

  // Find active asset detail
  const activeAsset = displayPrices.find((p) => p.id === activeAssetId) || displayPrices[0] || {
    id: 'bitcoin',
    name: 'Bitcoin',
    symbol: 'btc',
    current_price: 73263.00,
    price_change_percentage_24h: 0.12,
    market_cap: 1468285595495,
    total_volume: 32488272850,
    circulating_supply: 20035998,
    market_cap_rank: 1
  };

  // Generate realistic simulated mock historical data if API is offline/rate-limited
  const getMockHistoryData = (coinId, currentPrice, changePercent24h, days) => {
    const pointsCount = days === 1 ? 24 : days === 7 ? 40 : days === 30 ? 60 : 120;
    const data = [];
    const now = Date.now();
    const stepMs = (days * 24 * 60 * 60 * 1000) / pointsCount;
    
    // Simulate volatility parameter based on asset rank
    const isStable = coinId.includes('usd') || coinId.includes('tether');
    const volatilityFactor = isStable ? 0.0005 : coinId === 'bitcoin' ? 0.007 : coinId === 'ethereum' ? 0.012 : 0.025;
    
    let priceWalk = currentPrice;
    for (let i = pointsCount - 1; i >= 0; i--) {
      const timestamp = now - (pointsCount - 1 - i) * stepMs;
      const randomDrift = (Math.random() - 0.49) * volatilityFactor;
      // daily drift bias
      const drift = (changePercent24h / 100) / pointsCount;
      priceWalk = priceWalk / (1 + randomDrift + drift);
      data.push({
        timestamp,
        price: parseFloat(priceWalk.toFixed(4))
      });
    }
    return data.reverse();
  };

  // Get historical data for the chart
  const apiHistoryData = history[activeAssetId];
  const rawHistoryData = (apiHistoryData && apiHistoryData.length > 0)
    ? apiHistoryData 
    : getMockHistoryData(activeAssetId, activeAsset.current_price, activeAsset.price_change_percentage_24h, timeframe);

  const chartData = rawHistoryData.map((pt, index) => {
    const date = new Date(pt.timestamp);
    let label = '';
    if (timeframe === 1) {
      label = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
    } else if (timeframe <= 7) {
      label = `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}:00`;
    } else {
      label = `${date.getMonth() + 1}/${date.getDate()}`;
    }
    return {
      label,
      value: pt.price,
      time: date.toLocaleString()
    };
  });

  // Calculate historical indicators (Min, Max, Spread, Volatility)
  const pricesList = rawHistoryData.map(pt => pt.price);
  const minPrice = pricesList.length > 0 ? Math.min(...pricesList) : activeAsset.current_price * 0.95;
  const maxPrice = pricesList.length > 0 ? Math.max(...pricesList) : activeAsset.current_price * 1.05;
  const priceSpread = maxPrice - minPrice;
  const priceSpreadPercentage = minPrice > 0 ? (priceSpread / minPrice) * 100 : 0;

  // Compute Standard Deviation as a Volatility Index representation
  const getVolatilityIndex = () => {
    if (pricesList.length === 0) return 2.45; // default simulated volatility
    const mean = pricesList.reduce((acc, p) => acc + p, 0) / pricesList.length;
    const sqDiffs = pricesList.map(p => Math.pow(p - mean, 2));
    const avgSqDiff = sqDiffs.reduce((acc, d) => acc + d, 0) / sqDiffs.length;
    const stdDev = Math.sqrt(avgSqDiff);
    return mean > 0 ? ((stdDev / mean) * 100).toFixed(2) : 2.45;
  };

  // Filter assets list based on search query
  const filteredPrices = displayPrices.filter(
    (coin) =>
      coin.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      coin.symbol.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-[1440px] mx-auto p-gutter grid grid-cols-12 gap-lg animate-[scan_0.4s_ease-out] font-label-mono text-xs text-on-surface">
      
      {/* LEFT COLUMN: Price Chart and Telemetry Statistics (8 of 12 columns) */}
      <div className="col-span-12 lg:col-span-8 space-y-lg">
        
        {/* Active Asset Info Bar */}
        <section className="glass-panel rounded-xl p-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-md">
          <div className="flex items-center gap-md">
            <img 
              alt={activeAsset.name} 
              className="h-10 w-10 rounded-full bg-surface-container-high/50 p-1 object-contain border border-primary-container/20 shadow-[0_0_10px_rgba(0,245,255,0.15)]" 
              src={COIN_LOGOS[activeAsset.id] || activeAsset.image}
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = 'https://assets.coingecko.com/coins/images/1/large/bitcoin.png';
              }}
            />
            <div>
              <div className="flex items-center gap-sm">
                <h3 className="font-headline-lg text-lg text-primary uppercase tracking-wider">{activeAsset.name}</h3>
                <span className="text-outline text-[10px] uppercase font-bold">({activeAsset.symbol})</span>
                <span className="px-sm py-[2px] bg-surface-variant/30 text-outline text-[9px] rounded font-bold">RANK #{activeAsset.market_cap_rank || 1}</span>
              </div>
              <p className="text-on-surface-variant/80 mt-1 uppercase text-[10px]">Real-time cryptographic asset monitoring vectors</p>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xl font-bold text-primary-fixed-dim">
              ${activeAsset.current_price?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
            </div>
            <div className={`flex items-center justify-end gap-xs font-bold text-[10px] mt-1 ${
              activeAsset.price_change_percentage_24h >= 0 ? 'text-secondary-fixed-dim' : 'text-tertiary-fixed-dim'
            }`}>
              <span>{activeAsset.price_change_percentage_24h >= 0 ? '▲' : '▼'} {Math.abs(activeAsset.price_change_percentage_24h || 0).toFixed(2)}% (24H)</span>
            </div>
          </div>
        </section>

        {/* Historical Price Chart */}
        <section className="glass-panel rounded-xl p-lg space-y-md">
          <div className="flex justify-between items-center border-b border-outline-variant/10 pb-sm">
            <h3 className="font-headline-lg text-xs text-primary-container uppercase tracking-wider">Historical Price Telemetry</h3>
            
            {/* Timeframe selector */}
            <div className="flex gap-sm">
              {[
                { label: '24H', value: 1 },
                { label: '7D', value: 7 },
                { label: '30D', value: 30 },
                { label: '365D', value: 365 }
              ].map((tf) => (
                <button
                  key={tf.label}
                  onClick={() => setTimeframe(tf.value)}
                  className={`px-sm py-[2px] rounded font-label-mono text-[9px] transition-all uppercase ${
                    timeframe === tf.value
                      ? 'bg-primary-container text-surface-dim font-bold'
                      : 'bg-surface-container-high text-on-surface-variant hover:bg-primary-container/20'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          </div>

          {/* Chart Canvas */}
          <div className="h-72 w-full bg-surface-container-lowest/30 rounded relative overflow-hidden border border-outline-variant/10 p-xs">
            {historyLoading ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center bg-surface-dim/40 backdrop-blur-sm z-10">
                <div className="w-10 h-10 border-2 border-primary-container/20 border-t-primary-container rounded-full animate-spin"></div>
                <p className="text-outline uppercase text-[10px] tracking-wider mt-sm">Decrypting telemetry packets...</p>
              </div>
            ) : chartData.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center text-on-surface-variant uppercase opacity-40">
                No historical records loaded for this coin.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 15, right: 15, left: 35, bottom: 15 }}>
                  <defs>
                    <linearGradient id="glowGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00f5ff" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#00f5ff" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#3a494a" strokeDasharray="3 3" opacity={0.15} />
                  <XAxis 
                    dataKey="label" 
                    stroke="#849495" 
                    tickLine={false} 
                    axisLine={false}
                    tick={{ fill: '#849495', fontSize: 9, fontFamily: 'JetBrains Mono' }} 
                  />
                  <YAxis 
                    stroke="#849495" 
                    tickLine={false} 
                    axisLine={false}
                    tick={{ fill: '#849495', fontSize: 9, fontFamily: 'JetBrains Mono' }}
                    tickFormatter={(val) => `$${val.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: '#1c1b1b',
                      borderColor: 'rgba(0, 245, 255, 0.25)',
                      borderRadius: '8px',
                      fontFamily: 'JetBrains Mono',
                      color: '#e5e2e1',
                      fontSize: '11px'
                    }}
                    formatter={(value, name, props) => [`$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`, `Price (at ${props.payload.time})`]}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="value" 
                    stroke="#00f5ff" 
                    strokeWidth={2} 
                    fillOpacity={1} 
                    fill="url(#glowGrad)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Technical Indicators & Statistics Grid */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-md">
          {/* Peak High */}
          <div className="glass-panel p-md rounded-lg border border-outline-variant/10">
            <div className="text-on-surface-variant text-[9px] uppercase tracking-wider mb-xs">Interval Peak (High)</div>
            <div className="text-primary-fixed-dim font-bold text-sm font-label-mono">
              ${maxPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
            </div>
          </div>

          {/* Trough Low */}
          <div className="glass-panel p-md rounded-lg border border-outline-variant/10">
            <div className="text-on-surface-variant text-[9px] uppercase tracking-wider mb-xs">Interval Trough (Low)</div>
            <div className="text-primary-fixed-dim font-bold text-sm font-label-mono">
              ${minPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
            </div>
          </div>

          {/* Spread Spread */}
          <div className="glass-panel p-md rounded-lg border border-outline-variant/10">
            <div className="text-on-surface-variant text-[9px] uppercase tracking-wider mb-xs">Price Spread (Delta)</div>
            <div className="text-secondary-fixed font-bold text-sm font-label-mono">
              +${priceSpread.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
              <span className="text-[10px] ml-1">({priceSpreadPercentage.toFixed(2)}%)</span>
            </div>
          </div>

          {/* Volatility Index */}
          <div className="glass-panel p-md rounded-lg border border-outline-variant/10">
            <div className="text-on-surface-variant text-[9px] uppercase tracking-wider mb-xs">Volatility Index (StdDev)</div>
            <div className="text-primary font-bold text-sm font-label-mono">
              {getVolatilityIndex()}%
            </div>
          </div>
        </section>

        {/* Detailed Metrics Panel */}
        <section className="glass-panel p-lg rounded-xl">
          <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider mb-lg border-b border-outline-variant/10 pb-sm">Cryptographic Telemetry Variables</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-lg font-label-mono text-xs">
            <div className="space-y-md">
              <div className="flex justify-between items-center py-xs border-b border-outline-variant/5">
                <span className="text-outline uppercase text-[10px]">Market Cap Value</span>
                <span className="font-bold text-on-surface">${activeAsset.market_cap?.toLocaleString() || 'N/A'}</span>
              </div>
              <div className="flex justify-between items-center py-xs border-b border-outline-variant/5">
                <span className="text-outline uppercase text-[10px]">24h Trading Volume</span>
                <span className="font-bold text-on-surface">${activeAsset.total_volume?.toLocaleString() || 'N/A'}</span>
              </div>
            </div>

            <div className="space-y-md">
              <div className="flex justify-between items-center py-xs border-b border-outline-variant/5">
                <span className="text-outline uppercase text-[10px]">Circulating Supply</span>
                <span className="font-bold text-on-surface">{activeAsset.circulating_supply?.toLocaleString()} {activeAsset.symbol?.toUpperCase()}</span>
              </div>
              <div className="flex justify-between items-center py-xs border-b border-outline-variant/5">
                <span className="text-outline uppercase text-[10px]">Fully Diluted Val</span>
                <span className="font-bold text-on-surface">${(activeAsset.market_cap * 1.15)?.toLocaleString(undefined, { maximumFractionDigits: 0 }) || 'N/A'}</span>
              </div>
            </div>
          </div>
        </section>

      </div>

      {/* RIGHT COLUMN: Searchable Asset Index Panel (4 of 12 columns) */}
      <div className="col-span-12 lg:col-span-4 space-y-lg">
        
        {/* Searchable Ticker Panel */}
        <section className="glass-panel rounded-xl p-lg flex flex-col h-[740px] sticky top-24">
          <div className="flex justify-between items-center mb-md pb-xs border-b border-outline-variant/10">
            <h3 className="font-headline-lg text-sm text-primary uppercase tracking-wider">Asset Index</h3>
            <span className="flex items-center gap-xs text-[9px] text-secondary-fixed-dim bg-secondary-fixed-dim/10 px-sm py-[2px] rounded-full border border-secondary-fixed-dim/20 uppercase tracking-widest font-bold">
              Synced
            </span>
          </div>

          {/* Search bar */}
          <div className="relative mb-md w-full">
            <input
              type="text"
              className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg py-xs pl-md pr-xl text-on-surface focus:outline-none focus:border-primary transition-all placeholder-on-surface-variant/70 uppercase text-[10px] font-label-mono"
              placeholder="SEARCH ASSETS SYMBOLS..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <span className="material-symbols-outlined absolute right-md top-1/2 -translate-y-1/2 text-outline text-base">search</span>
          </div>

          {/* Scrollable list */}
          <div className="flex-1 overflow-y-auto space-y-sm pr-xs scrollbar-custom select-none">
            {marketLoading && prices.length === 0 ? (
              <div className="p-xl text-center text-outline uppercase animate-pulse">
                Accessing index pipelines...
              </div>
            ) : filteredPrices.length === 0 ? (
              <p className="text-center text-on-surface-variant/40 py-md uppercase text-[10px]">No coins matched search query.</p>
            ) : (
              filteredPrices.map((coin) => {
                const isActive = coin.id === activeAssetId;
                const isUp = coin.price_change_percentage_24h >= 0;
                return (
                  <div
                    key={coin.id}
                    onClick={() => setActiveAssetId(coin.id)}
                    className={`p-md rounded-lg border transition-all duration-300 flex items-center justify-between cursor-pointer ${
                      isActive
                        ? 'border-primary bg-primary-container/10 shadow-[0_0_12px_rgba(0,245,255,0.1)]'
                        : 'border-outline-variant/15 hover:border-primary-container/40 hover:bg-surface-variant/5'
                    }`}
                  >
                    <div className="flex items-center gap-sm">
                      <div className="text-[10px] text-outline font-bold w-4">#{coin.market_cap_rank || 1}</div>
                      <img 
                        alt={coin.name} 
                        className="h-6 w-6 rounded-full bg-surface-container-high/50 p-0.5 object-contain" 
                        src={COIN_LOGOS[coin.id] || coin.image}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = 'https://assets.coingecko.com/coins/images/1/large/bitcoin.png';
                        }}
                      />
                      <div>
                        <div className="font-bold uppercase text-[11px] text-on-surface leading-none">{coin.name}</div>
                        <span className="text-[9px] text-outline uppercase mt-0.5 inline-block">{coin.symbol}</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className={`font-bold text-[11px] ${isActive ? 'text-primary' : 'text-on-surface'}`}>
                        ${coin.current_price?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                      </div>
                      <div className={`text-[9px] font-bold mt-0.5 ${
                        isUp ? 'text-secondary-fixed' : 'text-error'
                      }`}>
                        {isUp ? '+' : ''}{coin.price_change_percentage_24h?.toFixed(2)}%
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

      </div>

    </div>
  );
}
