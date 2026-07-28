import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../services/api';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
  Tooltip, PieChart, Pie, Cell, Legend
} from 'recharts';

export default function AIMarketIntelligence() {
  const navigate = useNavigate();
  // Tabs: 'market', 'forecast', 'simulator', 'advisor'
  const [activeTab, setActiveTab] = useState('market');

  // Market Intelligence state
  const [marketIntel, setMarketIntel] = useState(null);
  const [intelLoading, setIntelLoading] = useState(true);

  // Forecasting state
  const [selectedCoin, setSelectedCoin] = useState('ethereum');
  const [forecast, setForecast] = useState(null);
  const [forecastLoading, setForecastLoading] = useState(false);

  // Investment Simulator state
  const [simAmount, setSimAmount] = useState(''); // INR
  const [simPeriod, setSimPeriod] = useState('1y'); // '1w', '1m', '3m', '6m', '1y', '2y', '3y', '5y'
  const [simToken, setSimToken] = useState('ethereum');
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);
  const [coinOptions, setCoinOptions] = useState([]);

  // Advisor state
  const [advisorData, setAdvisorData] = useState(null);
  const [advisorLoading, setAdvisorLoading] = useState(true);

  // Fetch coin options dynamically to support all 13+ cryptocurrencies
  useEffect(() => {
    const fetchCoins = async () => {
      try {
        const res = await API.get('/market/prices');
        if (res.data.success) {
          setCoinOptions(res.data.prices);
        }
      } catch (err) {
        console.error("Failed to load coin options for simulator", err);
      }
    };
    fetchCoins();
  }, []);

  const fetchMarketIntel = async (force = false) => {
    if (marketIntel && !force) return;
    setIntelLoading(true);
    try {
      const res = await API.post('/ai/market-intelligence');
      if (res.data.success) {
        setMarketIntel(res.data.data);
      }
    } catch (err) {
      console.error("Failed to load AI market intelligence", err);
    } finally {
      setIntelLoading(false);
    }
  };

  const fetchForecast = async (force = false) => {
    if (forecast && !force && selectedCoin === forecast.coinId) return;
    setForecastLoading(true);
    try {
      const res = await API.post('/ai/forecast', { coinId: selectedCoin });
      if (res.data.success) {
        setForecast({ ...res.data.data, coinId: selectedCoin });
      }
    } catch (err) {
      console.error("Failed to load forecast for " + selectedCoin, err);
    } finally {
      setForecastLoading(false);
    }
  };

  const fetchAdvisor = async (force = false) => {
    if (advisorData && !force) return;
    setAdvisorLoading(true);
    try {
      const res = await API.post('/ai/portfolio-advisor');
      if (res.data.success) {
        setAdvisorData(res.data.data);
      }
    } catch (err) {
      console.error("Failed to load portfolio advisor", err);
    } finally {
      setAdvisorLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'market') {
      fetchMarketIntel();
    } else if (activeTab === 'forecast') {
      fetchForecast();
    } else if (activeTab === 'advisor') {
      fetchAdvisor();
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'forecast') {
      fetchForecast(true);
    }
  }, [selectedCoin]);

  // Run Simulator
  const handleSimulate = async (e) => {
    e.preventDefault();
    const amountVal = Number(simAmount);
    if (!amountVal || amountVal <= 0) return;
    setSimLoading(true);

    const periodDaysMap = {
      '1w': 7,
      '1m': 30,
      '3m': 90,
      '6m': 180,
      '1y': 365,
      '2y': 730,
      '3y': 1095,
      '5y': 1825
    };

    const days = periodDaysMap[simPeriod] || 365;

    try {
      const res = await API.get(`/market/history/${simToken}?days=${days}`);
      if (res.data.success && res.data.history && res.data.history.length > 0) {
        const historyData = res.data.history;
        const initialPriceUsd = historyData[0].price;
        const finalPriceUsd = historyData[historyData.length - 1].price;

        const USD_TO_INR = 83; // Standard conversion rate for INR display
        const initialPriceInr = initialPriceUsd * USD_TO_INR;
        const finalPriceInr = finalPriceUsd * USD_TO_INR;

        const coinsPurchased = amountVal / initialPriceInr;
        const currentValue = coinsPurchased * finalPriceInr;
        const profit = currentValue - amountVal;
        const roi = (((finalPriceInr - initialPriceInr) / initialPriceInr) * 100).toFixed(2);

        const chartData = historyData.map((pt) => {
          const date = new Date(pt.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
          const value = coinsPurchased * (pt.price * USD_TO_INR);
          return {
            name: date,
            value: parseFloat(value.toFixed(2))
          };
        });

        setSimResult({
          initial: amountVal,
          currentValue,
          roi,
          profit,
          chartData
        });
      }
    } catch (err) {
      console.error("Investment simulation execution failed", err);
    } finally {
      setSimLoading(false);
    }
  };

  // Pie chart colors
  const COLORS = ['#00f5ff', '#00e639', '#ffcc00', '#ff3366'];

  return (
    <div className="w-full p-gutter space-y-lg animate-[scan_0.4s_ease-out] font-label-mono text-xs text-on-surface">
      {/* Page Header */}
      <div className="flex items-center justify-between border-b border-outline-variant/20 pb-md">
        <div>
          <h1 className="font-display-lg text-2xl font-bold text-primary-container tracking-wider drop-shadow-[0_0_8px_rgba(0,245,255,0.3)]">
            AI_MARKET_INTELLIGENCE
          </h1>
          <p className="font-label-mono text-[10px] text-on-surface-variant/70 uppercase tracking-widest mt-1">
            Machine Learning Forecasting & Portfolio Advisor Systems
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex gap-sm bg-surface-container-low/50 p-xs rounded-lg border border-outline-variant/10">
          {['market', 'forecast', 'simulator', 'advisor'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`font-label-mono text-[10px] px-md py-xs rounded uppercase tracking-wider transition-all duration-300 ${activeTab === tab
                ? 'bg-primary-container text-surface-dim font-bold shadow-[0_0_10px_rgba(0,245,255,0.35)]'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-variant/20'
                }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: MARKET INTELLIGENCE OVERVIEW */}
      {activeTab === 'market' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-lg">
          <div className="col-span-3 flex justify-between items-center bg-surface-container-low/30 p-sm rounded-lg border border-outline-variant/10">
            <span className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-wider">Real-time AI Market Intelligence Feed</span>
            <button
              onClick={() => fetchMarketIntel(true)}
              className="flex items-center gap-xs text-[10px] uppercase font-bold text-primary-container hover:text-on-surface bg-primary-container/10 px-sm py-1 rounded border border-primary-container/20 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[12px]">refresh</span>
              Refresh Analysis
            </button>
          </div>
          {intelLoading ? (
            <div className="col-span-3 text-center py-xl font-label-mono text-xs text-primary-container animate-pulse">
              ANALYZING GLOBAL ORDER BOOKS...
            </div>
          ) : (
            <>
              {/* Overall Trend Card */}
              <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 space-y-md">
                <span className="material-symbols-outlined text-primary-container text-[36px]">trending_up</span>
                <h3 className="font-headline-lg text-sm text-on-surface-variant uppercase tracking-wider">AI_Trend_Forecast</h3>
                <div className="flex items-baseline gap-sm">
                  <span className="font-display-lg text-3xl font-bold text-secondary-fixed">
                    {marketIntel?.trend}
                  </span>
                  <span className="font-label-mono text-xs text-on-surface-variant">
                    ({marketIntel?.confidenceScore} Confidence)
                  </span>
                </div>
                <div className="space-y-xs font-label-mono text-[11px] text-on-surface-variant/80 border-t border-outline-variant/15 pt-sm">
                  <div className="flex justify-between">
                    <span>Sentiment Index:</span>
                    <span className="text-primary-container font-bold">{marketIntel?.sentiment}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Risk Level:</span>
                    <span className="text-error font-bold">{marketIntel?.riskScore}/100</span>
                  </div>
                </div>
              </div>

              {/* Price Ranges & Support */}
              <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 space-y-md">
                <span className="material-symbols-outlined text-primary-container text-[36px]">insights</span>
                <h3 className="font-headline-lg text-sm text-on-surface-variant uppercase tracking-wider">Support & Resistance</h3>
                <div className="space-y-sm font-label-mono text-xs pt-xs">
                  <div className="flex justify-between border-b border-outline-variant/10 pb-xs">
                    <span>BTC Support:</span>
                    <span className="text-secondary-fixed font-bold">{marketIntel?.supportLevel}</span>
                  </div>
                  <div className="flex justify-between border-b border-outline-variant/10 pb-xs">
                    <span>BTC Resistance:</span>
                    <span className="text-error font-bold">{marketIntel?.resistanceLevel}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Target Range (24h):</span>
                    <span className="text-primary-container font-bold">{marketIntel?.expectedPriceRange}</span>
                  </div>
                </div>
              </div>

              {/* Expert Explanation */}
              <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 space-y-md col-span-1 md:col-span-3">
                <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">AI Analysis Explanation</h3>
                <p className="font-body-md text-sm text-on-surface-variant/90 leading-relaxed">
                  {marketIntel?.explanation}
                </p>
                <div className="p-xs bg-surface-container-low/40 rounded border border-outline-variant/15 font-label-mono text-[9px] text-on-surface-variant/60">
                  Assessment computed using real-time price volatility nodes and trading volumes.
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: AI TREND FORECAST */}
      {activeTab === 'forecast' && (
        <div className="space-y-lg">
          <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 space-y-md">
            <div className="flex items-center justify-between">
              <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">Historical Trend Extrapolation</h3>

              <div className="flex items-center gap-sm">
                <button
                  onClick={() => fetchForecast(true)}
                  className="flex items-center gap-xs text-[10px] uppercase font-bold text-primary-container hover:text-on-surface bg-primary-container/10 px-sm py-1 rounded border border-primary-container/20 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[12px]">refresh</span>
                  Refresh
                </button>
                <select
                  value={selectedCoin}
                  onChange={(e) => setSelectedCoin(e.target.value)}
                  className="bg-surface-dim border border-outline-variant/30 rounded px-sm py-xs font-label-mono text-xs text-on-surface"
                >
                  <option value="bitcoin">Bitcoin (BTC)</option>
                  <option value="ethereum">Ethereum (ETH)</option>
                  <option value="solana">Solana (SOL)</option>
                  <option value="polygon">Polygon (MATIC)</option>
                </select>
              </div>
            </div>

            {forecastLoading ? (
              <div className="text-center py-xl font-label-mono text-xs text-primary-container animate-pulse">
                COMPUTING FORWARD MODEL VECTORS...
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-md pt-sm">
                <div className="p-md bg-surface-container-low/40 rounded-lg border border-outline-variant/15 text-center space-y-xs">
                  <span className="font-label-mono text-[10px] text-on-surface-variant uppercase">Short-Term (24h)</span>
                  <p className="font-headline-md text-lg text-secondary-fixed font-bold uppercase">{forecast?.shortTerm}</p>
                </div>
                <div className="p-md bg-surface-container-low/40 rounded-lg border border-outline-variant/15 text-center space-y-xs">
                  <span className="font-label-mono text-[10px] text-on-surface-variant uppercase">Medium-Term (7d)</span>
                  <p className="font-headline-md text-lg text-primary-container font-bold uppercase">{forecast?.mediumTerm}</p>
                </div>
                <div className="p-md bg-surface-container-low/40 rounded-lg border border-outline-variant/15 text-center space-y-xs">
                  <span className="font-label-mono text-[10px] text-on-surface-variant uppercase">Long-Term (30d)</span>
                  <p className="font-headline-md text-lg text-secondary-fixed font-bold uppercase">{forecast?.longTerm}</p>
                </div>

                <div className="col-span-3 space-y-sm border-t border-outline-variant/10 pt-md mt-sm">
                  <div className="flex justify-between font-label-mono text-xs">
                    <span>Expected Range: <strong className="text-primary-container ml-xs">{forecast?.expectedRange}</strong></span>
                    <span>AI Confidence: <strong className="text-secondary-fixed ml-xs">{forecast?.confidence}</strong></span>
                  </div>
                  <p className="text-sm text-on-surface-variant/80 italic">
                    {forecast?.explanation}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Forecast Disclaimer */}
          <div className="p-md bg-error/5 border border-error/25 rounded-lg flex gap-md items-start">
            <span className="material-symbols-outlined text-error">warning</span>
            <p className="font-label-mono text-[10px] text-error/80 uppercase tracking-wide">
              <strong>DISCLAIMER:</strong> This forecast is generated using historical data and machine learning. It is only an estimation and should not be considered financial advice.
            </p>
          </div>
        </div>
      )}

      {/* TAB 3: INVESTMENT SIMULATOR */}
      {activeTab === 'simulator' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-lg">
          {/* Simulator Form */}
          <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 space-y-md">
            <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">ROI_Investment_Simulator</h3>
            <form onSubmit={handleSimulate} className="space-y-md">
              <div className="space-y-xs">
                <label className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-wider">
                  Principal Amount (INR - ₹)
                </label>
                <input
                  type="number"
                  value={simAmount}
                  placeholder="Enter amount"
                  onChange={(e) => {
                    const val = e.target.value;
                    setSimAmount(val === '' ? '' : Number(val));
                  }}
                  className="w-full bg-surface-dim border border-outline-variant/30 rounded px-sm py-md text-on-surface font-label-mono text-xs focus:ring-1 focus:ring-primary-container"
                />
              </div>

              <div className="grid grid-cols-2 gap-sm">
                <div className="space-y-xs">
                  <label className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-wider">Asset Node</label>
                  <select
                    value={simToken}
                    onChange={(e) => setSimToken(e.target.value)}
                    className="w-full bg-surface-dim border border-outline-variant/30 rounded px-sm py-md text-on-surface font-label-mono text-xs"
                  >
                    {coinOptions.length > 0 ? (
                      coinOptions.map(c => (
                        <option key={c.id} value={c.id}>{c.name} ({c.symbol.toUpperCase()})</option>
                      ))
                    ) : (
                      <>
                        <option value="bitcoin">Bitcoin (BTC)</option>
                        <option value="ethereum">Ethereum (ETH)</option>
                        <option value="solana">Solana (SOL)</option>
                        <option value="binancecoin">BNB (BNB)</option>
                        <option value="ripple">XRP (XRP)</option>
                        <option value="cardano">Cardano (ADA)</option>
                        <option value="dogecoin">Dogecoin (DOGE)</option>
                        <option value="polkadot">Polkadot (DOT)</option>
                        <option value="avalanche-2">Avalanche (AVAX)</option>
                        <option value="chainlink">Chainlink (LINK)</option>
                        <option value="uniswap">Uniswap (UNI)</option>
                        <option value="polygon">Polygon (MATIC)</option>
                        <option value="near">NEAR Protocol (NEAR)</option>
                        <option value="litecoin">Litecoin (LTC)</option>
                      </>
                    )}
                  </select>
                </div>

                <div className="space-y-xs">
                  <label className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-wider">Time Interval</label>
                  <select
                    value={simPeriod}
                    onChange={(e) => setSimPeriod(e.target.value)}
                    className="w-full bg-surface-dim border border-outline-variant/30 rounded px-sm py-md text-on-surface font-label-mono text-xs"
                  >
                    <option value="1w">1 Week Ago</option>
                    <option value="1m">1 Month Ago</option>
                    <option value="3m">3 Months Ago</option>
                    <option value="6m">6 Months Ago</option>
                    <option value="1y">1 Year Ago</option>
                    <option value="2y">2 Years Ago</option>
                    <option value="3y">3 Years Ago</option>
                    <option value="5y">5 Years Ago</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-primary-container text-surface-dim font-label-mono font-bold py-md rounded hover:shadow-[0_0_15px_rgba(0,245,255,0.4)] transition-all uppercase tracking-wider text-xs"
              >
                Execute Simulation
              </button>
            </form>
          </div>

          {/* Simulator results */}
          <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 flex flex-col justify-between">
            {simResult ? (
              <div className="space-y-md h-full flex flex-col justify-between">
                <div>
                  <h3 className="font-headline-lg text-sm text-on-surface uppercase tracking-wider mb-sm">Simulation Output</h3>
                  <div className="grid grid-cols-2 gap-sm font-label-mono text-xs">
                    <div className="bg-surface-container-low/40 p-sm rounded border border-outline-variant/10">
                      <span className="text-[10px] text-on-surface-variant uppercase">Initial Investment</span>
                      <p className="text-sm font-bold text-on-surface">₹{simResult.initial.toLocaleString()}</p>
                    </div>
                    <div className="bg-surface-container-low/40 p-sm rounded border border-outline-variant/10">
                      <span className="text-[10px] text-on-surface-variant uppercase">Current Value</span>
                      <p className="text-sm font-bold text-secondary-fixed">₹{simResult.currentValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                    </div>
                    <div className="bg-surface-container-low/40 p-sm rounded border border-outline-variant/10">
                      <span className="text-[10px] text-on-surface-variant uppercase">Profit / Loss</span>
                      <p className="text-sm font-bold text-secondary-fixed">+₹{simResult.profit.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                    </div>
                    <div className="bg-surface-container-low/40 p-sm rounded border border-outline-variant/10">
                      <span className="text-[10px] text-on-surface-variant uppercase">ROI Metric</span>
                      <p className="text-sm font-bold text-primary-container">{simResult.roi}%</p>
                    </div>
                  </div>
                </div>

                <div className="h-40 mt-sm">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={simResult.chartData}>
                      <defs>
                        <linearGradient id="simGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#00f5ff" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#00f5ff" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="name" stroke="#ffffff30" style={{ fontSize: '9px', fontFamily: 'monospace' }} />
                      <Tooltip contentStyle={{ background: '#111518', border: '1px solid rgba(0, 245, 255, 0.2)' }} />
                      <Area type="monotone" dataKey="value" stroke="#00f5ff" fillOpacity={1} fill="url(#simGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-xl">
                <span className="material-symbols-outlined text-[48px] text-on-surface-variant/40 animate-pulse">calculate</span>
                <p className="font-label-mono text-xs text-on-surface-variant/80 uppercase mt-sm">Awaiting Simulator Input Parameters</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SMART PORTFOLIO ADVISOR */}
      {activeTab === 'advisor' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-lg">
          {(!advisorLoading && !advisorData?.noWallets) && (
            <div className="col-span-3 flex justify-between items-center bg-surface-container-low/30 p-sm rounded-lg border border-outline-variant/10">
              <span className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-wider">Secure AI Portfolio Advisor Audit</span>
              <button
                onClick={() => fetchAdvisor(true)}
                className="flex items-center gap-xs text-[10px] uppercase font-bold text-primary-container hover:text-on-surface bg-primary-container/10 px-sm py-1 rounded border border-primary-container/20 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[12px]">refresh</span>
                Refresh Audit
              </button>
            </div>
          )}
          {advisorLoading ? (
            <div className="col-span-3 text-center py-xl font-label-mono text-xs text-primary-container animate-pulse">
              ANALYZING NODE DIVERSIFICATION PATTERNS...
            </div>
          ) : advisorData?.noWallets ? (
            <div className="col-span-3 glass-card glass-panel rounded-xl p-xl border border-white/5 flex flex-col items-center justify-center text-center space-y-md py-12">
              <span className="material-symbols-outlined text-primary-container text-[48px] animate-pulse font-bold">account_balance_wallet</span>
              <h3 className="font-headline-lg text-base text-primary-container uppercase tracking-wider">No Wallet Connected</h3>
              <p className="font-body-md text-sm text-on-surface-variant/90 max-w-md">
                Please establish or connect a secure wallet address first. The AI Portfolio Advisor requires access to your portfolio allocation and asset distribution vectors to generate personalized security recommendations.
              </p>
              <button
                onClick={() => navigate('/wallet')}
                className="bg-primary-container text-surface-dim font-label-mono font-bold px-lg py-md rounded-lg hover:shadow-[0_0_15px_rgba(0,245,255,0.4)] active:scale-95 transition-all duration-300 uppercase tracking-wider text-xs border border-primary-container"
              >
                Go to Wallets
              </button>
            </div>
          ) : (
            <>
              {/* Health Metrics */}
              <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 space-y-md flex flex-col justify-between">
                <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">Health Assessment</h3>

                <div className="space-y-sm font-label-mono text-xs pt-xs">
                  <div className="flex justify-between border-b border-outline-variant/15 pb-sm">
                    <span>Portfolio Health:</span>
                    <span className="text-secondary-fixed font-bold">{advisorData?.healthScore}/100</span>
                  </div>
                  <div className="flex justify-between border-b border-outline-variant/15 pb-sm">
                    <span>Diversification:</span>
                    <span className="text-primary-container font-bold">{advisorData?.diversificationScore}/100</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Risk Index:</span>
                    <span className="text-error font-bold">{advisorData?.riskScore}/100</span>
                  </div>
                </div>

                <div className="p-xs bg-surface-container-low/40 rounded border border-outline-variant/10 text-center font-label-mono text-[9px] text-on-surface-variant/60 uppercase">
                  Node health optimal
                </div>
              </div>

              {/* Asset Allocations */}
              <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 space-y-xs flex flex-col justify-between">
                <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider mb-sm">Asset Allocation</h3>

                {advisorData?.allocations && advisorData.allocations.length > 0 ? (
                  <div className="h-44 flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={advisorData.allocations}
                          cx="50%"
                          cy="50%"
                          innerRadius={45}
                          outerRadius={60}
                          paddingAngle={5}
                          dataKey="percentage"
                          nameKey="asset"
                        >
                          {advisorData.allocations.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="text-center font-label-mono text-xs text-on-surface-variant py-md">
                    No Assets Found
                  </div>
                )}
              </div>

              {/* Suggestions & Warnings */}
              <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 col-span-1 md:col-span-3 space-y-md">
                <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">AI Advisor Recommendations</h3>

                <div className="space-y-sm">
                  <h4 className="font-label-mono text-xs text-secondary-fixed uppercase tracking-wider">Allocation Suggestions:</h4>
                  <ul className="list-disc pl-md text-sm text-on-surface-variant/90 space-y-xs">
                    {advisorData?.suggestions?.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-sm border-t border-outline-variant/15 pt-sm">
                  <h4 className="font-label-mono text-xs text-error uppercase tracking-wider">Exposure & Risks:</h4>
                  <ul className="list-disc pl-md text-sm text-on-surface-variant/90 space-y-xs">
                    {advisorData?.warnings?.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
