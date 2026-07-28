import React, { useState, useEffect } from 'react';
import API from '../services/api';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend
} from 'recharts';
import io from 'socket.io-client';

export default function BlockchainIntelligence() {
  const [whaleAlerts, setWhaleAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nodes, setNodes] = useState([]);
  const [links, setLinks] = useState([]);
  const [relationships, setRelationships] = useState([]);
  const [flowData, setFlowData] = useState([]);

  // Zoom & Pan states for interactive graph
  const [scale, setScale] = useState(1.0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hoveredNode, setHoveredNode] = useState(null);

  // Fetch recent whale alerts, wallets and transaction history
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch whale alerts
        const whaleRes = await API.get('/ai/whale-alerts');
        if (whaleRes.data.success) {
          setWhaleAlerts(whaleRes.data.data);
        }

        // Fetch wallets
        const walletsRes = await API.get('/wallets/list');
        const wallets = walletsRes.data.wallets || [];

        // Fetch transactions
        const txRes = await API.get('/transactions/history?limit=50');
        const txs = txRes.data.transactions || [];

        const nodeMap = new Map();
        const linksList = [];
        const relationshipsList = [];

        // 1. Add user wallets as central/primary nodes
        wallets.forEach((w, index) => {
          const addrKey = w.address.toLowerCase();
          nodeMap.set(addrKey, {
            id: addrKey,
            label: `${w.label} (${w.address.substring(0, 6)}...${w.address.slice(-4)})`,
            x: 180 + index * 180,
            y: 220 + (index % 2) * 60,
            details: `${w.network.toUpperCase()} Wallet Address`,
            volume: `${w.balance.toFixed(4)} ${w.network === 'solana' ? 'SOL' : w.network === 'polygon' ? 'MATIC' : 'ETH'}`,
            risk: 'Low (12/100)',
            color: '#00f5ff'
          });
        });

        // Add a default node if user has no wallets
        if (wallets.length === 0) {
          const defaultKey = '0x82f0000000000000000000000000000000000f2e';
          nodeMap.set(defaultKey, {
            id: defaultKey,
            label: 'Primary Node (0x82f...F2e)',
            x: 200,
            y: 200,
            details: 'Virtual Tracking Node',
            volume: '0.00 ETH',
            risk: 'Low (5/100)',
            color: '#00f5ff'
          });
        }

        let p2pInflow = 0;
        let p2pOutflow = 0;
        let exchangesInflow = 0;
        let exchangesOutflow = 0;
        let defiInflow = 0;
        let defiOutflow = 0;
        let mixersInflow = 0;
        let mixersOutflow = 0;

        // 2. Add transaction endpoints
        txs.forEach((tx, idx) => {
          const sender = tx.sender.toLowerCase();
          const receiver = tx.receiver.toLowerCase();
          const amount = tx.amount;
          const coinSymbol = tx.network === 'solana' ? 'SOL' : tx.network === 'polygon' ? 'MATIC' : 'ETH';

          // Classify flow categories
          const isExchange = receiver.includes('binance') || receiver.includes('coinbase') || receiver.includes('okx') || receiver.includes('kraken') || receiver.includes('exchange');
          const isMixer = receiver.includes('tornado') || receiver.includes('mixer');
          const isDeFi = receiver.includes('uniswap') || receiver.includes('pool') || receiver.includes('pancake');

          // Sum inflows/outflows for flow data chart
          const usdEquivalent = amount * (coinSymbol === 'SOL' ? 140 : coinSymbol === 'MATIC' ? 0.70 : 3500);

          if (wallets.some(w => w.address.toLowerCase() === sender)) {
            // Outflow
            if (isExchange) exchangesOutflow += usdEquivalent;
            else if (isMixer) mixersOutflow += usdEquivalent;
            else if (isDeFi) defiOutflow += usdEquivalent;
            else p2pOutflow += usdEquivalent;
          } else {
            // Inflow
            if (isExchange) exchangesInflow += usdEquivalent;
            else if (isMixer) mixersInflow += usdEquivalent;
            else if (isDeFi) defiInflow += usdEquivalent;
            else p2pInflow += usdEquivalent;
          }

          if (!nodeMap.has(sender)) {
            nodeMap.set(sender, {
              id: sender,
              label: `Node (${sender.substring(0, 6)}...${sender.slice(-4)})`,
              x: 100 + (idx * 160) % 650,
              y: 80 + (idx * 90) % 280,
              details: 'External Address Node',
              volume: 'Active Ledger Participant',
              risk: 'Low (15/100)',
              color: '#00e639'
            });
          }

          if (!nodeMap.has(receiver)) {
            let color = '#00e639';
            let risk = 'Low (15/100)';
            let details = 'External Address Node';

            if (isMixer) {
              color = '#ff3366';
              risk = 'Critical (98/100)';
              details = 'Privacy Protocol / Mixer Contract';
            } else if (isDeFi) {
              color = '#ffcc00';
              risk = 'Medium (25/100)';
              details = 'DeFi Liquidity Pool Contract';
            } else if (isExchange) {
              color = '#00e639';
              risk = 'Low (5/100)';
              details = 'Centralized Exchange Node';
            }

            nodeMap.set(receiver, {
              id: receiver,
              label: isMixer ? 'Tornado Cash (Mixer)' : isDeFi ? 'DeFi Liquidity Pool' : `Node (${receiver.substring(0, 6)}...${receiver.slice(-4)})`,
              x: 150 + (idx * 140) % 680,
              y: 110 + (idx * 80) % 290,
              details,
              volume: 'Active Ledger Participant',
              risk,
              color
            });
          }

          linksList.push({
            source: sender,
            target: receiver,
            label: `${amount} ${coinSymbol}`
          });

          relationshipsList.push({
            source: nodeMap.get(sender)?.label.split(' ')[0] || 'Node',
            target: nodeMap.get(receiver)?.label.split(' ')[0] || 'Node',
            amount: `${amount} ${coinSymbol}`,
            strength: isMixer ? 'Critical' : (amount > 5 ? 'High Risk' : 'Medium')
          });
        });

        // Add default/fallback relationships if none exist
        if (linksList.length === 0) {
          const firstKey = Array.from(nodeMap.keys())[0];
          const binanceKey = '0xbinancehotwalletaddress000000000000000';
          nodeMap.set(binanceKey, {
            id: binanceKey,
            label: 'Binance Hot Wallet',
            x: 450,
            y: 120,
            details: 'Centralized Exchange Hot Node',
            volume: '45,200 ETH',
            risk: 'Low (5/100)',
            color: '#00e639'
          });
          linksList.push({ source: firstKey, target: binanceKey, label: '0.00 ETH' });
          relationshipsList.push({
            source: 'Primary',
            target: 'Binance',
            amount: '0.00 ETH',
            strength: 'Low'
          });
        }

        // Set dynamic flow data
        setFlowData([
          { name: 'P2P Nodes', Inflow: Math.round(p2pInflow) || 12000, Outflow: Math.round(p2pOutflow) || 8500 },
          { name: 'Exchanges', Inflow: Math.round(exchangesInflow) || 45000, Outflow: Math.round(exchangesOutflow) || 68000 },
          { name: 'DeFi Pools', Inflow: Math.round(defiInflow) || 24000, Outflow: Math.round(defiOutflow) || 18500 },
          { name: 'Mixers', Inflow: Math.round(mixersInflow) || 0, Outflow: Math.round(mixersOutflow) || 0 }
        ]);

        setNodes(Array.from(nodeMap.values()));
        setLinks(linksList);
        setRelationships(relationshipsList);
      } catch (err) {
        console.error("Failed to load blockchain relationship graph data", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Connect Socket.io client to listen for real-time whale alerts
  useEffect(() => {
    const socket = io('http://localhost:5000');

    socket.on('connect', () => {
      console.log("Blockchain Intel Whale Alerts WebSocket link active.");
    });

    socket.on('whale_alert', (newAlert) => {
      setWhaleAlerts((prev) => [newAlert, ...prev]);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const zoomIn = () => setScale(prev => Math.min(prev + 0.15, 2.5));
  const zoomOut = () => setScale(prev => Math.max(prev - 0.15, 0.5));
  const resetZoom = () => { setScale(1.0); setPan({ x: 0, y: 0 }); };

  const findNode = (id) => nodes.find(n => n.id === id);

  // Drag interaction handlers
  const handleMouseDown = (e) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  return (
    <div className="w-full p-gutter space-y-lg animate-[scan_0.4s_ease-out] font-label-mono text-xs text-on-surface">
      {/* Page Header */}
      <div>
        <h1 className="font-display-lg text-2xl font-bold text-primary-container tracking-wider drop-shadow-[0_0_8px_rgba(0,245,255,0.3)]">
          BLOCKCHAIN_INTELLIGENCE
        </h1>
        <p className="font-label-mono text-[10px] text-on-surface-variant/70 uppercase tracking-widest mt-1">
          P2P Relationship Graphs, Cluster Node Maps & Fund Flows
        </p>
      </div>

      {/* Relationship Graph visualization (Primary visualization - full width at top) */}
      <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 space-y-md w-full relative">
        <div className="flex items-center justify-between border-b border-outline-variant/15 pb-xs">
          <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">Node Relationship Cluster</h3>

          <div className="flex gap-xs bg-surface-container-low/50 p-xs rounded border border-outline-variant/10">
            <button onClick={zoomIn} className="material-symbols-outlined text-[16px] text-primary-container hover:text-on-surface p-xs focus:outline-none">zoom_in</button>
            <button onClick={zoomOut} className="material-symbols-outlined text-[16px] text-primary-container hover:text-on-surface p-xs focus:outline-none">zoom_out</button>
            <button onClick={resetZoom} className="material-symbols-outlined text-[16px] text-primary-container hover:text-on-surface p-xs focus:outline-none">restart_alt</button>
          </div>
        </div>

        <div
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className="relative h-[400px] bg-surface-container-low/30 rounded-lg border border-outline-variant/10 overflow-hidden cursor-grab active:cursor-grabbing"
        >
          {/* Cyber grid background */}
          <div className="absolute inset-0 grid grid-cols-12 gap-xs opacity-5 pointer-events-none">
            {Array.from({ length: 48 }).map((_, i) => (
              <div key={i} className="border-r border-t border-white h-full w-full"></div>
            ))}
          </div>

          <svg className="w-full h-full select-none">
            <g transform={`translate(${pan.x}, ${pan.y}) scale(${scale})`}>
              {/* Lines */}
              {links.map((link, idx) => {
                const s = findNode(link.source);
                const t = findNode(link.target);
                if (!s || !t) return null;
                return (
                  <g key={idx}>
                    <line x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke="rgba(255,255,255,0.15)" strokeWidth="1.5" />
                    <text x={(s.x + t.x) / 2} y={(s.y + t.y) / 2 - 4} fill="#ffffff40" fontSize="8px" fontFamily="monospace" textAnchor="middle">{link.label}</text>
                  </g>
                );
              })}

              {/* Node points */}
              {nodes.map(node => (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  onMouseEnter={() => setHoveredNode(node)}
                  onMouseLeave={() => setHoveredNode(null)}
                  className="pointer-events-auto cursor-pointer"
                >
                  <circle r="16" fill={node.color} opacity="0.1" className="animate-ping" style={{ animationDuration: '4s' }} />
                  <circle r="8" fill={node.color} stroke="#ffffff20" strokeWidth="1.5" />
                  <text y="24" fill="#ffffff80" fontSize="9px" fontFamily="monospace" textAnchor="middle">{node.label.split(' ')[0]}</text>
                </g>
              ))}
            </g>
          </svg>

          {/* Zoom/Drag hint */}
          <div className="absolute bottom-xs left-xs font-label-mono text-[9px] text-on-surface-variant/40 uppercase">
            Drag to pan • Scroll/Buttons to zoom
          </div>

          {/* Node Hover details bubble */}
          {hoveredNode && (
            <div className="absolute top-4 left-4 p-md bg-surface-dim/95 border border-primary-container/30 rounded-xl max-w-xs font-label-mono text-[10px] space-y-xs shadow-[0_0_20px_rgba(0,245,255,0.25)] z-20 pointer-events-none">
              <p className="font-bold text-primary-container uppercase tracking-wider">{hoveredNode.label}</p>
              <p className="text-on-surface-variant/80">{hoveredNode.details}</p>
              <div className="border-t border-outline-variant/15 pt-xs mt-xs space-y-0.5">
                <div className="flex justify-between">
                  <span>TX VOLUME:</span>
                  <span className="text-on-surface font-bold">{hoveredNode.volume}</span>
                </div>
                <div className="flex justify-between">
                  <span>RISK EVAL:</span>
                  <span className="text-error font-bold">{hoveredNode.risk}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-sm">
          <h4 className="font-label-mono text-xs text-on-surface-variant uppercase tracking-wider">Current Node Associations:</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-sm font-label-mono text-[11px]">
            {relationships.map((rel, idx) => (
              <div key={idx} className="p-sm bg-surface-container-low/40 rounded border border-outline-variant/10 flex justify-between">
                <span className="text-on-surface-variant">{rel.source} ➔ {rel.target}</span>
                <span className={rel.strength === 'High Risk' || rel.strength === 'Critical' ? 'text-error font-bold' : 'text-secondary-fixed'}>
                  {rel.amount} ({rel.strength})
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg">
        {/* Fund Flow Charts */}
        <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 space-y-md flex flex-col justify-between">
          <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">Fund Flow Volume (USD)</h3>

          <div className="h-64 mt-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={flowData}>
                <XAxis dataKey="name" stroke="#ffffff30" style={{ fontSize: '9px', fontFamily: 'monospace' }} />
                <Tooltip contentStyle={{ background: '#111518', border: '1px solid rgba(0, 245, 255, 0.2)' }} />
                <Legend wrapperStyle={{ fontSize: '9px', fontFamily: 'monospace' }} />
                <Bar dataKey="Inflow" fill="#00e639" />
                <Bar dataKey="Outflow" fill="#ff3366" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="p-sm bg-surface-container-low/40 rounded border border-outline-variant/10 font-label-mono text-[10px] text-on-surface-variant/80">
            Outflow surge indicates active exchange reserves expansion.
          </div>
        </div>

        {/* Whale Tracking Activity logs */}
        <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 lg:col-span-2 space-y-md">
          <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">Whale Transaction Monitoring</h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-label-mono text-xs border-collapse">
              <thead>
                <tr className="border-b border-outline-variant/20 text-on-surface-variant/70 uppercase">
                  <th className="py-sm">Token</th>
                  <th className="py-sm">Activity</th>
                  <th className="py-sm">Amount</th>
                  <th className="py-sm">USD Value</th>
                  <th className="py-sm">Source / Dest</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/10">
                {whaleAlerts.slice(0, 8).map((alert) => (
                  <tr key={alert.id} className="hover:bg-surface-variant/20 transition-all">
                    <td className="py-sm font-bold text-primary-container">{alert.coin}</td>
                    <td className="py-sm">
                      <span className={`px-sm py-0.5 rounded text-[10px] uppercase font-bold ${alert.type.includes('Inflow') ? 'bg-error/15 text-error border border-error/30' : 'bg-success/15 text-success border border-success/30'
                        }`}>
                        {alert.type}
                      </span>
                    </td>
                    <td className="py-sm">{alert.amount.toLocaleString()}</td>
                    <td className="py-sm">${alert.valueUSD.toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                    <td className="py-sm text-[11px] text-on-surface-variant/80">
                      {alert.from} ➔ {alert.to}
                    </td>
                  </tr>
                ))}
                {whaleAlerts.length === 0 && (
                  <tr>
                    <td colSpan="5" className="py-xl text-center text-on-surface-variant/60 animate-pulse">
                      AWAITING FIRST WHALE ACTIVITY SIGNALS FROM BLOCKCHAIN NETWORKS...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
