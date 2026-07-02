import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import API from '../services/api';

export default function ResetPasswordPage() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showMfaInput, setShowMfaInput] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password || !confirmPassword) return;

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (showMfaInput && (!twoFactorCode || twoFactorCode.trim().length < 6)) {
      setError('Please provide your 6-digit Google Authenticator code.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await API.post(`/auth/reset-password/${token}`, {
        password,
        confirmPassword,
        twoFactorCode: showMfaInput ? twoFactorCode : undefined
      });
      if (response.data.success) {
        if (response.data.twoFactorRequired) {
          setShowMfaInput(true);
        } else {
          setSuccess(true);
          setTimeout(() => {
            navigate('/login');
          }, 3000);
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to update credentials. Reset token may have expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-transparent flex items-center justify-center p-gutter overflow-hidden select-none">
      {/* Background shards */}
      <div className="shard w-32 h-64 top-10 left-[10%]" style={{ animationDuration: '25s', filter: 'blur(4px)' }}></div>
      <div className="shard w-48 h-32 bottom-20 right-[5%]" style={{ animationDuration: '35s', filter: 'blur(8px)' }}></div>

      <main className="relative z-10 w-full max-w-[440px]">
        {/* Branding header */}
        <header className="mb-xl text-center space-y-xs">
          <h1 className="font-display-lg text-display-lg font-bold text-primary-container tracking-tighter drop-shadow-[0_0_12px_rgba(0,245,255,0.4)]">
            NEON_WALLET
          </h1>
          <p className="font-label-mono text-label-mono text-on-surface-variant uppercase mt-xs tracking-widest text-[11px]">
            Master Key Reconstruction
          </p>
        </header>

        {/* Form panel */}
        <div className="glass-card glass-panel rounded-xl p-xl flex flex-col gap-lg border-t-[1px] border-l-[1px] border-white/5 relative">
          
          {error && (
            <div className="p-sm text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg">
              {error}
            </div>
          )}

          {success && (
            <div className="p-sm text-xs font-label-mono bg-success/10 border border-success/30 text-success rounded-lg">
              Master Access password updated successfully. Initializing redirect to authentication layer...
            </div>
          )}

          <div className="space-y-xs text-center mb-sm">
            <span className="material-symbols-outlined text-primary-container text-[48px] drop-shadow-[0_0_8px_rgba(0,245,255,0.3)]">published_with_changes</span>
            <h2 className="font-headline-lg text-lg text-on-surface uppercase tracking-wider">NEW_MASTER_KEY</h2>
            <p className="font-label-mono text-code-sm text-on-surface-variant/80">Configure secure credentials parameters</p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-lg">
            <div className="space-y-sm">
              <label className="font-label-mono text-[10px] text-primary-fixed-dim uppercase tracking-wider opacity-70">
                New Master Key
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">lock</span>
                <input
                  required
                  className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg py-md pl-[48px] pr-md text-on-surface font-label-mono text-xs focus:ring-1 focus:ring-primary-container focus:border-primary-container focus:outline-none transition-all duration-300 placeholder-on-surface-variant/90"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type="password"
                />
              </div>
            </div>

            <div className="space-y-sm">
              <label className="font-label-mono text-[10px] text-primary-fixed-dim uppercase tracking-wider opacity-70">
                Confirm Master Key
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">lock</span>
                <input
                  required
                  className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg py-md pl-[48px] pr-md text-on-surface font-label-mono text-xs focus:ring-1 focus:ring-primary-container focus:border-primary-container focus:outline-none transition-all duration-300 placeholder-on-surface-variant/90"
                  placeholder="••••••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  type="password"
                />
              </div>
            </div>

            {showMfaInput && (
              <div className="space-y-sm animate-[scan_0.3s_ease-out]">
                <label className="font-label-mono text-[10px] text-primary-fixed-dim uppercase tracking-wider opacity-70">
                  Google 2FA Verification Code
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">security</span>
                  <input
                    required
                    maxLength="6"
                    className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg py-md pl-[48px] pr-md text-on-surface font-label-mono text-center tracking-[0.4em] font-bold text-sm focus:ring-1 focus:ring-primary-container focus:border-primary-container focus:outline-none transition-all duration-300 placeholder-on-surface-variant/90"
                    placeholder="000000"
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value)}
                    type="text"
                  />
                </div>
              </div>
            )}

            <button
              disabled={loading || success}
              className="w-full bg-primary-container text-surface-dim font-label-mono font-bold py-md rounded-lg hover:shadow-[0_0_20px_rgba(0,245,255,0.4)] active:scale-95 transition-all duration-300 uppercase tracking-wider text-xs border border-primary-container"
              type="submit"
            >
              {loading ? 'Reconstructing Master Key...' : (showMfaInput ? 'Verify & Reset Password' : 'Finalize Reconstruction')}
            </button>

            <div className="text-center font-label-mono text-[10px] tracking-wider mt-md">
              <Link className="hover:text-primary-container text-on-surface-variant transition-colors duration-200 uppercase" to="/login">
                Return to Access Layer
              </Link>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
