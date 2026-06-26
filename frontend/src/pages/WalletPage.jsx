import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { 
  fetchWallets, 
  createNewWallet, 
  importWalletMnemonic, 
  connectWalletAddress, 
  setActiveWallet,
  clearWalletActions
} from '../store/walletSlice';
import API from '../services/api';

export default function WalletPage() {
  const dispatch = useDispatch();
  const location = useLocation();
  const { wallets, activeWallet, actionLoading, actionSuccess, seedPhrase, error } = useSelector((state) => state.wallet);
  const { user } = useSelector((state) => state.auth);

  // Connection forms states
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [connectType, setConnectType] = useState('create'); // 'create', 'import', 'watch'
  const [label, setLabel] = useState('');
  const [keyOrMnemonic, setKeyOrMnemonic] = useState('');
  const [address, setAddress] = useState('');
  
  // Private Key Export States
  const [showExportModal, setShowExportModal] = useState(false);
  const [pwdConfirm, setPwdConfirm] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [exportedKey, setExportedKey] = useState('');
  const [exportError, setExportError] = useState('');
  const [exportLoading, setExportLoading] = useState(false);

  useEffect(() => {
    dispatch(fetchWallets());
  }, [dispatch]);

  // Reset input fields when switching tabs
  useEffect(() => {
    setLabel('');
    setKeyOrMnemonic('');
    setAddress('');
  }, [connectType]);

  // Open modal if directed from sidebar CONNECT WALLET button
  useEffect(() => {
    if (location.state?.openConnect) {
      setConnectType('create');
      setShowConnectModal(true);
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  const handleCopyAddress = (addr) => {
    navigator.clipboard.writeText(addr);
    alert("Wallet address successfully copied to clipboard.");
  };

  const handleCloseConnectModal = () => {
    setShowConnectModal(false);
    dispatch(clearWalletActions());
    setLabel('');
    setKeyOrMnemonic('');
    setAddress('');
  };

  const handleCreateWallet = async () => {
    try {
      await dispatch(createNewWallet({ label, network: 'sepolia' })).unwrap();
    } catch (e) { }
  };

  const handleImportWallet = async () => {
    try {
      await dispatch(importWalletMnemonic({ label, network: 'sepolia', keyOrMnemonic })).unwrap();
      handleCloseConnectModal();
    } catch (e) { }
  };

  const handleConnectWallet = async () => {
    try {
      await dispatch(connectWalletAddress({ label, network: 'sepolia', address })).unwrap();
      handleCloseConnectModal();
    } catch (e) { }
  };

  const handleExportKey = async () => {
    setExportError('');
    setExportedKey('');
    if (!pwdConfirm) return;

    if (user?.twoFactorEnabled && (!twoFactorCode || twoFactorCode.trim().length < 6)) {
      setExportError('Please enter your 6-digit Google 2FA verification code.');
      return;
    }

    try {
      setExportLoading(true);
      const res = await API.post('/wallets/export', {
        walletId: activeWallet.id,
        password: pwdConfirm,
        twoFactorCode: user?.twoFactorEnabled ? twoFactorCode : undefined
      });
      if (res.data.success) {
        setExportedKey(res.data.privateKey);
      }
    } catch (err) {
      setExportError(err.response?.data?.message || err.message || 'Key decryption failed.');
    } finally {
      setExportLoading(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto p-gutter grid grid-cols-12 gap-lg animate-[scan_0.4s_ease-out] font-label-mono text-xs">

      {/* WALLETS INDEX LIST PANEL */}
      <div className="col-span-12 md:col-span-4 space-y-md">
        <div className="flex justify-between items-center pb-xs border-b border-outline-variant/15">
          <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">Vault Nodes</h3>
          <button
            onClick={() => {
              setConnectType('create');
              setShowConnectModal(true);
            }}
            className="material-symbols-outlined text-primary-fixed-dim hover:text-primary transition-colors text-2xl"
          >
            add_box
          </button>
        </div>

        <div className="space-y-sm">
          {wallets.map((w) => {
            const isSelected = activeWallet?.id === w.id;
            return (
              <div
                key={w.id}
                onClick={() => dispatch(setActiveWallet(w))}
                className={`p-md rounded-xl border transition-all cursor-pointer flex justify-between items-center ${isSelected
                    ? 'border-primary-container bg-primary-container/10 text-primary-fixed shadow-[0_0_12px_rgba(0,245,255,0.1)]'
                    : 'border-outline-variant/20 bg-surface-container-low/40 text-on-surface hover:border-outline-variant/40'
                  }`}
              >
                <div>
                  <h4 className="font-bold uppercase tracking-wider">{w.label}</h4>
                  <p className="text-[10px] text-on-surface-variant/60 mt-1 uppercase">
                    {w.address.substring(0, 6)}...{w.address.substring(38)}
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-bold text-sm">{w.balance.toFixed(4)}</span>
                  <span className="text-[9px] text-outline ml-1 uppercase">ETH</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SELECTED WALLET DETAILS CORE */}
      <div className="col-span-12 md:col-span-8">
        {activeWallet ? (
          <div className="glass-panel rounded-xl p-xl flex flex-col gap-lg border border-primary-container/15 relative overflow-hidden">
            <div className="flex justify-between items-center pb-xs border-b border-outline-variant/15">
              <h3 className="font-headline-lg text-lg text-primary uppercase tracking-widest">{activeWallet.label}</h3>
              <span className="px-sm py-1 bg-surface-variant/40 border border-outline-variant/20 rounded uppercase text-[10px]">
                {activeWallet.network}
              </span>
            </div>

            <div className="flex flex-col gap-md">
              <div className="flex flex-col gap-xs">
                <span className="text-outline uppercase text-[10px]">Wallet Public Address</span>
                <div className="bg-surface-container-lowest/50 p-md rounded-lg flex justify-between items-center border border-outline-variant/20 select-text">
                  <span className="font-bold text-xs truncate max-w-[80%]">{activeWallet.address}</span>
                  <button
                    onClick={() => handleCopyAddress(activeWallet.address)}
                    className="material-symbols-outlined text-primary-fixed-dim hover:text-primary text-xl cursor-pointer"
                  >
                    content_copy
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-md py-sm">
                <div className="bg-surface-container/30 border border-outline-variant/10 p-md rounded-xl text-center">
                  <span className="text-outline uppercase text-[9px]">Node Balance</span>
                  <h4 className="text-lg font-bold text-primary-fixed-dim mt-xs">{activeWallet.balance.toFixed(6)} ETH</h4>
                </div>
                <div className="bg-surface-container/30 border border-outline-variant/10 p-md rounded-xl text-center">
                  <span className="text-outline uppercase text-[9px]">Node Type</span>
                  <h4 className="text-lg font-bold mt-xs uppercase">
                    {activeWallet.isWatchOnly ? 'Watch-Only' : 'HD Private Key'}
                  </h4>
                </div>
              </div>

              {/* Secure Private key export utility */}
              {!activeWallet.isWatchOnly && (
                <div className="border-t border-outline-variant/15 pt-md flex justify-end">
                  <button
                    onClick={() => {
                      setPwdConfirm('');
                      setTwoFactorCode('');
                      setExportedKey('');
                      setExportError('');
                      setShowExportModal(true);
                    }}
                    className="border border-error/50 hover:bg-error/10 text-error px-md py-md rounded-lg uppercase tracking-wider font-bold transition-all"
                  >
                    Export Secret Private Key
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="glass-panel rounded-xl p-xl flex flex-col items-center justify-center text-center py-xxl">
            <span className="material-symbols-outlined text-outline-variant text-5xl mb-md">account_balance_wallet</span>
            <p className="text-on-surface-variant/40 uppercase">No active wallet select.</p>
          </div>
        )}
      </div>

      {/* CONNECT VAULT MODAL */}
      {showConnectModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-md">
          <div className="absolute inset-0 bg-surface-dim/80 backdrop-blur-sm" onClick={handleCloseConnectModal}></div>
          <div className="glass-panel w-full max-w-md rounded-xl p-xl relative z-10 shadow-[0_0_50px_rgba(0,245,255,0.15)] flex flex-col gap-lg">

            <div className="flex justify-between items-center border-b border-outline-variant/15 pb-xs">
              <h3 className="font-headline-lg text-base text-primary uppercase">Provision Node</h3>
              <button onClick={handleCloseConnectModal} className="material-symbols-outlined text-on-surface-variant hover:text-primary">close</button>
            </div>

            {/* Modal tabs */}
            <div className="grid grid-cols-3 gap-xs border-b border-outline-variant/10 pb-md">
              {['create', 'import', 'watch'].map(type => (
                <button
                  key={type}
                  onClick={() => {
                    dispatch(clearWalletActions());
                    setConnectType(type);
                  }}
                  className={`py-sm rounded border uppercase font-bold text-[10px] text-center transition-all ${connectType === type
                      ? 'border-primary-container bg-primary-container/10 text-primary-fixed'
                      : 'border-outline-variant/25 hover:border-outline-variant/50 text-on-surface-variant'
                    }`}
                >
                  {type}
                </button>
              ))}
            </div>

            {/* Error messaging */}
            {error && (
              <div className="p-sm text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg">
                {error}
              </div>
            )}

            {/* CREATE SUBSECTION */}
            {connectType === 'create' && (
              <div className="flex flex-col gap-md">
                <div className="flex flex-col gap-xs">
                  <label className="text-[10px] uppercase text-outline">Wallet Custom Label</label>
                  <input
                    className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:border-primary-container focus:ring-0 focus:outline-none transition-all placeholder-outline-variant/40"
                    placeholder="My Fresh Secure Vault"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    type="text"
                  />
                </div>
                {seedPhrase ? (
                  <div className="flex flex-col gap-sm">
                    <span className="text-[9px] uppercase text-secondary-fixed-dim bg-secondary-fixed-dim/10 p-sm border border-secondary-fixed-dim/20 text-center rounded">
                      Seed generated safely. Back this phrase up offline.
                    </span>
                    <div className="p-md bg-surface-container-lowest border border-outline-variant/25 rounded-lg font-bold text-center leading-relaxed">
                      {seedPhrase}
                    </div>
                  </div>
                ) : (
                  <button
                    disabled={actionLoading}
                    onClick={handleCreateWallet}
                    className="w-full bg-primary-container text-surface-dim py-md rounded-lg font-bold uppercase tracking-wider shadow-[0_0_15px_rgba(0,245,255,0.3)] hover:brightness-110 active:scale-95"
                  >
                    {actionLoading ? 'Provisioning...' : 'Generate Mnemonic Node'}
                  </button>
                )}
              </div>
            )}

            {/* IMPORT SUBSECTION */}
            {connectType === 'import' && (
              <div className="flex flex-col gap-md">
                <div className="flex flex-col gap-xs">
                  <label className="text-[10px] uppercase text-outline">Wallet Custom Label</label>
                  <input
                    className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:border-primary-container focus:ring-0 focus:outline-none transition-all placeholder-outline-variant/40"
                    placeholder="My Imported Mnemonic"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    type="text"
                  />
                </div>
                <div className="flex flex-col gap-xs">
                  <label className="text-[10px] uppercase text-outline">BIP-39 Phrase or Hex Key</label>
                  <textarea
                    className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:border-primary-container focus:outline-none focus:ring-0 transition-all placeholder-outline-variant/40"
                    rows="3"
                    placeholder="Paste 12 recovery words or plain private key..."
                    value={keyOrMnemonic}
                    onChange={(e) => setKeyOrMnemonic(e.target.value)}
                  />
                </div>
                <button
                  disabled={actionLoading}
                  onClick={handleImportWallet}
                  className="w-full bg-primary-container text-surface-dim py-md rounded-lg font-bold uppercase tracking-wider"
                >
                  {actionLoading ? 'Syncing Key...' : 'Finalize Import'}
                </button>
              </div>
            )}

            {/* WATCH ONLY SUBSECTION */}
            {connectType === 'watch' && (
              <div className="flex flex-col gap-md">
                <div className="flex flex-col gap-xs">
                  <label className="text-[10px] uppercase text-outline">Wallet Custom Label</label>
                  <input
                    className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:border-primary-container focus:ring-0 focus:outline-none transition-all placeholder-outline-variant/40"
                    placeholder="Watch node"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    type="text"
                  />
                </div>
                <div className="flex flex-col gap-xs">
                  <label className="text-[10px] uppercase text-outline">Wallet Public Key (Address)</label>
                  <input
                    className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:border-primary-container focus:outline-none focus:ring-0 transition-all placeholder-outline-variant/40"
                    placeholder="0x..."
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    type="text"
                  />
                </div>
                <button
                  disabled={actionLoading}
                  onClick={handleConnectWallet}
                  className="w-full bg-primary-container text-surface-dim py-md rounded-lg font-bold uppercase tracking-wider"
                >
                  {actionLoading ? 'Connecting...' : 'Establish link'}
                </button>
              </div>
            )}

          </div>
        </div>
      )}

      {/* EXPORT SECRET KEY MODAL */}
      {showExportModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-md">
          <div className="absolute inset-0 bg-surface-dim/80 backdrop-blur-sm" onClick={() => setShowExportModal(false)}></div>
          <div className="glass-panel w-full max-w-md rounded-xl p-xl relative z-10 shadow-[0_0_50px_rgba(0,245,255,0.15)] flex flex-col gap-lg">

            <div className="flex justify-between items-center border-b border-outline-variant/15 pb-xs">
              <h3 className="font-headline-lg text-base text-error uppercase">Export Authorization</h3>
              <button onClick={() => setShowExportModal(false)} className="material-symbols-outlined text-on-surface-variant hover:text-primary">close</button>
            </div>

            {exportError && (
              <div className="p-sm text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg">
                {exportError}
              </div>
            )}

            {exportedKey ? (
              <div className="flex flex-col gap-md">
                <span className="text-[9px] uppercase text-error bg-error-container/10 p-sm border border-error/30 text-center rounded font-bold">
                  Warning: Never share private keys. Gives full access to node.
                </span>
                <div className="p-md bg-surface-container-lowest border border-outline-variant/25 rounded-lg select-text font-bold text-center leading-relaxed break-all">
                  {exportedKey}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-md">
                <div className="flex flex-col gap-xs">
                  <label className="text-[10px] uppercase text-outline">Confirm Local Master Key Password</label>
                  <input
                    className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:outline-none focus:ring-0 focus:border-primary-container transition-all"
                    placeholder="••••••••••••"
                    value={pwdConfirm}
                    onChange={(e) => setPwdConfirm(e.target.value)}
                    type="password"
                  />
                </div>

                {user?.twoFactorEnabled && (
                  <div className="flex flex-col gap-xs animate-[scan_0.3s_ease-out]">
                    <label className="text-[10px] uppercase text-outline text-primary-container font-bold">Google 2FA Verification Code</label>
                    <input
                      className="bg-surface-container-lowest border border-primary-container/40 rounded-xl p-md text-on-surface focus:outline-none focus:ring-0 focus:border-primary-container text-center tracking-[0.4em] font-bold text-lg w-full font-label-mono"
                      maxLength="6"
                      placeholder="000000"
                      value={twoFactorCode}
                      onChange={(e) => setTwoFactorCode(e.target.value)}
                      type="text"
                    />
                  </div>
                )}

                <button
                  disabled={exportLoading || !pwdConfirm || (user?.twoFactorEnabled && twoFactorCode.length < 6)}
                  onClick={handleExportKey}
                  className="w-full bg-error text-white py-md rounded-lg font-bold uppercase tracking-wider disabled:opacity-40 transition-all"
                >
                  {exportLoading ? 'Decrypting...' : 'Authorize Decrypt'}
                </button>
              </div>
            )}

          </div>
        </div>
      )}

    </div>
  );
}
