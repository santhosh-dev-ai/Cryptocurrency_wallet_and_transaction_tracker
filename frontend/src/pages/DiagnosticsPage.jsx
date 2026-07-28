import React, { useEffect, useState } from 'react';
import API from '../services/api';

export default function DiagnosticsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDiagnostics = async () => {
      try {
        const res = await API.get('/auth/diagnostics');
        setData(res.data.diagnostics);
      } catch (err) {
        setError(err.response?.data?.message || err.message || 'Access Forbidden');
      } finally {
        setLoading(false);
      }
    };
    fetchDiagnostics();
  }, []);

  // Cyberpunk design matching the app style
  return (
    <div className="min-h-screen bg-surface-dim flex flex-col items-center justify-center p-gutter select-none font-label-mono text-xs">
      <div className="glass-panel w-full max-w-xl rounded-xl p-xl shadow-[0_0_50px_rgba(0,245,255,0.15)] flex flex-col gap-lg relative overflow-hidden">
        
        {/* Glow header overlay */}
        <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-primary-container to-transparent"></div>

        <div className="flex justify-between items-center border-b border-outline-variant/15 pb-md w-full">
          <h2 className="font-headline-lg text-lg text-primary-container uppercase tracking-widest flex items-center gap-xs">
            <span className="material-symbols-outlined text-primary-container">terminal</span>
            <span>DEVELOPER_DIAGNOSTICS_NODE</span>
          </h2>
          <span className="text-[10px] text-outline font-bold uppercase tracking-wider">DEV_MODE_ONLY</span>
        </div>

        {loading ? (
          <div className="py-xl text-center text-primary-container uppercase animate-pulse">
            Retrieving cryptographic telemetry data...
          </div>
        ) : error ? (
          <div className="py-xl text-center flex flex-col items-center gap-md">
            <span className="material-symbols-outlined text-error text-5xl">gpp_bad</span>
            <div className="font-bold text-error uppercase tracking-widest">CRITICAL ACCESS DENIED</div>
            <p className="text-on-surface-variant text-[11px] uppercase leading-relaxed max-w-[80%]">
              {error === 'Diagnostics page is disabled in production mode.'
                ? 'This diagnostics console is disabled in production environments for safety.'
                : 'You must authenticate with a valid session to access this diagnostics terminal.'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-md">
            <div className="grid grid-cols-2 gap-sm border border-outline-variant/20 p-md rounded-lg bg-surface-container-lowest/80 relative">
              <div className="absolute inset-0 bg-primary-container/[0.02] pointer-events-none"></div>
              
              <div className="text-on-surface-variant/80 uppercase">AUTH_STATUS:</div>
              <div className="text-secondary-fixed-dim font-bold uppercase">{data.authenticationStatus}</div>

              <div className="text-on-surface-variant/80 uppercase">SESSION_STATUS:</div>
              <div className="text-secondary-fixed-dim font-bold uppercase">{data.sessionStatus}</div>

              <div className="text-on-surface-variant/80 uppercase">JWT_SIGNATURE:</div>
              <div className="text-primary-fixed-dim font-bold uppercase">{data.jwtValidity}</div>

              <div className="text-on-surface-variant/80 uppercase">USER_ID:</div>
              <div className="text-primary-fixed-dim break-all select-text">{data.mongoUserId}</div>

              <div className="text-on-surface-variant/80 uppercase">ACTIVE_WALLET_ID:</div>
              <div className="text-primary-fixed-dim break-all select-text">{data.linkedWalletId}</div>

              <div className="text-on-surface-variant/80 uppercase">WALLET_ADDRESS:</div>
              <div className="text-primary-fixed-dim break-all select-text">{data.walletAddress}</div>

              <div className="text-on-surface-variant/80 uppercase">2FA_MFA_ACTIVE:</div>
              <div className={`font-bold uppercase ${data.twoFactorEnabled ? 'text-secondary-fixed-dim' : 'text-error'}`}>
                {data.twoFactorEnabled ? 'ENABLED' : 'DISABLED'}
              </div>

              <div className="text-on-surface-variant/80 uppercase">LAST_LOGIN:</div>
              <div className="text-on-surface select-text">{data.lastLogin !== 'N/A' ? new Date(data.lastLogin).toLocaleString() : 'N/A'}</div>

              <div className="text-on-surface-variant/80 uppercase">SESSION_EXPIRATION:</div>
              <div className="text-on-surface select-text">
                {data.sessionExpiration !== 'N/A' ? new Date(data.sessionExpiration).toLocaleString() : 'N/A'}
              </div>
            </div>

            <div className="flex justify-center mt-md">
              <a
                href="/"
                className="font-label-mono text-[10px] text-on-surface-variant hover:text-primary-container transition-colors uppercase tracking-wider flex items-center gap-xs border border-outline-variant/30 py-xs px-sm rounded hover:border-primary-container"
              >
                <span className="material-symbols-outlined text-sm">arrow_back</span>
                <span>Return to Dashboard</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
