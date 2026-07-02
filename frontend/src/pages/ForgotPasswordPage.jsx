import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import API from '../services/api';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [step, setStep] = useState(1); // 1: Request Code, 2: Enter Code & Password
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [showMfaInput, setShowMfaInput] = useState(false);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Resend cooldown timer state
  const [cooldown, setCooldown] = useState(0);
  // OTP Expiration timer state
  const [expireTime, setExpireTime] = useState(900); // 15 minutes

  // Cooldown scheduler
  useEffect(() => {
    let timer;
    if (cooldown > 0) {
      timer = setInterval(() => setCooldown((prev) => prev - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  // Expiration scheduler
  useEffect(() => {
    let timer;
    if (step === 2 && expireTime > 0) {
      timer = setInterval(() => setExpireTime((prev) => prev - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [step, expireTime]);

  const handleRequestCode = async (e) => {
    e.preventDefault();
    if (!email) return;

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const response = await API.post('/auth/forgot-password', { email });
      if (response.data.success) {
        setMessage(response.data.message || 'If that email is registered, a password reset code has been sent.');
        setStep(2);
        setCooldown(60);
        setExpireTime(900);
      }
    } catch (err) {
      setError(err.message || 'An error occurred while requesting password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (cooldown > 0) return;
    setLoading(true);
    setError('');
    setMessage('');

    try {
      const response = await API.post('/auth/forgot-password', { email });
      if (response.data.success) {
        setMessage('A new password reset code has been sent.');
        setCooldown(60);
        setExpireTime(900);
      }
    } catch (err) {
      setError(err.message || 'An error occurred while resending password reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!otp || !password || !confirmPassword) return;

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (showMfaInput && (!twoFactorCode || twoFactorCode.trim().length < 6)) {
      setError('Please enter your 6-digit Google Authenticator code.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await API.post('/auth/reset-password-otp', {
        email,
        otp,
        password,
        confirmPassword,
        twoFactorCode: showMfaInput ? twoFactorCode : undefined
      });

      if (response.data.success) {
        if (response.data.twoFactorRequired) {
          setShowMfaInput(true);
          setError('');
          setMessage('Google 2FA code is required to finalize password update.');
        } else {
          setMessage('Password updated successfully. Redirecting to login layer...');
          setError('');
          setTimeout(() => {
            navigate('/login');
          }, 3000);
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to update credentials. Verification code may be invalid or expired.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetState = () => {
    setStep(1);
    setOtp('');
    setPassword('');
    setConfirmPassword('');
    setTwoFactorCode('');
    setShowMfaInput(false);
    setError('');
    setMessage('');
  };

  const formatTime = (seconds) => {
    if (seconds <= 0) return 'Expired';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s.toString().padStart(2, '0')}s`;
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
            Password Recovery Protocol
          </p>
        </header>

        {/* Form panel */}
        <div className="glass-card glass-panel rounded-xl p-xl flex flex-col gap-lg border-t-[1px] border-l-[1px] border-white/5 relative">
          
          {error && (
            <div className="p-sm text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg">
              {error}
            </div>
          )}

          {message && (
            <div className="p-sm text-xs font-label-mono bg-success/10 border border-success/30 text-success rounded-lg">
              {message}
            </div>
          )}

          <div className="space-y-xs text-center mb-sm">
            <span className="material-symbols-outlined text-primary-container text-[48px] drop-shadow-[0_0_8px_rgba(0,245,255,0.3)]">vpn_key</span>
            <h2 className="font-headline-lg text-lg text-on-surface uppercase tracking-wider">RESET_MASTER_KEY</h2>
            <p className="font-label-mono text-code-sm text-on-surface-variant/80">Configure secure recovery options</p>
          </div>

          {step === 1 ? (
            <form onSubmit={handleRequestCode} className="flex flex-col gap-lg">
              <div className="space-y-sm">
                <label className="font-label-mono text-[10px] text-primary-fixed-dim uppercase tracking-wider opacity-70">
                  Email Address
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">alternate_email</span>
                  <input
                    required
                    className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg py-md pl-[48px] pr-md text-on-surface font-label-mono text-xs focus:ring-1 focus:ring-primary-container focus:border-primary-container focus:outline-none transition-all duration-300 placeholder-on-surface-variant/90"
                    placeholder="USER_EMAIL"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    type="email"
                  />
                </div>
              </div>

              <button
                disabled={loading}
                className="w-full bg-primary-container text-surface-dim font-label-mono font-bold py-md rounded-lg hover:shadow-[0_0_20px_rgba(0,245,255,0.4)] active:scale-95 transition-all duration-300 uppercase tracking-wider text-xs border border-primary-container"
                type="submit"
              >
                {loading ? 'Transmitting Protocol...' : 'Request Reset Code'}
              </button>

              <div className="text-center font-label-mono text-[10px] tracking-wider mt-md">
                <Link className="hover:text-primary-container text-on-surface-variant transition-colors duration-200 uppercase" to="/login">
                  Return to Access Layer
                </Link>
              </div>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="flex flex-col gap-md animate-[scan_0.3s_ease-out]">
              {/* Target Email (Read Only) */}
              <div className="p-xs bg-surface-container-low border border-outline-variant/10 rounded font-label-mono text-[10px] text-center text-outline truncate mb-xs">
                Email node: <span className="text-primary font-bold">{email}</span>
              </div>

              {/* Expiration Timer Indicator */}
              <div className="flex justify-between font-label-mono text-[9px] text-outline uppercase tracking-wider px-xs">
                <span>Code Expiry:</span>
                <span className={expireTime < 180 ? 'text-error font-bold' : 'text-primary'}>
                  {formatTime(expireTime)}
                </span>
              </div>

              {/* 6-digit verification code input */}
              <div className="space-y-sm">
                <label className="font-label-mono text-[10px] text-primary-fixed-dim uppercase tracking-wider opacity-70">
                  Verification Code (OTP)
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">password</span>
                  <input
                    required
                    maxLength="6"
                    className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg py-md pl-[48px] pr-md text-on-surface font-label-mono text-center tracking-[0.3em] font-bold text-xs focus:ring-1 focus:ring-primary-container focus:border-primary-container focus:outline-none transition-all duration-300 placeholder-on-surface-variant/90"
                    placeholder="000000"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    type="text"
                  />
                </div>
              </div>

              {/* New Password input */}
              <div className="space-y-sm">
                <label className="font-label-mono text-[10px] text-primary-fixed-dim uppercase tracking-wider opacity-70">
                  New Master Key Password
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

              {/* Confirm Password input */}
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

              {/* Google 2FA verification input (only if triggered by backend) */}
              {showMfaInput && (
                <div className="space-y-sm animate-[scan_0.3s_ease-out] border-t border-outline-variant/10 pt-sm mt-xs">
                  <label className="font-label-mono text-[10px] text-secondary-fixed uppercase tracking-wider opacity-90 font-bold">
                    Google 2FA Code (2FA Active)
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-md top-1/2 -translate-y-1/2 text-secondary-fixed text-[20px]">security</span>
                    <input
                      required
                      maxLength="6"
                      className="w-full bg-surface-container-lowest border border-secondary-fixed-dim/30 rounded-lg py-md pl-[48px] pr-md text-on-surface font-label-mono text-center tracking-[0.4em] font-bold text-xs focus:ring-1 focus:ring-secondary-fixed focus:border-secondary-fixed focus:outline-none transition-all duration-300 placeholder-on-surface-variant/90"
                      placeholder="000000"
                      value={twoFactorCode}
                      onChange={(e) => setTwoFactorCode(e.target.value)}
                      type="text"
                    />
                  </div>
                </div>
              )}

              <button
                disabled={loading}
                className="w-full bg-primary-container text-surface-dim font-label-mono font-bold py-md rounded-lg hover:shadow-[0_0_20px_rgba(0,245,255,0.4)] active:scale-95 transition-all duration-300 uppercase tracking-wider text-xs border border-primary-container mt-sm"
                type="submit"
              >
                {loading ? 'Updating Credentials...' : (showMfaInput ? 'Verify & Reset Password' : 'Reset Password')}
              </button>

              {/* Resend Cooldown triggers */}
              <div className="flex justify-between items-center font-label-mono text-[9px] uppercase mt-md border-t border-outline-variant/10 pt-sm">
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={cooldown > 0 || loading}
                  className={`text-[9px] uppercase font-bold tracking-wider ${
                    cooldown > 0 ? 'text-outline/40 cursor-not-allowed' : 'text-primary-container hover:underline'
                  }`}
                >
                  {cooldown > 0 ? `Resend Code in ${cooldown}s` : 'Resend Code'}
                </button>

                <button
                  type="button"
                  onClick={handleResetState}
                  className="text-on-surface-variant hover:text-primary-container hover:underline"
                >
                  Change Email
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
