import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useLocation } from 'react-router-dom';
import { ethers } from 'ethers';
import { registerUser, clearError } from '../store/authSlice';
import { createNewWallet, importWalletMnemonic } from '../store/walletSlice';
import API from '../services/api';

export default function OnboardingPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { loading, error } = useSelector((state) => state.auth);

  const [step, setStep] = useState(1); // 1: Entry Protocol, 2: Seed phrase, 3: Master key, 4: Google 2FA Setup
  const [importMode, setImportMode] = useState(false);
  const [seedPhrase, setSeedPhrase] = useState([]);
  const [rawSeedInput, setRawSeedInput] = useState('');
  
  // Registration data
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdEntropy, setPwdEntropy] = useState(0);
  const [pwdStrengthClass, setPwdStrengthClass] = useState('WEAK_PROTOCOL');

  // Recovery states
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [mfaRequiredForRecovery, setMfaRequiredForRecovery] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');

  // 2FA Setup states on Signup
  const [mfaSecret, setMfaSecret] = useState('');
  const [mfaQrCode, setMfaQrCode] = useState('');
  const [mfaInput, setMfaInput] = useState('');
  const [mfaError, setMfaError] = useState('');
  const [mfaSuccess, setMfaSuccess] = useState(false);

  useEffect(() => {
    if (location.state?.importMode) {
      setLocalError('');
      setImportMode(true);
      setStep(2);
    }
    if (location.state?.recoveryMode) {
      setRecoveryMode(true);
    }
  }, [location]);

  // Input validations
  const [localError, setLocalError] = useState('');

  // Handle entry protocol choice
  const handleProtocolSelect = (isImport) => {
    setLocalError('');
    setImportMode(isImport);
    
    if (isImport) {
      setStep(2);
    } else {
      // Generate a fresh 12-word recovery phrase using ethers.js
      const randWallet = ethers.Wallet.createRandom();
      const phrase = randWallet.mnemonic.phrase.split(' ');
      setSeedPhrase(phrase);
      setStep(2);
    }
  };

  const handleCopyClipboard = () => {
    if (!importMode) {
      navigator.clipboard.writeText(seedPhrase.join(' '));
      alert("Mnemonic recovery phrase copied to clipboard node safely.");
    }
  };

  // Password entropy and strength calculation
  const calculateEntropy = (val) => {
    let entropy = 0;
    if (val.length > 6) entropy += 20;
    if (val.length > 11) entropy += 20;
    if (/[A-Z]/.test(val)) entropy += 20;
    if (/[0-9]/.test(val)) entropy += 20;
    if (/[^A-Za-z0-9]/.test(val)) entropy += 20;

    setPwdEntropy(entropy);

    if (entropy < 40) {
      setPwdStrengthClass('WEAK_PROTOCOL');
    } else if (entropy < 80) {
      setPwdStrengthClass('ENCRYPTED');
    } else {
      setPwdStrengthClass('QUANTUM_SECURE');
    }
  };

  const handlePasswordChange = (val) => {
    setPassword(val);
    calculateEntropy(val);
  };

  // Validate onboarding and finalize node creation
  const handleFinalize = async (e) => {
    e.preventDefault();
    setLocalError('');

    if (recoveryMode) {
      if (!password) {
        setLocalError('Please complete all credential fields.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Confirm key does not match password.');
        return;
      }
      if (pwdEntropy < 40) {
        setLocalError('Access password strength must be at least ENCRYPTED level.');
        return;
      }
      if (mfaRequiredForRecovery && !twoFactorCode) {
        setLocalError('Google 2FA security verification code is required to finalize recovery.');
        return;
      }

      try {
        const response = await API.post('/auth/recover-key', {
          mnemonic: rawSeedInput,
          newPassword: password,
          twoFactorCode: twoFactorCode
        });

        if (response.data.twoFactorRequired) {
          setMfaRequiredForRecovery(true);
          setLocalError('Google 2FA security verification code is required to finalize recovery.');
          return;
        }

        alert('Master access password reset successfully. Please log in using your new credentials.');
        navigate('/login');
      } catch (err) {
        setLocalError(err.message || 'Password recovery failed.');
      }
      return;
    }

    if (!name || !email || !password) {
      setLocalError('Please complete all credential fields.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Confirm key does not match password.');
      return;
    }
    if (pwdEntropy < 40) {
      setLocalError('Access password strength must be at least ENCRYPTED level.');
      return;
    }

    try {
      // 1. Register User Profile
      await dispatch(registerUser({ name, email, password })).unwrap();

      // 2. Create/Import Wallet in the background
      const label = 'My Primary Ledger';
      const mStr = importMode ? rawSeedInput : seedPhrase.join(' ');
      
      await dispatch(importWalletMnemonic({
        label,
        network: 'sepolia',
        keyOrMnemonic: mStr
      })).unwrap();

      // 3. Setup and show 2FA immediately for newly registered users
      const setupRes = await API.post('/auth/setup-2fa');
      if (setupRes.data.success) {
        setMfaSecret(setupRes.data.secret);
        setMfaQrCode(setupRes.data.qrCode);
        setStep(4);
      } else {
        navigate('/');
      }
    } catch (err) {
      setLocalError(err || err.message || 'Onboarding initialization failed.');
    }
  };

  return (
    <div className="relative min-h-screen bg-transparent overflow-x-hidden flex flex-col items-center justify-center p-gutter select-none font-body-md text-on-surface">
      
      {/* Visual background grids */}
      <div className="shard w-48 h-32 bottom-20 right-[5%]" style={{ animationDuration: '35s', filter: 'blur(8px)' }}></div>
      <div className="shard w-40 h-40 bottom-1/4 left-[15%]" style={{ animationDuration: '45s', filter: 'blur(6px)' }}></div>

      {/* Header */}
      <header className="fixed top-0 w-full z-50 bg-surface-dim/80 backdrop-blur-xl border-b border-outline-variant/30 shadow-[0_0_20px_rgba(0,245,255,0.1)] flex justify-between items-center px-gutter py-md">
        <div className="flex items-center gap-md">
          <span className="font-display-lg text-display-lg text-2xl font-bold text-primary-container tracking-tighter cursor-pointer hover:drop-shadow-[0_0_8px_rgba(0,245,255,0.5)] transition-all">NEON_WALLET</span>
        </div>
        <div className="font-label-mono text-code-sm text-outline uppercase tracking-wider hidden md:block">
          VAULT INITIALIZATION WIZARD
        </div>
      </header>

      <main className="relative pt-24 pb-xl flex flex-col items-center justify-center min-h-[80vh] w-full max-w-2xl px-xs">
        
        {/* Wizard Progress steps */}
        <div className="flex justify-between items-center mb-xl w-full px-md">
          <div className={`w-3.5 h-3.5 rounded-full transition-all duration-500 ${step >= 1 ? 'bg-primary-container glow-cyan' : 'bg-surface-variant'}`}></div>
          <div className="flex-grow h-[1px] bg-outline-variant/30 mx-xs relative">
            <div className={`absolute left-0 top-0 h-full bg-primary-container transition-all duration-700 ${step >= 2 ? 'w-full' : 'w-0'}`}></div>
          </div>
          <div className={`w-3.5 h-3.5 rounded-full transition-all duration-500 ${step >= 2 ? 'bg-primary-container glow-cyan' : 'bg-surface-variant'}`}></div>
          <div className="flex-grow h-[1px] bg-outline-variant/30 mx-xs relative">
            <div className={`absolute left-0 top-0 h-full bg-primary-container transition-all duration-700 ${step >= 3 ? 'w-full' : 'w-0'}`}></div>
          </div>
          <div className={`w-3.5 h-3.5 rounded-full transition-all duration-500 ${step >= 3 ? 'bg-primary-container glow-cyan' : 'bg-surface-variant'}`}></div>
          {!recoveryMode && (
            <>
              <div className="flex-grow h-[1px] bg-outline-variant/30 mx-xs relative">
                <div className={`absolute left-0 top-0 h-full bg-primary-container transition-all duration-700 ${step >= 4 ? 'w-full' : 'w-0'}`}></div>
              </div>
              <div className={`w-3.5 h-3.5 rounded-full transition-all duration-500 ${step >= 4 ? 'bg-primary-container glow-cyan' : 'bg-surface-variant'}`}></div>
            </>
          )}
        </div>

        {/* Errors view */}
        {(localError || error) && (
          <div className="p-sm text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg w-full mb-md">
            {localError || error}
          </div>
        )}

        {/* STEP 1: VAULT CHOICE */}
        {step === 1 && (
          <section className="w-full text-center space-y-xl animate-[scan_0.5s_ease-out]">
            <div className="space-y-sm">
              <h1 className="font-headline-lg text-headline-lg text-primary-container uppercase tracking-widest">INITIALIZE_VAULT</h1>
              <p className="text-on-surface-variant/80 font-label-mono text-xs uppercase tracking-wider">Select your entry protocol</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-lg w-full">
              <button 
                onClick={() => handleProtocolSelect(false)}
                className="glass-panel p-xl rounded-xl flex flex-col items-center gap-md group hover:border-primary-container transition-all hover:bg-primary-container/5 text-center"
              >
                <div className="w-16 h-16 rounded-full bg-primary-container/10 flex items-center justify-center mb-md group-hover:scale-110 transition-transform">
                  <span className="material-symbols-outlined text-primary-container text-4xl">add_moderator</span>
                </div>
                <h2 className="font-headline-lg text-base text-primary uppercase font-bold">Create New</h2>
                <p className="text-on-surface-variant/70 text-xs leading-relaxed font-body-md mt-sm">
                  Generate a fresh cryptographic identity with a new 12-word recovery seed.
                </p>
              </button>

              <button 
                onClick={() => handleProtocolSelect(true)}
                className="glass-panel p-xl rounded-xl flex flex-col items-center gap-md group hover:border-secondary-fixed transition-all hover:bg-secondary-fixed/5 text-center"
              >
                <div className="w-16 h-16 rounded-full bg-secondary-fixed/10 flex items-center justify-center mb-md group-hover:scale-110 transition-transform">
                  <span className="material-symbols-outlined text-secondary-fixed text-4xl">input</span>
                </div>
                <h2 className="font-headline-lg text-base text-secondary uppercase font-bold">Import Seed</h2>
                <p className="text-on-surface-variant/70 text-xs leading-relaxed font-body-md mt-sm">
                  Restore access to an existing ledger node using your BIP-39 mnemonic phrase.
                </p>
              </button>
            </div>

            <div className="flex justify-center mt-xl">
              <button 
                type="button"
                onClick={() => navigate('/login')}
                className="font-label-mono text-[10px] text-on-surface-variant hover:text-primary-container transition-colors uppercase tracking-wider flex items-center gap-xs"
              >
                <span className="material-symbols-outlined text-sm">arrow_back</span>
                <span>Return to Login</span>
              </button>
            </div>
          </section>
        )}

        {/* STEP 2: BACKUP SEED OR PHRASE INPUT */}
        {step === 2 && (
          <section className="w-full space-y-lg">
            <div className="text-center space-y-sm">
              <h1 className="font-headline-lg text-lg text-primary-container uppercase tracking-widest">
                {importMode ? 'IMPORT_MNEMONIC' : 'SECRET_RECOVERY_PHRASE'}
              </h1>
              <p className="text-on-surface-variant/80 font-label-mono text-[10px] uppercase tracking-wider">
                {importMode ? 'Type your recovery words below' : 'Store these words offline in absolute secrecy'}
              </p>
            </div>

            {importMode ? (
              <div className="glass-panel p-xl rounded-xl flex flex-col gap-md">
                <textarea
                  className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface font-label-mono text-sm focus:ring-1 focus:ring-primary-container focus:border-primary-container focus:outline-none transition-all placeholder-on-surface-variant/90"
                  rows="4"
                  placeholder="Paste your 12 or 24-word seed phrase here, with spaces between each word..."
                  value={rawSeedInput}
                  onChange={(e) => setRawSeedInput(e.target.value)}
                />
                <button
                  onClick={() => {
                    if (rawSeedInput.trim().split(' ').length < 12) {
                      setLocalError('Mnemonic seed phrase must contain at least 12 words.');
                      return;
                    }
                    setStep(3);
                  }}
                  className="w-full bg-primary-container text-surface-dim font-label-mono font-bold py-md rounded-lg hover:shadow-[0_0_20px_rgba(0,245,255,0.4)] transition-all uppercase tracking-wider text-xs"
                >
                  Verify seed entries
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-lg w-full">
                <div className="glass-panel p-xl rounded-xl relative overflow-hidden">
                  <div className="absolute inset-0 bg-primary-container/5 animate-pulse"></div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-md relative z-10 font-label-mono text-xs">
                    {seedPhrase.map((word, index) => (
                      <div key={index} className="bg-surface-dim/80 p-sm border border-outline-variant/30 rounded flex items-center gap-sm">
                        <span className="text-primary-container/40 text-[10px]">{(index + 1).toString().padStart(2, '0')}</span>
                        <span className="text-primary-fixed-dim font-bold">{word}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-md">
                  <button 
                    onClick={handleCopyClipboard}
                    className="bg-surface-container-high border border-outline-variant/50 py-md px-xl rounded-lg font-label-mono text-xs flex items-center justify-center gap-sm hover:border-primary-container transition-all group active:scale-95 text-on-surface-variant uppercase tracking-wider"
                  >
                    <span className="material-symbols-outlined text-primary-container text-lg">content_copy</span>
                    <span>Copy to Clipboard</span>
                  </button>
                  <button 
                    onClick={() => setStep(3)}
                    className="w-full bg-primary-container text-surface-dim font-label-mono font-bold py-md rounded-lg hover:shadow-[0_0_20px_rgba(0,245,255,0.4)] transition-all uppercase tracking-wider text-xs"
                  >
                    I Secured the Phrase
                  </button>
                  <p className="text-error font-code-sm text-[10px] text-center font-label-mono uppercase tracking-widest">
                    Do not share this phrase with anyone. It is the key to your node.
                  </p>
                </div>
              </div>
            )}

            <div className="flex justify-center mt-lg border-t border-outline-variant/10 pt-md">
              <button 
                type="button"
                onClick={() => {
                  setLocalError('');
                  if (location.state?.importMode) {
                    navigate('/login');
                  } else {
                    setStep(1);
                  }
                }}
                className="font-label-mono text-[10px] text-on-surface-variant hover:text-primary-container transition-colors uppercase tracking-wider flex items-center gap-xs"
              >
                <span className="material-symbols-outlined text-sm">arrow_back</span>
                <span>{location.state?.importMode ? 'Return to Login' : 'Back to Entry Protocol'}</span>
              </button>
            </div>
          </section>
        )}

        {/* STEP 3: CREATIVE SECURITY KEY */}
        {step === 3 && (
          <section className="w-full space-y-lg">
            <div className="text-center space-y-sm">
              <h1 className="font-headline-lg text-lg text-primary-container uppercase tracking-widest">
                {recoveryMode ? 'RECOVER_ACCESS_PASSWORD' : 'LOCAL_ENCRYPTION'}
              </h1>
              <p className="text-on-surface-variant/80 font-label-mono text-[10px] uppercase tracking-wider">
                {recoveryMode ? 'Reset your access credentials using the recovery seed' : 'Create a master key for credentials setup'}
              </p>
            </div>

            <form onSubmit={handleFinalize} className="glass-panel p-xl rounded-xl flex flex-col gap-lg">
              
              {/* Profile Name (Hide if recoveryMode) */}
              {!recoveryMode && (
                <div className="flex flex-col gap-xs">
                  <label className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-wider">Master Name</label>
                  <input
                    required
                    className="bg-surface-container-lowest border border-outline-variant/30 p-md rounded-lg text-on-surface font-label-mono text-xs focus:ring-1 focus:ring-primary-container focus:border-primary-container focus:outline-none input-glow transition-all placeholder-on-surface-variant/90"
                    placeholder="USER_NAME"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    type="text"
                  />
                </div>
              )}

              {/* Email Address (Hide if recoveryMode) */}
              {!recoveryMode && (
                <div className="flex flex-col gap-xs">
                  <label className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-wider">Profile Email</label>
                  <input
                    required
                    className="bg-surface-container-lowest border border-outline-variant/30 p-md rounded-lg text-on-surface font-label-mono text-xs focus:ring-1 focus:ring-primary-container focus:border-primary-container focus:outline-none input-glow transition-all placeholder-on-surface-variant/90"
                    placeholder="USER_EMAIL"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    type="email"
                  />
                </div>
              )}

              {/* Master Key Password */}
              <div className="flex flex-col gap-xs">
                <label className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-wider">
                  {recoveryMode ? 'New Password' : 'New Password'}
                </label>
                <input
                  required
                  className="bg-surface-container-lowest border border-outline-variant/30 p-md rounded-lg text-on-surface font-label-mono text-xs focus:ring-1 focus:ring-primary-container focus:border-primary-container focus:outline-none input-glow transition-all placeholder-on-surface-variant/90"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => handlePasswordChange(e.target.value)}
                  type="password"
                />
                
                {/* Strength Entropy Gauge */}
                <div className="w-full h-1 bg-surface-variant/30 rounded-full mt-md overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-500 ${
                      pwdStrengthClass === 'WEAK_PROTOCOL' ? 'bg-error' :
                      pwdStrengthClass === 'ENCRYPTED' ? 'bg-secondary-fixed-dim' :
                      'bg-primary-container glow-cyan'
                    }`} 
                    style={{ width: `${pwdEntropy}%` }}
                  ></div>
                </div>

                <div className="flex justify-between items-center mt-xs font-label-mono text-[10px] tracking-wider px-xs">
                  <span className={`font-bold ${
                    pwdStrengthClass === 'WEAK_PROTOCOL' ? 'text-error' :
                    pwdStrengthClass === 'ENCRYPTED' ? 'text-secondary-fixed-dim' :
                    'text-primary-container'
                  }`}>
                    {pwdStrengthClass}
                  </span>
                  <span className="text-on-surface-variant opacity-60">Entropy: {pwdEntropy}%</span>
                </div>
              </div>

              {/* Confirm Password */}
              <div className="flex flex-col gap-xs">
                <label className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-wider">Confirm Key</label>
                <input
                  required
                  className="bg-surface-container-lowest border border-outline-variant/30 p-md rounded-lg text-on-surface font-label-mono text-xs focus:ring-1 focus:ring-primary-container focus:border-primary-container focus:outline-none input-glow transition-all placeholder-on-surface-variant/90"
                  placeholder="••••••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  type="password"
                />
              </div>

              {/* Google 2FA Code Verification (only shown if recoveryMode and mfaRequiredForRecovery are true) */}
              {recoveryMode && mfaRequiredForRecovery && (
                <div className="flex flex-col gap-xs animate-[scan_0.3s_ease-out]">
                  <label className="font-label-mono text-[10px] text-primary-container uppercase tracking-wider font-bold">Google 2FA Code</label>
                  <input
                    required
                    maxLength="6"
                    className="bg-surface-container-lowest border border-primary-container/40 p-md rounded-lg text-primary-container font-label-mono text-xs focus:ring-1 focus:ring-primary-container focus:border-primary-container focus:outline-none input-glow transition-all placeholder-on-surface-variant/70"
                    placeholder="ENTER 6-DIGIT CODE"
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value)}
                    type="text"
                  />
                </div>
              )}

              <div className="flex items-start gap-md p-md bg-primary-container/5 rounded-lg border border-primary-container/20">
                <span className="material-symbols-outlined text-primary-container text-lg">info</span>
                <p className="text-on-surface-variant text-[10px] font-label-mono uppercase leading-relaxed tracking-wider">
                  {recoveryMode 
                    ? 'Your master key will be reset and updated cryptographically in the Atlas nodes.' 
                    : 'Your master key cannot be retrieved. Keep it backed up alongside your 12 recovery words.'}
                </p>
              </div>

              <button
                disabled={loading}
                className="bg-primary-container text-surface-dim py-md px-xl rounded-lg font-headline-lg text-xs font-bold hover:brightness-110 shadow-[0_0_20px_rgba(0,245,255,0.4)] transition-all uppercase tracking-widest"
                type="submit"
              >
                {loading ? 'Processing...' : recoveryMode ? 'Reset Access Password' : 'Finalize Initialization'}
              </button>
            </form>

            <div className="flex justify-center mt-lg border-t border-outline-variant/10 pt-md">
              <button 
                type="button"
                onClick={() => {
                  setLocalError('');
                  setStep(2);
                }}
                className="font-label-mono text-[10px] text-on-surface-variant hover:text-primary-container transition-colors uppercase tracking-wider flex items-center gap-xs"
              >
                <span className="material-symbols-outlined text-sm">arrow_back</span>
                <span>Back to Recovery Phrase</span>
              </button>
            </div>
          </section>
        )}

        {/* STEP 4: MANDATORY GOOGLE 2FA SETUP DURING SIGNUP */}
        {step === 4 && (
          <section className="w-full space-y-lg animate-[scan_0.5s_ease-out]">
            <div className="text-center space-y-sm">
              <h1 className="font-headline-lg text-lg text-primary-container uppercase tracking-widest">
                INITIALIZE_2FA_PROTOCOL
              </h1>
              <p className="text-on-surface-variant/80 font-label-mono text-[10px] uppercase tracking-wider">
                Secure your new vault node with Google Authenticator
              </p>
            </div>

            <div className="glass-panel p-xl rounded-xl flex flex-col gap-lg items-center text-center">
              {mfaError && (
                <div className="p-sm text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg w-full">
                  {mfaError}
                </div>
              )}

              {mfaSuccess ? (
                <div className="flex flex-col gap-md items-center py-md w-full">
                  <span className="material-symbols-outlined text-secondary-fixed text-6xl drop-shadow-[0_0_12px_rgba(0,230,57,0.4)] animate-bounce">verified_user</span>
                  <h4 className="font-bold text-secondary-fixed-dim uppercase tracking-wider">MFA Protocol Activated</h4>
                  <p className="text-on-surface-variant opacity-85 text-xs">Security keys linked successfully. Welcome to CryptoVault.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-md w-full items-center">
                  <p className="text-on-surface-variant text-xs leading-relaxed max-w-[90%]">
                    Scan this QR code using Google Authenticator or enter the secret token manually to enable Two-Factor Authentication.
                  </p>
                  <div className="bg-white p-sm rounded-lg border border-outline shadow-xl">
                    <img alt="2FA Setup QR Code" className="h-40 w-40 object-contain" src={mfaQrCode} />
                  </div>
                  <div className="w-full text-center">
                    <span className="text-[10px] text-outline uppercase tracking-wider">Secret Key Token</span>
                    <p className="font-bold text-primary-fixed-dim select-text mt-1 tracking-widest font-label-mono">{mfaSecret}</p>
                  </div>
                  <div className="w-full text-left space-y-xs border-t border-outline-variant/10 pt-md mt-sm">
                    <label className="text-[10px] uppercase text-outline font-label-mono">Verification Code</label>
                    <input
                      className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:outline-none focus:ring-0 focus:border-primary-container text-center tracking-[0.4em] font-bold text-lg w-full font-label-mono"
                      maxLength="6"
                      placeholder="000000"
                      value={mfaInput}
                      onChange={(e) => setMfaInput(e.target.value)}
                      type="text"
                    />
                  </div>
                  <button
                    disabled={mfaInput.length < 6 || loading}
                    onClick={async () => {
                      setMfaError('');
                      try {
                        const res = await API.post('/auth/activate-2fa', { code: mfaInput });
                        if (res.data.success) {
                          setMfaSuccess(true);
                          setTimeout(() => {
                            navigate('/');
                          }, 1800);
                        }
                      } catch (err) {
                        setMfaError(err.message || 'MFA code validation failed.');
                      }
                    }}
                    className="w-full bg-primary-container text-surface-dim py-md rounded-lg font-headline-lg text-xs font-bold hover:brightness-110 shadow-[0_0_20px_rgba(0,245,255,0.4)] transition-all uppercase tracking-widest disabled:opacity-40"
                  >
                    Verify and finalize 2fa
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Footer AES logs */}
      <footer className="w-full py-md text-center opacity-30 pointer-events-none mt-auto z-10">
        <p className="font-label-mono text-[9px] tracking-[0.3em] uppercase">AES-256 GCM Local Encryption Protocol Active</p>
      </footer>
    </div>
  );
}
