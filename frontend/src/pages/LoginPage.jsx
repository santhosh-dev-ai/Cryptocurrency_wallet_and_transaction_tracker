import React, { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import { loginUser, verifyMFACode, clearError } from '../store/authSlice';

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, token, mfaRequired, tempToken, loading, error } = useSelector((state) => state.auth);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [step, setStep] = useState(1); // 1: Credentials, 2: 2FA, 3: Biometrics
  const [setupRequired, setSetupRequired] = useState(false);
  const [qrCode, setQrCode] = useState('');
  const [mfaSecret, setMfaSecret] = useState('');

  // 2FA inputs
  const [mfaCode, setMfaCode] = useState(['', '', '', '', '', '']);
  const inputRefs = [useRef(), useRef(), useRef(), useRef(), useRef(), useRef()];

  // Biometrics progress state
  const [scanProgress, setScanProgress] = useState(0);

  useEffect(() => {
    dispatch(clearError());
  }, [step, dispatch]);

  useEffect(() => {
    if (token && !mfaRequired && step !== 3) {
      // If logged in immediately without 2FA
      navigate('/');
    }
  }, [token, mfaRequired, navigate, step]);

  useEffect(() => {
    if (mfaRequired && tempToken && step !== 2) {
      setStep(2);
    }
  }, [mfaRequired, tempToken, step]);

  // Handle credentials check
  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) return;

    try {
      const res = await dispatch(loginUser({ email, password, rememberMe })).unwrap();
      if (res.mfaRequired) {
        if (res.setupRequired) {
          setSetupRequired(true);
          setQrCode(res.qrCode);
          setMfaSecret(res.secret);
        } else {
          setSetupRequired(false);
        }
        setStep(2);
      } else {
        // Transition straight to biometrics for premium feel
        setStep(3);
        window.dispatchEvent(new CustomEvent('app_notification', {
          detail: {
            message: `🔐 SECURITY ALERT: Successful credentials login authenticated.`,
            type: 'success'
          }
        }));
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Handle 2FA input box shifts
  const handleMFAChange = (index, val) => {
    if (isNaN(val)) return;
    const newCode = [...mfaCode];
    newCode[index] = val;
    setMfaCode(newCode);

    if (val !== '' && index < 5) {
      inputRefs[index + 1].current.focus();
    }
  };

  const handleMFAKeyDown = (index, e) => {
    if (e.key === 'Backspace' && mfaCode[index] === '' && index > 0) {
      inputRefs[index - 1].current.focus();
    }
  };

  const handle2FASubmit = async () => {
    const completeCode = mfaCode.join('');
    if (completeCode.length < 6) return;

    try {
      await dispatch(verifyMFACode({ code: completeCode, tempToken })).unwrap();
      setStep(3);
      window.dispatchEvent(new CustomEvent('app_notification', {
        detail: {
          message: `🔐 SECURITY ALERT: Google 2FA authorization verified.`,
          type: 'success'
        }
      }));
    } catch (err) {
      console.error(err);
    }
  };

  const handleRecoverKey = (e) => {
    e.preventDefault();
    navigate('/forgot-password');
  };

  const handleLostAccess = (e) => {
    e.preventDefault();
    alert("SECURITY RECOVERY PROTOCOL:\n\nIf you have lost access to your Google Authenticator 2FA device, please contact the protocol administrator or request a password recovery email using the Forgot Password flow.");
    navigate('/forgot-password');
  };

  // Biometrics scanner simulator progress
  useEffect(() => {
    if (step === 3) {
      const interval = setInterval(() => {
        setScanProgress((prev) => {
          if (prev >= 100) {
            clearInterval(interval);
            setTimeout(() => {
              navigate('/');
            }, 800);
            return 100;
          }
          return prev + 5;
        });
      }, 100);
      return () => clearInterval(interval);
    }
  }, [step, navigate]);

  return (
    <div className="relative min-h-screen bg-transparent flex items-center justify-center p-gutter overflow-hidden select-none">

      {/* Visual background atmospheric elements */}
      <div className="shard w-32 h-64 top-10 left-[10%]" style={{ animationDuration: '25s', filter: 'blur(4px)' }}></div>
      <div className="shard w-48 h-32 bottom-20 right-[5%]" style={{ animationDuration: '35s', filter: 'blur(8px)' }}></div>
      <div className="shard w-24 h-24 top-1/2 left-[80%]" style={{ animationDuration: '15s', filter: 'blur(2px)' }}></div>

      {/* Main Container */}
      <main className="relative z-10 w-full max-w-[440px]">

        {/* Branding header */}
        <header className="mb-xl text-center space-y-xs">
          <h1 className="font-display-lg text-display-lg font-bold text-primary-container tracking-tighter drop-shadow-[0_0_12px_rgba(0,245,255,0.4)]">
            NEON_WALLET
          </h1>
          <p className="font-label-mono text-label-mono text-on-surface-variant uppercase mt-xs tracking-widest text-[11px]">
            Protocol Authentication Layer
          </p>
        </header>

        {/* Auth Glass Card */}
        <div className="glass-card glass-panel rounded-xl p-xl flex flex-col gap-lg border-t-[1px] border-l-[1px] border-white/5 relative">

          {error && (
            <div className="p-sm text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg flex flex-col gap-xs">
              <span>{error}</span>
              {error.includes('verification') && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await API.post('/auth/resend-verification', { email });
                      alert('Verification email has been resent successfully. Please check your backend console or email inbox.');
                    } catch (err) {
                      alert(err.response?.data?.message || err.message);
                    }
                  }}
                  className="text-left text-primary-container hover:underline mt-xs font-bold font-label-mono"
                >
                  &gt; RESEND_VERIFICATION_LINK
                </button>
              )}
            </div>
          )}

          {/* STEP 1: LOGIN CREDENTIALS */}
          {step === 1 && (
            <form onSubmit={handleCredentialsSubmit} className="flex flex-col gap-lg">
              <div className="space-y-sm">
                <label className="font-label-mono text-[10px] text-primary-fixed-dim uppercase tracking-wider opacity-70">
                  Identifier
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

              <div className="space-y-sm">
                <label className="font-label-mono text-[10px] text-primary-fixed-dim uppercase tracking-wider opacity-70">
                  Access Key
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">lock</span>
                  <input
                    required
                    className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg py-md pl-[48px] pr-md text-on-surface font-label-mono text-xs focus:ring-1 focus:ring-primary-container focus:border-primary-container focus:outline-none transition-all duration-300 placeholder-on-surface-variant/90"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    type="password"
                  />
                </div>
              </div>

              <div className="flex items-center gap-xs">
                <input
                  id="remember"
                  className="rounded border-outline-variant/30 bg-surface-container-lowest text-primary-container focus:ring-0 cursor-pointer h-4 w-4"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  type="checkbox"
                />
                <label htmlFor="remember" className="font-label-mono text-[10px] text-on-surface-variant uppercase cursor-pointer select-none">
                  Remember Node
                </label>
              </div>

              <button
                disabled={loading}
                className="w-full bg-primary-container text-surface-dim font-label-mono font-bold py-md rounded-lg hover:shadow-[0_0_20px_rgba(0,245,255,0.4)] active:scale-95 transition-all duration-300 uppercase tracking-wider text-xs border border-primary-container"
                type="submit"
              >
                {loading ? 'Initializing Access...' : 'Initialize Access'}
              </button>

              <div className="flex items-center justify-between text-on-surface-variant font-label-mono text-[10px] tracking-wider mt-md">
                <button type="button" onClick={handleRecoverKey} className="hover:text-primary-container transition-colors duration-200 font-label-mono uppercase tracking-wider text-[10px]">FORGOT_PASSWORD</button>
                <Link className="hover:text-primary-container transition-colors duration-200" to="/onboarding">CREATE_NODE</Link>
              </div>
            </form>
          )}

          {/* STEP 2: 2FA MFA VERIFICATION */}
          {step === 2 && (
            <div className="flex flex-col gap-lg text-center">
              <div className="space-y-xs">
                <span className="material-symbols-outlined text-primary-container text-[48px] mb-sm drop-shadow-[0_0_8px_rgba(0,245,255,0.3)]">security</span>
                <h2 className="font-headline-lg text-lg text-on-surface uppercase tracking-wider">MFA REQUIRED</h2>
                <p className="font-label-mono text-code-sm text-on-surface-variant/80">Enter the 6-digit terminal code</p>
              </div>

              {setupRequired && qrCode && (
                <div className="flex flex-col gap-md items-center py-xs border border-outline-variant/20 rounded-lg p-sm bg-surface-container-lowest/40">
                  <p className="text-on-surface-variant text-[9px] leading-relaxed uppercase">
                    Scan this QR code with Google Authenticator or enter the secret token:
                  </p>
                  <div className="bg-white p-xs rounded border border-outline">
                    <img alt="2FA Setup QR Code" className="h-32 w-32 object-contain" src={qrCode} />
                  </div>
                  <div className="w-full text-center">
                    <span className="text-[8px] text-outline uppercase tracking-wider block">Secret Key</span>
                    <p className="font-bold text-primary-fixed-dim select-text mt-0.5 tracking-wider font-label-mono text-[10px]">{mfaSecret}</p>
                  </div>
                </div>
              )}

              <div className="flex justify-between gap-sm py-md">
                {mfaCode.map((digit, index) => (
                  <input
                    key={index}
                    ref={inputRefs[index]}
                    className="w-12 h-14 bg-surface-container-lowest border border-outline-variant/50 rounded-lg text-center text-primary-container font-headline-lg text-lg focus:border-primary-container focus:ring-0 transition-all font-label-mono"
                    maxLength="1"
                    value={digit}
                    onKeyDown={(e) => handleMFAKeyDown(index, e)}
                    onChange={(e) => handleMFAChange(index, e.target.value)}
                    type="text"
                  />
                ))}
              </div>

              <button
                disabled={loading}
                onClick={handle2FASubmit}
                className="w-full bg-primary-container text-surface-dim font-label-mono font-bold py-md rounded-lg hover:shadow-[0_0_20px_rgba(0,245,255,0.4)] active:scale-95 transition-all duration-300 uppercase tracking-wider text-xs border border-primary-container"
              >
                {loading ? 'Verifying...' : 'Verify Identity'}
              </button>

              <p className="font-label-mono text-[10px] text-on-surface-variant mt-sm">
                Lost access? <span onClick={handleLostAccess} className="text-primary-container cursor-pointer hover:underline">CONTACT_PROTOCOL_ADMIN</span>
              </p>
            </div>
          )}

          {/* STEP 3: ACCOUNT VERIFICATION SUCCESS */}
          {step === 3 && (
            <div className="flex flex-col gap-xl items-center text-center">
              <div className="relative w-40 h-40 border-2 border-secondary-fixed-dim/20 rounded-full flex items-center justify-center overflow-hidden bg-secondary-fixed-dim/5 shadow-[0_0_30px_rgba(0,230,57,0.15)] animate-pulse">
                <span className="material-symbols-outlined text-secondary-fixed-dim text-[80px] drop-shadow-[0_0_10px_rgba(0,230,57,0.4)]">check_circle</span>
              </div>

              <div className="space-y-sm">
                <h3 className="font-headline-lg text-lg text-secondary-fixed-dim uppercase tracking-widest">ACCOUNT VERIFIED</h3>
                <p className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-wider">Establishing secure session tunnel...</p>
              </div>

              <div className="w-full bg-surface-container-lowest h-2 rounded-full overflow-hidden">
                <div
                  className="bg-secondary-fixed-dim h-full transition-all duration-100 ease-out shadow-[0_0_10px_rgba(0,230,57,0.5)]"
                  style={{ width: `${scanProgress}%` }}
                ></div>
              </div>
            </div>
          )}

        </div>

        <footer className="mt-xl text-center">
          <p className="font-label-mono text-code-sm text-outline tracking-widest text-[9px] uppercase">
            ENCRYPTED_SESSION: 0X9A{user?.id ? user.id.substring(user.id.length - 4) : '2...F3E'}
          </p>
        </footer>
      </main>
    </div>
  );
}
