import React, { useState, useEffect } from 'react';
import API from '../services/api';
import io from 'socket.io-client';

export default function WhaleAlerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Load initial alerts from backend cache
  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        const res = await API.get('/ai/whale-alerts');
        if (res.data.success) {
          setAlerts(res.data.data);
        }
      } catch (err) {
        console.error("Failed to load historical whale alerts", err);
      } finally {
        setLoading(false);
      }
    };
    fetchAlerts();
  }, []);

  // Connect Socket.io client to listen for real-time alerts
  useEffect(() => {
    // Socket server mounts on parent address
    const socket = io('http://localhost:5000');

    socket.on('connect', () => {
      console.log("Whale Alerts WebSockets connection established.");
    });

    socket.on('whale_alert', (newAlert) => {
      setAlerts((prev) => [newAlert, ...prev].slice(0, 40));
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <div className="w-full p-gutter space-y-lg animate-[scan_0.4s_ease-out] font-label-mono text-xs text-on-surface">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-outline-variant/20 pb-md">
        <div>
          <h1 className="font-display-lg text-2xl font-bold text-primary-container tracking-wider drop-shadow-[0_0_8px_rgba(0,245,255,0.3)] animate-pulse">
            WHALE_ALERTS_MONITOR
          </h1>
          <p className="font-label-mono text-[10px] text-on-surface-variant/70 uppercase tracking-widest mt-1">
            Real-Time Large Capital Flows & Market Impact Appraisals
          </p>
        </div>
        
        <div className="flex items-center gap-xs font-label-mono text-[10px] text-secondary-fixed bg-secondary-fixed/5 border border-secondary-fixed/30 rounded px-sm py-xs">
          <div className="w-2 h-2 bg-secondary-fixed rounded-full animate-ping"></div>
          <span>LIVE_FEED_ACTIVE</span>
        </div>
      </div>

      {/* Whale Alerts Feed */}
      <div className="space-y-md">
        {loading ? (
          <div className="text-center py-xl font-label-mono text-xs text-primary-container animate-pulse">
            CONNECTING TO DEEP-LEDGER WHALE PROBES...
          </div>
        ) : (
          <div className="flex flex-col gap-md">
            {alerts.map((alert) => (
              <div 
                key={alert.id} 
                className="glass-card glass-panel rounded-xl p-lg border border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-md relative overflow-hidden transition-all duration-300 hover:border-primary-container/30 hover:-translate-y-0.5"
              >
                {/* Visual side indicator for alerts */}
                <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${
                  alert.type.includes('Inflow') ? 'bg-error' : alert.type.includes('Outflow') ? 'bg-primary-container' : 'bg-secondary-fixed'
                }`}></div>

                {/* Left side parameters */}
                <div className="space-y-sm pl-md">
                  <div className="flex items-center gap-sm">
                    <span className={`px-sm py-0.5 rounded font-label-mono text-[9px] uppercase font-bold border ${
                      alert.type.includes('Inflow') 
                        ? 'bg-error/15 text-error border-error/30' 
                        : alert.type.includes('Outflow') 
                          ? 'bg-primary-container/15 text-primary-container border-primary-container/30'
                          : 'bg-secondary-fixed/15 text-secondary-fixed border-secondary-fixed/30'
                    }`}>
                      {alert.type}
                    </span>
                    <span className="font-label-mono text-[10px] text-on-surface-variant/80">
                      {new Date(alert.timestamp).toLocaleTimeString()}
                    </span>
                  </div>

                  <p className="font-label-mono text-sm text-on-surface">
                    Whale moved <strong className="text-primary-container">{alert.amount.toLocaleString()} {alert.coin}</strong> (~${alert.valueUSD.toLocaleString(undefined, { maximumFractionDigits: 0 })})
                  </p>

                  <div className="font-label-mono text-[10px] text-on-surface-variant/70 space-y-0.5">
                    <div className="flex gap-xs">
                      <span>Source:</span>
                      <span className="text-on-surface">{alert.from}</span>
                    </div>
                    <div className="flex gap-xs">
                      <span>Destination:</span>
                      <span className="text-on-surface">{alert.to}</span>
                    </div>
                    <div className="flex gap-xs">
                      <span>TX Hash:</span>
                      <span className="text-on-surface-variant/50 hover:text-primary-container cursor-pointer select-all truncate max-w-[250px]">{alert.txHash}</span>
                    </div>
                  </div>
                </div>

                {/* Right side AI explanation */}
                <div className="md:max-w-md bg-surface-container-low/40 p-sm rounded border border-outline-variant/10 space-y-xs">
                  <span className="font-label-mono text-[9px] text-primary-container uppercase tracking-wider block">AI Market Impact Appraisal:</span>
                  <p className="font-body-sm text-xs text-on-surface-variant/90 leading-relaxed">
                    {alert.impactExplanation}
                  </p>
                </div>
              </div>
            ))}

            {alerts.length === 0 && (
              <div className="text-center py-xl text-on-surface-variant/50 font-label-mono text-xs uppercase animate-pulse">
                Awaiting signals from external blockchain networks...
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
