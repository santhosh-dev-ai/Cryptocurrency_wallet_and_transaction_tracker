import React, { useState, useEffect } from 'react';
import API from '../services/api';
import { 
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend
} from 'recharts';

export default function BlockchainIntelligence() {
  const [whaleAlerts, setWhaleAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Zoom & Pan states for interactive graph
  const [scale, setScale] = useState(1.0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hoveredNode, setHoveredNode] = useState(null);

  // Fetch recent whale alerts to display whale tracking
  useEffect(() => {
    const fetchWhaleAlerts = async () => {
      try {
        const res = await API.get('/ai/whale-alerts');
        if (res.data.success) {
          setWhaleAlerts(res.data.data);
        }
      } catch (err) {
        console.error("Failed to load whale transactions in dashboard", err);
      } finally {
        setLoading(false);
      }
    };
    fetchWhaleAlerts();
  }, []);

  // Relationship clusters nodes & links
  const nodes = [
    { id: '1', label: 'Primary Node (0x82f...F2e)', x: 150, y: 220, details: 'User watch wallet node', volume: '145.5 ETH', risk: 'Low (12/100)', color: '#00f5ff' },
    { id: '2', label: 'Binance Hot Wallet', x: 420, y: 100, details: 'Centralized Exchange hot address', volume: '42,500 ETH', risk: 'Low (5/100)', color: '#00e639' },
    { id: '3', label: 'Uniswap V3 Pool', x: 480, y: 300, details: 'Decentralized swapping liquid pool', volume: '8,400 ETH', risk: 'Medium (25/100)', color: '#ffcc00' },
    { id: '4', label: 'Tornado Cash (Mixer)', x: 780, y: 240, details: 'Non-custodial privacy protocol contract', volume: '142,000 ETH', risk: 'Critical (98/100)', color: '#ff3366' },
    { id: '5', label: '0x82f...a1e (Whale Node)', x: 740, y: 80, details: 'Whale address tracker', volume: '10,200 ETH', risk: 'Medium (42/100)', color: '#ffcc00' }
  ];

  const links = [
    { source: '1', target: '2', label: '45.2 ETH' },
    { source: '1', target: '3', label: '12.8 ETH' },
    { source: '1', target: '5', label: '102.5 ETH' },
    { source: '5', target: '4', label: '1,500 ETH' },
    { source: '3', target: '4', label: '420 ETH' }
  ];

  const relationships = [
    { source: 'Primary Node', target: 'Binance Hot Wallet', amount: '45.2 ETH', strength: 'Strong' },
    { source: 'Primary Node', target: 'Uniswap V3 Pool', amount: '12.8 ETH', strength: 'Medium' },
    { source: 'Primary Node', target: '0x82f...a1e (Whale)', amount: '102.5 ETH', strength: 'Strong' },
    { source: '0x82f...a1e (Whale)', target: 'Coinbase Deposit', amount: '500.0 ETH', strength: 'Critical' },
    { source: 'Uniswap V3 Pool', target: 'Tornado Cash (Mixer)', amount: '1500.0 ETH', strength: 'High Risk' }
  ];

  // Flow data for chart
  const flowData = [
    { name: 'P2P Nodes', Inflow: 250000, Outflow: 180000 },
    { name: 'Exchanges', Inflow: 1200000, Outflow: 1540000 },
    { name: 'DeFi Pools', Inflow: 850000, Outflow: 920000 },
    { name: 'Mixers', Inflow: 20000, Outflow: 650000 }
  ];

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

  const zoomIn = () => setScale(prev => Math.min(prev + 0.15, 2.5));
  const zoomOut = () => setScale(prev => Math.max(prev - 0.15, 0.5));
  const resetZoom = () => { setScale(1.0); setPan({ x: 0, y: 0 }); };

  const findNode = (id) => nodes.find(n => n.id === id);

  return (
    <div className="flex-1 overflow-y-auto p-gutter space-y-lg pt-24 pl-72 pr-8 text-on-surface">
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

          <svg className="w-full h-full select-none pointer-events-none">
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
                      <span className={`px-sm py-0.5 rounded text-[10px] uppercase font-bold ${
                        alert.type.includes('Inflow') ? 'bg-error/15 text-error border border-error/30' : 'bg-success/15 text-success border border-success/30'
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
