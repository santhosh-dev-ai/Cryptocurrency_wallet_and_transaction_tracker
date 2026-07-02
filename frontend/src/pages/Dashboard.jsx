import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { fetchWallets, fetchTransactionHistory } from '../store/walletSlice';
import { fetchLivePrices } from '../store/marketSlice';
import { useSocket } from '../hooks/useSocket';
import LiveAssetsList from '../components/LiveAssetsList';
import API from '../services/api';

export default function Dashboard({ onOpenSendModal, onOpenReceiveModal }) {
  const dispatch = useDispatch();
  useSocket(); // Trigger WebSockets live sync hook
  
  const { user } = useSelector((state) => state.auth);
  const { wallets, transactions, loading } = useSelector((state) => state.wallet);
  const { prices, loading: pricesLoading } = useSelector((state) => state.market);

  const [activeChartTab, setActiveChartTab] = useState('1D');
  const [liveWorth, setLiveWorth] = useState(0);
  const [performanceData, setPerformanceData] = useState([]);
  const [aiData, setAiData] = useState(null);


  useEffect(() => {
    dispatch(fetchWallets());
    dispatch(fetchTransactionHistory({ limit: 4 }));
    dispatch(fetchLivePrices());

    const fetchAiAdvisor = async () => {
      try {
        const res = await API.post('/ai/portfolio-advisor');
        if (res.data.success) {
          setAiData(res.data.data);
        }
      } catch (err) {
        console.error("AI Portfolio advisor failed to load in dashboard", err);
      }
    };
    fetchAiAdvisor();
  }, [dispatch]);

  // Compute aggregated portfolio balance from synced wallets based on network assets
  const getNetworkSymbol = (network) => {
    switch (network?.toLowerCase()) {
      case 'ethereum':
      case 'sepolia':
        return 'eth';
      case 'polygon':
        return 'matic';
      case 'solana':
        return 'sol';
      default:
        return 'eth';
    }
  };

  const getNetworkDefaultPrice = (symbol) => {
    switch (symbol) {
      case 'eth': return 3800;
      case 'matic': return 0.72;
      case 'sol': return 148.9;
      default: return 0;
    }
  };

  const computedWorth = wallets.reduce((acc, w) => {
    const symbol = getNetworkSymbol(w.network);
    const coinPrice = prices.find(p => p.symbol === symbol)?.current_price || getNetworkDefaultPrice(symbol);
    return acc + ((w.balance || 0) * coinPrice);
  }, 0);

  // Rolling real-time P&L graph scheduler (runs dynamically based on selected tab)
  useEffect(() => {
    // Generate 15 initial data points seeded based on selected tab
    const getInitialData = (tab) => {
      const seed = computedWorth > 0 ? computedWorth : (tab === '1D' ? 1245000 : tab === '1W' ? 1210000 : 1120000);
      const data = [];
      const now = new Date();
      
      // Step time representation (historical offsets)
      // 1D: 2 minutes steps, 1W: 12 hours steps, 1M: 2 days steps
      const stepMs = tab === '1D' ? 2 * 60 * 1000 : tab === '1W' ? 12 * 60 * 60 * 1000 : 2 * 24 * 60 * 60 * 1000;
      const drift = seed * (tab === '1D' ? 0.001 : tab === '1W' ? 0.003 : 0.006) || (tab === '1D' ? 1200 : tab === '1W' ? 2800 : 6500);
      
      let currentVal = seed;
      for (let i = 14; i >= 0; i--) {
        const historicalTime = new Date(now.getTime() - i * stepMs);
        let timeStr = "";
        if (tab === '1D') {
          timeStr = `${historicalTime.getHours().toString().padStart(2, '0')}:${historicalTime.getMinutes().toString().padStart(2, '0')}:${historicalTime.getSeconds().toString().padStart(2, '0')}`;
        } else if (tab === '1W') {
          timeStr = `${(historicalTime.getMonth() + 1)}/${historicalTime.getDate()} ${historicalTime.getHours().toString().padStart(2, '0')}:00`;
        } else {
          timeStr = `${(historicalTime.getMonth() + 1)}/${historicalTime.getDate()}`;
        }
        
        // Add pseudo random walk backwards
        const delta = (Math.random() - 0.48) * drift;
        currentVal = Math.max(0, Math.round(currentVal + delta));
        
        data.push({ value: currentVal, time: timeStr });
      }
      return data;
    };

    const initialData = getInitialData(activeChartTab);
    setPerformanceData(initialData);
    if (initialData.length > 0) {
      setLiveWorth(initialData[initialData.length - 1].value);
    }

    const intervalMs = activeChartTab === '1D' ? 2000 : activeChartTab === '1W' ? 4000 : 6000;
    const driftMax = (computedWorth > 0 ? computedWorth : 1248602) * (activeChartTab === '1D' ? 0.0012 : activeChartTab === '1W' ? 0.0028 : 0.0064);

    const interval = setInterval(() => {
      setPerformanceData((prevData) => {
        if (prevData.length === 0) return prevData;
        const lastItem = prevData[prevData.length - 1];
        const lastVal = lastItem.value;
        
        // Volatility drift factor
        const delta = (Math.random() - 0.47) * driftMax; // positive biased random walk
        const newVal = Math.max(0, Math.round(lastVal + delta));
        
        const now = new Date();
        let timeStr = "";
        if (activeChartTab === '1D') {
          timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
        } else if (activeChartTab === '1W') {
          timeStr = `${(now.getMonth() + 1)}/${now.getDate()} ${now.getHours().toString().padStart(2, '0')}:00`;
        } else {
          timeStr = `${(now.getMonth() + 1)}/${now.getDate()}`;
        }
        
        const newData = [...prevData, { value: newVal, time: timeStr }];
        
        // Maintain sliding window size of 15 entries
        if (newData.length > 15) {
          newData.shift();
        }
        
        setLiveWorth(newVal);
        return newData;
      });
    }, intervalMs);
    
    return () => clearInterval(interval);
  }, [activeChartTab, computedWorth]);

  // Map graph entries to relative time labels (e.g., T-28s for 1D, T-168h for 1W, T-28d for 1M)
  const chartData = performanceData.map((d, index) => {
    const diff = performanceData.length - 1 - index;
    let label = "";
    if (activeChartTab === '1D') {
      label = diff === 0 ? 'Now' : `T-${diff * 2}s`;
    } else if (activeChartTab === '1W') {
      label = diff === 0 ? 'Now' : `T-${diff * 12}h`;
    } else {
      label = diff === 0 ? 'Now' : `T-${diff * 2}d`;
    }
    return {
      label,
      value: d.value,
      time: d.time
    };
  });

  const totalDisplayWorth = wallets.length > 0 ? computedWorth : 0;

  return (
    <div className="max-w-[1440px] mx-auto p-gutter grid grid-cols-12 gap-lg animate-[scan_0.4s_ease-out]">
      
      {/* LEFT CANVAS COLUMN: Portfolio Growth, Charts, Actions */}
      <div className="col-span-12 lg:col-span-8 space-y-lg">
        
        {/* Net Worth Glass Panel Card */}
        <section className="glass-panel pulse-3d rounded-xl py-lg px-xl relative overflow-hidden flex flex-col items-center justify-center text-center">
          <div className="absolute inset-0 bg-gradient-to-br from-primary-container/5 to-transparent pointer-events-none"></div>
          
          <div className="font-label-mono text-label-mono text-primary-container uppercase tracking-widest text-[10px] mb-xs">
            TOTAL NET WORTH PROTOCOL
          </div>
          
          <div className="font-display-lg text-4xl md:text-5xl font-bold text-primary tracking-tighter drop-shadow-[0_0_12px_rgba(0,245,255,0.4)] font-label-mono">
            ${totalDisplayWorth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          
          <div className="flex items-center gap-xs mt-xs font-label-mono text-[11px] text-secondary-fixed-dim bg-secondary-fixed-dim/10 px-md py-xs rounded-full border border-secondary-fixed-dim/20">
            <span className="material-symbols-outlined text-sm">trending_up</span>
            <span>+12.4% TODAY (24H)</span>
          </div>

          {/* Dynamic Asset Breakdown Section */}
          <div className="mt-md w-full max-w-xs text-left border-t border-outline-variant/15 pt-md space-y-sm">
            <span className="font-label-mono text-[10px] text-primary-container uppercase tracking-widest block font-bold">Assets</span>
            <div className="font-label-mono text-xs text-on-surface-variant space-y-xs">
              <div className="flex justify-between">
                <span>• ETH :</span>
                <span className="text-on-surface font-bold">
                  {wallets.filter(w => w.network.toLowerCase().includes('eth') || w.network.toLowerCase().includes('sepolia')).reduce((acc, w) => acc + (w.balance || 0), 0).toFixed(4)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>• SOL :</span>
                <span className="text-on-surface font-bold">
                  {wallets.filter(w => w.network.toLowerCase().includes('sol')).reduce((acc, w) => acc + (w.balance || 0), 0).toFixed(4)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>• MATIC :</span>
                <span className="text-on-surface font-bold">
                  {wallets.filter(w => w.network.toLowerCase().includes('poly') || w.network.toLowerCase().includes('matic')).reduce((acc, w) => acc + (w.balance || 0), 0).toFixed(4)}
                </span>
              </div>
            </div>
            <div className="text-[10px] font-label-mono text-outline text-center mt-xs">
              {wallets.length} Wallet{wallets.length !== 1 ? 's' : ''} Connected
            </div>
          </div>

          {/* Quick interactive action overlays */}
          <div className="flex gap-md mt-md z-10">
            <button 
              onClick={onOpenSendModal}
              className="bg-primary-container text-surface-dim font-label-mono text-[11px] font-bold py-md px-lg rounded hover:shadow-[0_0_15px_rgba(0,245,255,0.4)] active:scale-95 transition-all flex items-center gap-xs uppercase"
            >
              <span className="material-symbols-outlined text-base">send</span>
              Send crypto
            </button>
            <button 
              onClick={onOpenReceiveModal}
              className="border border-primary-container/30 hover:bg-primary-container/10 text-primary-container font-label-mono text-[11px] font-bold py-md px-lg rounded active:scale-95 transition-all flex items-center gap-xs uppercase"
            >
              <span className="material-symbols-outlined text-base">qr_code</span>
              Receive node
            </button>
          </div>
        </section>

        {/* Areas Performance Matrix Chart Section */}
        <section className="glass-panel rounded-xl p-lg space-y-md">
          <div className="flex justify-between items-center">
            <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">Performance Matrix</h3>
            <div className="flex gap-sm">
              {['1D', '1W', '1M'].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveChartTab(tab)}
                  className={`px-sm py-[2px] rounded font-label-mono text-[10px] transition-all uppercase ${
                    activeChartTab === tab 
                      ? 'bg-primary-container text-surface-dim font-bold'
                      : 'bg-surface-container-high text-on-surface-variant hover:bg-primary-container/20'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="h-64 w-full bg-surface-container-lowest/30 rounded relative overflow-hidden border border-outline-variant/10 p-xs">
            {/* Recharts Area Canvas */}
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 15, right: 15, left: 35, bottom: 25 }}>
                <defs>
                  <linearGradient id="neonGlowGrad" x1="0" y1="0" x2="0" y2="1">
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
                  label={{ 
                    value: activeChartTab === '1D' 
                      ? 'Time Intervals (2s)' 
                      : activeChartTab === '1W' 
                        ? 'Weekly Horizon (12h steps)' 
                        : 'Monthly Horizon (2d steps)', 
                    position: 'insideBottom', 
                    offset: -12, 
                    fill: '#849495', 
                    style: { fontFamily: 'JetBrains Mono', fontSize: 10 } 
                  }}
                />
                <YAxis 
                  stroke="#849495" 
                  tickLine={false} 
                  axisLine={false}
                  tick={{ fill: '#849495', fontSize: 9, fontFamily: 'JetBrains Mono' }}
                  tickFormatter={(val) => `$${val.toLocaleString()}`}
                  domain={['auto', 'auto']}
                  label={{ 
                    value: 'Net Worth (USD)', 
                    angle: -90, 
                    position: 'insideLeft', 
                    offset: -20,
                    fill: '#849495', 
                    style: { textAnchor: 'middle', fontFamily: 'JetBrains Mono', fontSize: 10 } 
                  }}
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
                  formatter={(value, name, props) => [`$${value.toLocaleString()}`, `Worth (at ${props.payload.time})`]}
                />
                <Area 
                  type="monotone" 
                  dataKey="value" 
                  stroke="#00f5ff" 
                  strokeWidth={2.5} 
                  fillOpacity={1} 
                  fill="url(#neonGlowGrad)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Recent Ledger Activity Logs */}
        <section className="glass-panel rounded-xl p-lg">
          <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider mb-lg">Recent Vault Transactions</h3>
          <div className="space-y-sm font-label-mono text-xs">
            {transactions.length === 0 ? (
              <p className="text-center text-on-surface-variant/40 py-md">No on-chain transfers finalized yet.</p>
            ) : (
              transactions.map((tx) => {
                const isIncoming = wallets.some(w => w.address.toLowerCase() === tx.receiver.toLowerCase());
                
                return (
                  <div 
                    key={tx._id}
                    className="flex items-center justify-between p-md bg-surface-container-highest/10 hover:bg-surface-variant/20 rounded-lg transition-all border-b border-outline-variant/5"
                  >
                    <div className="flex items-center gap-md">
                      <div className={`h-10 w-10 rounded flex items-center justify-center ${
                        isIncoming ? 'bg-secondary-container/10 text-secondary-fixed' : 'bg-error-container/10 text-error'
                      }`}>
                        <span className="material-symbols-outlined text-lg">
                          {isIncoming ? 'call_received' : 'call_made'}
                        </span>
                      </div>
                      <div>
                        <div className="font-bold uppercase tracking-wider">
                          {isIncoming ? 'Incoming Deposit' : 'Outgoing Transfer'}
                        </div>
                        <div className="text-on-surface-variant text-[10px] mt-1 opacity-60">
                          {isIncoming ? `FROM: ${tx.sender.substring(0, 10)}...` : `TO: ${tx.receiver.substring(0, 10)}...`}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`font-bold ${isIncoming ? 'text-secondary-fixed' : 'text-error'}`}>
                        {isIncoming ? '+' : '-'}{tx.amount} ETH
                      </div>
                      <span className="px-sm py-[2px] bg-surface-variant/30 text-[9px] rounded uppercase mt-1 inline-block opacity-75">
                        {tx.status}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

      </div>

      {/* RIGHT CANVAS COLUMN: Live Assets, Network, Stakings */}
      <div className="col-span-12 lg:col-span-4 space-y-lg">
        
        {/* Compact AI Portfolio Advisor Card */}
        {aiData && (
          <section className="glass-panel rounded-xl p-lg space-y-md border border-primary-container/20 shadow-[0_0_15px_rgba(0,245,255,0.1)]">
            <div className="flex items-center justify-between border-b border-outline-variant/15 pb-xs">
              <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider flex items-center gap-xs">
                <span className="material-symbols-outlined text-base">psychology</span>
                AI Portfolio Health
              </h3>
              <span className="font-label-mono text-[9px] text-secondary-fixed bg-secondary-fixed/5 px-sm py-[2px] rounded border border-secondary-fixed/30 uppercase tracking-widest font-bold">AEGIS</span>
            </div>
            
            <div className="grid grid-cols-3 gap-xs text-center font-label-mono text-xs">
              <div className="bg-surface-container-low/40 p-xs rounded border border-outline-variant/10">
                <span className="text-[8px] text-on-surface-variant uppercase">Health</span>
                <p className="font-bold text-secondary-fixed mt-xs">{aiData.healthScore}/100</p>
              </div>
              <div className="bg-surface-container-low/40 p-xs rounded border border-outline-variant/10">
                <span className="text-[8px] text-on-surface-variant uppercase">Risk</span>
                <p className="font-bold text-error mt-xs">{aiData.riskScore}/100</p>
              </div>
              <div className="bg-surface-container-low/40 p-xs rounded border border-outline-variant/10">
                <span className="text-[8px] text-on-surface-variant uppercase">Diversify</span>
                <p className="font-bold text-primary-container mt-xs">{aiData.diversificationScore}/100</p>
              </div>
            </div>

            {aiData.suggestions && aiData.suggestions.length > 0 && (
              <div className="space-y-xs pt-xs border-t border-outline-variant/10">
                <span className="font-label-mono text-[9px] text-on-surface-variant uppercase">AI Recommendation</span>
                <p className="font-label-mono text-[10px] text-on-surface leading-relaxed italic bg-surface-container-lowest/80 p-xs rounded border border-outline-variant/15">
                  "{aiData.suggestions[0]}"
                </p>
              </div>
            )}
          </section>
        )}

        {/* Live Assets widget */}
        <section className="glass-panel rounded-xl p-lg sticky top-24">
          <div className="flex items-center justify-between mb-lg">
            <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">Live Assets Ticker</h3>
            <span className="flex items-center gap-xs font-label-mono text-[9px] text-secondary-fixed-dim bg-secondary-fixed-dim/10 px-md py-xs rounded-full border border-secondary-fixed-dim/20 uppercase tracking-widest font-bold">
              <span className="h-1.5 w-1.5 rounded-full bg-secondary-fixed animate-ping"></span>
              Live Feed
            </span>
          </div>

          <LiveAssetsList prices={prices} loading={pricesLoading} />
          
          {/* Network Health indexes */}
          <div className="mt-xl pt-lg border-t border-outline-variant/20">
            <div className="grid grid-cols-2 gap-md font-label-mono">
              <div className="bg-surface-container/50 p-md rounded border border-outline-variant/10 text-center">
                <div className="text-on-surface-variant text-[9px] uppercase tracking-wider mb-xs">Gas (ETH)</div>
                <div className="text-primary-fixed-dim font-bold text-sm">14 Gwei</div>
              </div>
              <div className="bg-surface-container/50 p-md rounded border border-outline-variant/10 text-center">
                <div className="text-on-surface-variant text-[9px] uppercase tracking-wider mb-xs">TPS (SOL)</div>
                <div className="text-primary-fixed-dim font-bold text-sm">2,480</div>
              </div>
            </div>
          </div>
        </section>

      </div>

    </div>
  );
}
