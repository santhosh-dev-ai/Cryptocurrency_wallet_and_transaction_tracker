import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { getProfile, getActivityLogs } from '../store/authSlice';
import API from '../services/api';
import ActivityLogTable from '../components/ActivityLogTable';

export default function ProfileSettings() {
  const dispatch = useDispatch();
  const { user, logs, logsLoading } = useSelector((state) => state.auth);

  const getInitials = (name) => {
    if (!name) return 'US';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + (parts[parts.length - 1][0] || '')).toUpperCase();
  };

  // 2FA setups states
  const [show2FAModal, setShow2FAModal] = useState(false);
  const [mfaSecret, setMfaSecret] = useState('');
  const [mfaQrCode, setMfaQrCode] = useState('');
  const [mfaInput, setMfaInput] = useState('');
  const [mfaError, setMfaError] = useState('');
  const [mfaSuccess, setMfaSuccess] = useState(false);

  // Disable 2FA states
  const [showDisableMfaModal, setShowDisableMfaModal] = useState(false);
  const [disableMfaInput, setDisableMfaInput] = useState('');
  const [disableMfaError, setDisableMfaError] = useState('');

  // Password reset states
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdMfaCode, setPwdMfaCode] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [pwdLoading, setPwdLoading] = useState(false);

  useEffect(() => {
    dispatch(getProfile());
    dispatch(getActivityLogs());
  }, [dispatch]);

  const handle2FAToggle = async () => {
    setMfaError('');
    setMfaInput('');
    setMfaSuccess(false);

    if (user.twoFactorEnabled) {
      setDisableMfaInput('');
      setDisableMfaError('');
      setShowDisableMfaModal(true);
    } else {
      // Setup 2FA: Fetch Secret & QR
      try {
        const res = await API.post('/auth/setup-2fa');
        if (res.data.success) {
          setMfaSecret(res.data.secret);
          setMfaQrCode(res.data.qrCode);
          setShow2FAModal(true);
        }
      } catch (e) {
        alert("Failed to initialize 2FA setup.");
      }
    }
  };

  const handleDisable2FA = async () => {
    setDisableMfaError('');
    if (!disableMfaInput || disableMfaInput.length < 6) return;

    try {
      const res = await API.post('/auth/disable-2fa', { code: disableMfaInput });
      if (res.data.success) {
        dispatch(getProfile());
        dispatch(getActivityLogs());
        setShowDisableMfaModal(false);
        alert("Google 2FA disabled successfully.");
      }
    } catch (err) {
      setDisableMfaError(err.response?.data?.message || err.message || 'Failed to disable 2FA.');
    }
  };

  const handleVerify2FACode = async () => {
    setMfaError('');
    if (!mfaInput || mfaInput.length < 6) return;

    try {
      const res = await API.post('/auth/activate-2fa', { code: mfaInput });
      if (res.data.success) {
        setMfaSuccess(true);
        dispatch(getProfile());
        dispatch(getActivityLogs());
        setTimeout(() => {
          setShow2FAModal(false);
        }, 1500);
      }
    } catch (err) {
      setMfaError(err.message || 'MFA code validation failed.');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess('');
    if (!currentPwd || !newPwd) return;

    try {
      setPwdLoading(true);
      const res = await API.post('/auth/change-password', {
        currentPassword: currentPwd,
        newPassword: newPwd,
        twoFactorCode: user?.twoFactorEnabled ? pwdMfaCode : undefined
      });
      if (res.data.success) {
        setPwdSuccess("Master Access password updated successfully.");
        dispatch(getActivityLogs()); // refresh logs so new audit trail item appears!
        setCurrentPwd('');
        setNewPwd('');
        setPwdMfaCode('');
      }
    } catch (err) {
      setPwdError(err.response?.data?.message || err.message || 'Password update failed.');
    } finally {
      setPwdLoading(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto p-gutter grid grid-cols-12 gap-lg animate-[scan_0.4s_ease-out] font-label-mono text-xs text-on-surface">
      
      {/* LEFT COLUMN: Profile info & Security setups */}
      <div className="col-span-12 md:col-span-6 space-y-lg">
        
        {/* Profile identity glass panel */}
        <section className="glass-panel rounded-xl p-lg space-y-md border border-primary-container/15">
          <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider pb-xs border-b border-outline-variant/10">Profile Node</h3>
          <div className="flex items-center gap-md py-xs">
            <div className="h-16 w-16 rounded-xl border border-primary-container/30 bg-surface-container-low flex items-center justify-center font-bold text-lg text-primary-container tracking-wider shadow-[0_0_12px_rgba(0,245,255,0.15)] select-none font-label-mono">
              [{getInitials(user?.name)}]
            </div>
            <div>
              <h4 className="font-bold text-base text-primary uppercase">{user?.name}</h4>
              <p className="text-on-surface-variant opacity-75">{user?.email}</p>
              <div className="flex gap-sm items-center mt-xs flex-wrap">
                <span className="px-sm py-[2px] bg-surface-variant/40 border border-outline-variant/20 rounded uppercase text-[9px] inline-block font-label-mono">
                  {user?.role} Node
                </span>
                {user?.lastLogin && (
                  <span className="px-sm py-[2px] bg-primary-container/10 border border-primary-container/20 rounded uppercase text-[9px] text-primary inline-block font-label-mono">
                    LAST LOGIN: {new Date(user.lastLogin).toLocaleString()}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Multifactor authentications control */}
        <section className="glass-panel rounded-xl p-lg space-y-md border border-primary-container/15">
          <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider pb-xs border-b border-outline-variant/10">
            Account Security Protocol
          </h3>
          <div className="flex justify-between items-center py-xs">
            <div>
              <h4 className="font-bold uppercase tracking-wider flex items-center gap-sm">
                <span>Google Authenticator (2FA)</span>
                <span className={`px-sm py-[2px] rounded text-[9px] font-bold font-label-mono ${
                  user?.twoFactorEnabled
                    ? 'bg-secondary-fixed-dim/10 border border-secondary-fixed-dim/20 text-secondary-fixed-dim'
                    : 'bg-error/10 border border-error/20 text-error'
                }`}>
                  {user?.twoFactorEnabled ? 'ENABLED' : 'DISABLED'}
                </span>
              </h4>
              <p className="text-[10px] text-on-surface-variant mt-1 max-w-[85%] leading-relaxed">
                Add an extra layer of defense challenging TOTP security terminal codes upon access entry.
              </p>
            </div>
            <button
              onClick={handle2FAToggle}
              className={`px-lg py-md rounded-lg font-bold uppercase transition-all ${
                user?.twoFactorEnabled
                  ? 'bg-error/15 text-error border border-error/30 hover:bg-error/25'
                  : 'bg-primary-container text-surface-dim hover:shadow-[0_0_15px_rgba(0,245,255,0.4)]'
              }`}
            >
              {user?.twoFactorEnabled ? 'Disable' : 'Enable'}
            </button>
          </div>
        </section>

        {/* Change password forms */}
        <section className="glass-panel rounded-xl p-lg space-y-md border border-primary-container/15">
          <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider pb-xs border-b border-outline-variant/10">
            Change Master Key
          </h3>
          <form onSubmit={handleChangePassword} className="flex flex-col gap-md">
            {pwdError && <div className="p-sm bg-error-container/10 border border-error/30 text-error rounded">{pwdError}</div>}
            {pwdSuccess && <div className="p-sm bg-secondary-container/10 border border-secondary-fixed-dim/30 text-secondary-fixed-dim rounded">{pwdSuccess}</div>}
            
            <div className="flex flex-col gap-xs">
              <label className="text-[10px] uppercase text-outline">Current Access Password</label>
              <input
                className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:outline-none focus:ring-0 focus:border-primary-container transition-all"
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                type="password"
              />
            </div>
            <div className="flex flex-col gap-xs">
              <label className="text-[10px] uppercase text-outline">New Access Password</label>
              <input
                className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:outline-none focus:ring-0 focus:border-primary-container transition-all"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                type="password"
              />
            </div>

            {user?.twoFactorEnabled && (
              <div className="flex flex-col gap-xs animate-[scan_0.3s_ease-out]">
                <label className="text-[10px] uppercase text-outline text-primary-container font-bold">Google 2FA Verification Code</label>
                <input
                  className="bg-surface-container-lowest border border-primary-container/40 rounded-xl p-md text-on-surface focus:outline-none focus:ring-0 focus:border-primary-container text-center tracking-[0.4em] font-bold text-sm w-full font-label-mono"
                  maxLength="6"
                  placeholder="000000"
                  value={pwdMfaCode}
                  onChange={(e) => setPwdMfaCode(e.target.value)}
                  type="text"
                />
              </div>
            )}

            <button
              disabled={pwdLoading || !currentPwd || !newPwd || (user?.twoFactorEnabled && pwdMfaCode.length < 6)}
              className="bg-primary-container text-surface-dim py-md rounded-lg font-bold uppercase tracking-wider shadow-[0_0_15px_rgba(0,245,255,0.2)] disabled:opacity-40 transition-all"
              type="submit"
            >
              Update Credentials
            </button>
          </form>
        </section>

      </div>

      {/* RIGHT COLUMN: Chronological user activity log ledger */}
      <div className="col-span-12 md:col-span-6">
        <section className="glass-panel rounded-xl p-lg space-y-md border border-primary-container/15 h-full">
          <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider pb-xs border-b border-outline-variant/10">
            Node Audit Trail (Logs)
          </h3>
          <ActivityLogTable logs={logs} loading={logsLoading} />
        </section>
      </div>

      {/* GOOGLE TOTP Setup MODAL */}
      {show2FAModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-md">
          <div className="absolute inset-0 bg-surface-dim/80 backdrop-blur-sm" onClick={() => setShow2FAModal(false)}></div>
          <div className="glass-panel w-full max-w-md rounded-xl p-xl relative z-10 shadow-[0_0_50px_rgba(0,245,255,0.15)] flex flex-col gap-lg items-center text-center">
            
            <div className="flex justify-between items-center border-b border-outline-variant/15 pb-xs w-full">
              <h3 className="font-headline-lg text-base text-primary uppercase">TOTP MFA Sync</h3>
              <button onClick={() => setShow2FAModal(false)} className="material-symbols-outlined text-on-surface-variant hover:text-primary">close</button>
            </div>

            {mfaError && (
              <div className="p-sm text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg w-full">
                {mfaError}
              </div>
            )}

            {mfaSuccess ? (
              <div className="flex flex-col gap-md items-center py-md">
                <span className="material-symbols-outlined text-secondary-fixed text-6xl drop-shadow-[0_0_12px_rgba(0,230,57,0.4)] animate-bounce">verified_user</span>
                <h4 className="font-bold text-secondary-fixed-dim uppercase tracking-wider">Sync Established</h4>
                <p className="text-on-surface-variant opacity-85 text-xs">MFA security protocols successfully active on account node.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-md w-full items-center">
                <p className="text-on-surface-variant text-xs leading-relaxed max-w-[90%]">
                  Scan this QR code using Google Authenticator or type the secret token manually.
                </p>
                <div className="bg-white p-sm rounded-lg border border-outline shadow-xl">
                  <img alt="MFA QR Code" className="h-40 w-40 object-contain" src={mfaQrCode} />
                </div>
                <div className="w-full text-center">
                  <span className="text-[10px] text-outline uppercase tracking-wider">Secret Key Token</span>
                  <p className="font-bold text-primary-fixed-dim select-text mt-1 tracking-widest">{mfaSecret}</p>
                </div>
                <div className="w-full text-left space-y-xs border-t border-outline-variant/10 pt-md mt-sm">
                  <label className="text-[10px] uppercase text-outline">Terminal Code Verification</label>
                  <input
                    className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:outline-none focus:ring-0 focus:border-primary-container text-center tracking-[0.4em] font-bold text-lg w-full"
                    maxLength="6"
                    placeholder="000000"
                    value={mfaInput}
                    onChange={(e) => setMfaInput(e.target.value)}
                    type="text"
                  />
                </div>
                <button
                  disabled={mfaInput.length < 6}
                  onClick={handleVerify2FACode}
                  className="w-full bg-primary-container text-surface-dim py-md rounded-lg font-bold uppercase tracking-wider disabled:opacity-40"
                >
                  Verify and Synchronize
                </button>
              </div>
            )}

            </div>
          </div>
        )}

      {/* GOOGLE 2FA Disable MODAL */}
      {showDisableMfaModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-md animate-[scan_0.3s_ease-out]">
          <div className="absolute inset-0 bg-surface-dim/80 backdrop-blur-sm" onClick={() => setShowDisableMfaModal(false)}></div>
          <div className="glass-panel w-full max-w-md rounded-xl p-xl relative z-10 shadow-[0_0_50px_rgba(0,245,255,0.15)] flex flex-col gap-lg items-center text-center">
            
            <div className="flex justify-between items-center border-b border-outline-variant/15 pb-xs w-full">
              <h3 className="font-headline-lg text-base text-error uppercase">Disable Security Protocol</h3>
              <button onClick={() => setShowDisableMfaModal(false)} className="material-symbols-outlined text-on-surface-variant hover:text-primary">close</button>
            </div>

            {disableMfaError && (
              <div className="p-sm text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg w-full">
                {disableMfaError}
              </div>
            )}

            <div className="flex flex-col gap-md w-full items-center">
              <span className="material-symbols-outlined text-error text-[48px] drop-shadow-[0_0_8px_rgba(255,0,127,0.3)] animate-pulse">lock_open</span>
              <p className="text-on-surface-variant text-xs leading-relaxed max-w-[95%]">
                Action requires cryptographic authorization. Enter your current Google Authenticator verification code to disable 2FA security.
              </p>
              <div className="w-full text-left space-y-xs border-t border-outline-variant/10 pt-md mt-sm">
                <label className="text-[10px] uppercase text-outline">Terminal Code Verification</label>
                <input
                  className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:outline-none focus:ring-0 focus:border-primary-container text-center tracking-[0.4em] font-bold text-lg w-full font-label-mono"
                  maxLength="6"
                  placeholder="000000"
                  value={disableMfaInput}
                  onChange={(e) => setDisableMfaInput(e.target.value)}
                  type="text"
                />
              </div>
              <button
                disabled={disableMfaInput.length < 6}
                onClick={handleDisable2FA}
                className="w-full bg-error text-white py-md rounded-lg font-bold uppercase tracking-wider disabled:opacity-40 hover:bg-error/85 transition-all"
              >
                Disable 2FA Security
              </button>
            </div>

          </div>
        </div>
      )}

      </div>
    );
  }
