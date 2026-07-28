import React, { useState } from 'react';
import API from '../services/api';

export default function WalletRiskScanner() {
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  const handleScan = async (e) => {
    e.preventDefault();
    if (!address) return;

    setLoading(true);
    setError('');
    setReport(null);

    try {
      const res = await API.post('/ai/risk-scanner', { address });
      if (res.data.success) {
        setReport(res.data.data);
        window.dispatchEvent(new CustomEvent('app_notification', {
          detail: {
            message: `🛡️ SECURITY AUDIT COMPLETE: Address ${address.substring(0, 10)}... resolved with ${res.data.data.scamProbability} Risk level.`,
            type: res.data.data.scamProbability === 'Low' ? 'success' : 'danger'
          }
        }));
      }
    } catch (err) {
      setError(err.message || 'Verification failed. Target node unreachable.');
      window.dispatchEvent(new CustomEvent('app_notification', {
        detail: {
          message: `🚨 SECURITY AUDIT FAILED: Address verification parameters failed.`,
          type: 'danger'
        }
      }));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full p-gutter space-y-lg animate-[scan_0.4s_ease-out] font-label-mono text-xs text-on-surface">
      {/* Header */}
      <div>
        <h1 className="font-display-lg text-2xl font-bold text-primary-container tracking-wider drop-shadow-[0_0_8px_rgba(0,245,255,0.3)]">
          WALLET_RISK_SCANNER
        </h1>
        <p className="font-label-mono text-[10px] text-on-surface-variant/70 uppercase tracking-widest mt-1">
          Cybersecurity & Malicious Node Interaction Auditing
        </p>
      </div>

      {/* Input panel */}
      <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 space-y-md">
        <h3 className="font-headline-lg text-sm text-on-surface uppercase tracking-wider">Audit Target Node</h3>
        <form onSubmit={handleScan} className="flex gap-md">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">search</span>
            <input
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="ENTER_WALLET_ADDRESS_OR_SMART_CONTRACT (0x...)"
              className="w-full bg-surface-dim border border-outline-variant/30 rounded-lg py-md pl-[48px] pr-md text-on-surface font-label-mono text-xs focus:ring-1 focus:ring-primary-container focus:outline-none transition-all placeholder-on-surface-variant/80"
              type="text"
            />
          </div>
          <button
            disabled={loading}
            type="submit"
            className="bg-primary-container text-surface-dim font-label-mono font-bold px-lg rounded-lg hover:shadow-[0_0_15px_rgba(0,245,255,0.4)] active:scale-95 transition-all duration-300 uppercase tracking-wider text-xs border border-primary-container"
          >
            {loading ? 'AUDITING...' : 'RUN AUDIT'}
          </button>
        </form>
      </div>

      {/* Output results */}
      {error && (
        <div className="p-md text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg">
          {error}
        </div>
      )}

      {loading && (
        <div className="glass-card glass-panel rounded-xl p-xl border border-white/5 flex flex-col items-center justify-center text-center space-y-md">
          <div className="w-12 h-12 border-t-2 border-primary-container rounded-full animate-spin"></div>
          <p className="font-label-mono text-xs text-primary-container uppercase animate-pulse">Running Blockchain Security Audit Protocol...</p>
        </div>
      )}

      {report && !loading && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-lg">
          
          {/* Main indicators: Risk & Security Scores */}
          <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 space-y-md flex flex-col justify-between">
            <h4 className="font-headline-lg text-xs text-primary-container uppercase tracking-wider">Audit Overview</h4>
            
            <div className="grid grid-cols-2 gap-sm py-sm text-center">
              <div className="bg-surface-container-low/40 p-sm rounded border border-outline-variant/10">
                <span className="font-label-mono text-[9px] text-on-surface-variant uppercase">Risk Score</span>
                <p className={`font-display-lg text-2xl font-bold mt-xs ${Number(report.riskScore) > 50 ? 'text-error drop-shadow-[0_0_8px_rgba(255,51,102,0.4)]' : 'text-secondary-fixed'}`}>
                  {report.riskScore}/100
                </p>
              </div>

              <div className="bg-surface-container-low/40 p-sm rounded border border-outline-variant/10">
                <span className="font-label-mono text-[9px] text-on-surface-variant uppercase">Security Rating</span>
                <p className={`font-display-lg text-2xl font-bold mt-xs ${Number(report.securityScore) < 50 ? 'text-error' : 'text-secondary-fixed drop-shadow-[0_0_8px_rgba(0,230,57,0.4)]'}`}>
                  {report.securityScore}/100
                </p>
              </div>
            </div>

            <div className="space-y-sm font-label-mono text-xs border-t border-outline-variant/15 pt-sm">
              <div className="flex justify-between">
                <span>Threat Level:</span>
                <span className={`font-bold ${report.scamProbability === 'Low' ? 'text-secondary-fixed' : 'text-error'}`}>{report.scamProbability}</span>
              </div>
              <div className="flex justify-between">
                <span>Node Age:</span>
                <span className="text-on-surface font-bold">{report.walletAge}</span>
              </div>
            </div>
          </div>

          {/* Detailed Security Flags */}
          <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 space-y-md md:col-span-2">
            <h4 className="font-headline-lg text-xs text-primary-container uppercase tracking-wider">On-Chain Indicators</h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-sm pt-xs">
              <div className="bg-surface-container-low/40 p-sm rounded border border-outline-variant/10 flex flex-col justify-between font-label-mono text-xs">
                <span className="text-[10px] text-on-surface-variant uppercase">Suspicious Contracts</span>
                <span className={`font-bold text-sm mt-xs ${report.suspiciousContracts === 'true' ? 'text-error' : 'text-secondary-fixed'}`}>
                  {report.suspiciousContracts === 'true' ? 'DETECTED' : 'CLEAN'}
                </span>
              </div>
              
              <div className="bg-surface-container-low/40 p-sm rounded border border-outline-variant/10 flex flex-col justify-between font-label-mono text-xs">
                <span className="text-[10px] text-on-surface-variant uppercase">Scam / Mixer Interaction</span>
                <span className={`font-bold text-sm mt-xs ${report.mixerDetection === 'true' ? 'text-error' : 'text-secondary-fixed'}`}>
                  {report.mixerDetection === 'true' ? 'FOUND' : 'ZERO'}
                </span>
              </div>

              <div className="bg-surface-container-low/40 p-sm rounded border border-outline-variant/10 flex flex-col justify-between font-label-mono text-xs">
                <span className="text-[10px] text-on-surface-variant uppercase">Exchange Activity</span>
                <span className="font-bold text-sm mt-xs text-primary-container">
                  {report.exchangeActivity}
                </span>
              </div>
            </div>
          </div>

          {/* AI Summary report */}
          <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 col-span-1 md:col-span-3 space-y-md">
            <h4 className="font-headline-lg text-xs text-primary-container uppercase tracking-wider">AI Forensic Summary</h4>
            <p className="font-body-md text-sm text-on-surface-variant/90 leading-relaxed">
              {report.summary}
            </p>
          </div>

          {/* Security Recommendations */}
          <div className="glass-card glass-panel rounded-xl p-lg border border-white/5 col-span-1 md:col-span-3 space-y-md">
            <h4 className="font-headline-lg text-xs text-primary-container uppercase tracking-wider">Security Recommendations</h4>
            <ul className="list-disc pl-md font-label-mono text-xs text-on-surface-variant space-y-sm">
              {report.recommendations?.map((rec, index) => (
                <li key={index} className="leading-relaxed">{rec}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
