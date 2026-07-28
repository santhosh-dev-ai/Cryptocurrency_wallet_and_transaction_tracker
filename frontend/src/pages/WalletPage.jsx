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

  // Mnemonic Export States
  const [showMnemonicModal, setShowMnemonicModal] = useState(false);
  const [mnemonicPwdConfirm, setMnemonicPwdConfirm] = useState('');
  const [mnemonicTwoFactorCode, setMnemonicTwoFactorCode] = useState('');
  const [exportedMnemonic, setExportedMnemonic] = useState('');
  const [mnemonicExportError, setMnemonicExportError] = useState('');
  const [mnemonicExportLoading, setMnemonicExportLoading] = useState(false);

  // Delete States
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePwdConfirm, setDeletePwdConfirm] = useState('');
  const [deleteTwoFactorCode, setDeleteTwoFactorCode] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Rename inline States
  const [isEditingLabel, setIsEditingLabel] = useState(false);
  const [editLabelText, setEditLabelText] = useState('');

  // Toast State
  const [toastMessage, setToastMessage] = useState('');

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage('');
    }, 3000);
  };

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
    showToast("Wallet address successfully copied to clipboard.");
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

  const handleRename = async () => {
    if (!editLabelText || editLabelText.trim().length === 0 || editLabelText.trim().length > 30) {
      showToast("Label must be between 1 and 30 characters.");
      return;
    }
    try {
      const res = await API.patch(`/wallets/${activeWallet.id}/rename`, { label: editLabelText });
      if (res.data.success) {
        setIsEditingLabel(false);
        dispatch(fetchWallets());
        showToast("Wallet renamed successfully!");
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message || "Failed to rename wallet.");
    }
  };

  const handleSetPrimary = async () => {
    try {
      const res = await API.patch(`/wallets/${activeWallet.id}/default`);
      if (res.data.success) {
        dispatch(fetchWallets());
        showToast("Primary wallet updated successfully!");
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message || "Failed to set primary wallet.");
    }
  };

  const handleExportKey = async () => {
    setExportError('');
    setExportedKey('');
    if (!pwdConfirm) return;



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

  const handleExportMnemonic = async () => {
    setMnemonicExportError('');
    setExportedMnemonic('');
    if (!mnemonicPwdConfirm) return;



    try {
      setMnemonicExportLoading(true);
      const res = await API.post('/wallets/export-mnemonic', {
        walletId: activeWallet.id,
        password: mnemonicPwdConfirm,
        twoFactorCode: user?.twoFactorEnabled ? mnemonicTwoFactorCode : undefined
      });
      if (res.data.success) {
        setExportedMnemonic(res.data.mnemonic);
      }
    } catch (err) {
      setMnemonicExportError(err.response?.data?.message || err.message || 'Mnemonic decryption failed.');
    } finally {
      setMnemonicExportLoading(false);
    }
  };

  const handleDeleteWallet = async () => {
    setDeleteError('');
    if (!deletePwdConfirm) return;
    if (deleteConfirmText !== 'DELETE') {
      setDeleteError('Please type "DELETE" to confirm.');
      return;
    }



    try {
      setDeleteLoading(true);
      const res = await API.post(`/wallets/${activeWallet.id}/delete`, {
        password: deletePwdConfirm,
        twoFactorCode: user?.twoFactorEnabled ? deleteTwoFactorCode : undefined
      });
      if (res.data.success) {
        setShowDeleteModal(false);
        setDeletePwdConfirm('');
        setDeleteTwoFactorCode('');
        setDeleteConfirmText('');
        dispatch(setActiveWallet(null));
        dispatch(fetchWallets());
        showToast("Wallet deleted successfully.");
      }
    } catch (err) {
      setDeleteError(err.response?.data?.message || err.message || 'Deletion failed.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const downloadTxtFile = (filename, text) => {
    const element = document.createElement("a");
    const file = new Blob([text], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = filename;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="w-full p-gutter grid grid-cols-12 gap-lg animate-[scan_0.4s_ease-out] font-label-mono text-xs">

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
                  <div className="flex items-center gap-xs">
                    <h4 className="font-bold uppercase tracking-wider truncate max-w-[120px]">{w.label}</h4>
                    {w.isDefault && (
                      <span className="text-[8px] bg-primary-container/20 text-primary-container px-xs py-0.5 rounded border border-primary-container/30 uppercase font-bold">
                        Primary
                      </span>
                    )}
                  </div>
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
              {isEditingLabel ? (
                <div className="flex items-center gap-sm">
                  <input
                    type="text"
                    value={editLabelText}
                    onChange={(e) => setEditLabelText(e.target.value)}
                    className="bg-surface-container-lowest border border-primary-container rounded px-sm py-xs font-label-mono text-sm text-on-surface focus:outline-none"
                    maxLength="30"
                  />
                  <button onClick={handleRename} className="material-symbols-outlined text-success hover:text-success/80 text-lg">check</button>
                  <button onClick={() => setIsEditingLabel(false)} className="material-symbols-outlined text-error hover:text-error/80 text-lg">close</button>
                </div>
              ) : (
                <div className="flex items-center gap-xs">
                  <h3 className="font-headline-lg text-lg text-primary uppercase tracking-widest">{activeWallet.label}</h3>
                  <button
                    onClick={() => {
                      setEditLabelText(activeWallet.label);
                      setIsEditingLabel(true);
                    }}
                    className="material-symbols-outlined text-on-surface-variant/60 hover:text-primary text-base cursor-pointer"
                  >
                    edit
                  </button>
                  {activeWallet.isDefault && (
                    <span className="text-[8px] bg-primary-container/20 text-primary-container px-sm py-0.5 rounded border border-primary-container/30 uppercase font-bold ml-sm">
                      Primary Vault
                    </span>
                  )}
                </div>
              )}
              <div className="flex items-center gap-sm">
                {!activeWallet.isDefault && (
                  <button
                    onClick={handleSetPrimary}
                    className="text-[9px] border border-primary-container/35 text-primary-container bg-primary-container/5 px-sm py-1 rounded hover:bg-primary-container/20 font-bold uppercase transition-all"
                  >
                    Set Primary
                  </button>
                )}
                <span className="px-sm py-1 bg-surface-variant/40 border border-outline-variant/20 rounded uppercase text-[10px]">
                  {activeWallet.network}
                </span>
              </div>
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
                <div className="bg-surface-container/30 border border-outline-variant/10 p-md rounded-xl text-center">
                  <span className="text-outline uppercase text-[9px]">Creation Date</span>
                  <h4 className="text-xs font-bold mt-xs uppercase">
                    {activeWallet.createdAt ? new Date(activeWallet.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'N/A'}
                  </h4>
                </div>
                <div className="bg-surface-container/30 border border-outline-variant/10 p-md rounded-xl text-center">
                  <span className="text-outline uppercase text-[9px]">Status</span>
                  <h4 className="text-lg font-bold text-success mt-xs uppercase">
                    Synced
                  </h4>
                </div>
              </div>

              {/* Secrets and Deletion Actions */}
              <div className="border-t border-outline-variant/15 pt-md flex justify-between gap-sm flex-wrap items-center">
                <div>
                  {!activeWallet.isDefault && wallets.length > 1 && (
                    <button
                      onClick={() => {
                        setDeletePwdConfirm('');
                        setDeleteTwoFactorCode('');
                        setDeleteConfirmText('');
                        setDeleteError('');
                        setShowDeleteModal(true);
                      }}
                      className="border border-error/50 hover:bg-error/10 text-error px-md py-md rounded-lg uppercase tracking-wider font-bold transition-all"
                    >
                      Delete Node
                    </button>
                  )}
                </div>
                <div className="flex gap-sm">
                  {!activeWallet.isWatchOnly && (
                    <>
                      <button
                        onClick={() => {
                          setMnemonicPwdConfirm('');
                          setMnemonicTwoFactorCode('');
                          setExportedMnemonic('');
                          setMnemonicExportError('');
                          setShowMnemonicModal(true);
                        }}
                        className="border border-secondary-fixed/50 hover:bg-secondary-fixed/10 text-secondary-fixed px-md py-md rounded-lg uppercase tracking-wider font-bold transition-all"
                      >
                        Export Seed Phrase
                      </button>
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
                        Export Private Key
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="glass-panel rounded-xl p-xl flex flex-col items-center justify-center text-center py-xxl">
            <span className="material-symbols-outlined text-outline-variant text-5xl mb-md">account_balance_wallet</span>
            <p className="text-on-surface-variant/40 uppercase">No active wallet selected.</p>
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
                      Seed phrase generated safely. Write it down offline.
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
                    placeholder="My Imported Vault"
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
                    placeholder="Paste 12/24 recovery words or plain private key..."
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
                <button
                  onClick={() => downloadTxtFile(`private-key-${activeWallet.address.substring(0, 8)}.txt`, exportedKey)}
                  className="w-full bg-primary-container text-surface-dim py-md rounded-lg font-bold uppercase tracking-wider"
                >
                  Download Private Key File
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-md">
                <div className="flex flex-col gap-xs">
                  <label className="text-[10px] uppercase text-outline">Confirm Local Password</label>
                  <input
                    className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:outline-none focus:ring-0 focus:border-primary-container transition-all"
                    placeholder="••••••••••••"
                    value={pwdConfirm}
                    onChange={(e) => setPwdConfirm(e.target.value)}
                    type="password"
                  />
                </div>

                <button
                  disabled={exportLoading || !pwdConfirm}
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

      {/* EXPORT SEED PHRASE MODAL */}
      {showMnemonicModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-md">
          <div className="absolute inset-0 bg-surface-dim/80 backdrop-blur-sm" onClick={() => setShowMnemonicModal(false)}></div>
          <div className="glass-panel w-full max-w-md rounded-xl p-xl relative z-10 shadow-[0_0_50px_rgba(0,245,255,0.15)] flex flex-col gap-lg">

            <div className="flex justify-between items-center border-b border-outline-variant/15 pb-xs">
              <h3 className="font-headline-lg text-base text-secondary-fixed uppercase">Export Seed Phrase</h3>
              <button onClick={() => setShowMnemonicModal(false)} className="material-symbols-outlined text-on-surface-variant hover:text-primary">close</button>
            </div>

            {mnemonicExportError && (
              <div className="p-sm text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg">
                {mnemonicExportError}
              </div>
            )}

            {exportedMnemonic ? (
              <div className="flex flex-col gap-md">
                <span className="text-[9px] uppercase text-error bg-error-container/10 p-sm border border-error/30 text-center rounded font-bold">
                  Warning: The recovery phrase is the master key to your funds. Keep it offline in a secure place.
                </span>
                <div className="p-md bg-surface-container-lowest border border-outline-variant/25 rounded-lg select-text font-bold text-center leading-relaxed">
                  {exportedMnemonic}
                </div>
                <button
                  onClick={() => downloadTxtFile(`seed-phrase-${activeWallet.address.substring(0, 8)}.txt`, exportedMnemonic)}
                  className="w-full bg-primary-container text-surface-dim py-md rounded-lg font-bold uppercase tracking-wider"
                >
                  Download Seed Phrase File
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-md">
                <div className="flex flex-col gap-xs">
                  <label className="text-[10px] uppercase text-outline">Confirm Local Password</label>
                  <input
                    className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:outline-none focus:ring-0 focus:border-primary-container transition-all"
                    placeholder="••••••••••••"
                    value={mnemonicPwdConfirm}
                    onChange={(e) => setMnemonicPwdConfirm(e.target.value)}
                    type="password"
                  />
                </div>

                <button
                  disabled={mnemonicExportLoading || !mnemonicPwdConfirm}
                  onClick={handleExportMnemonic}
                  className="w-full bg-secondary-fixed text-surface-dim py-md rounded-lg font-bold uppercase tracking-wider disabled:opacity-40 transition-all"
                >
                  {mnemonicExportLoading ? 'Decrypting...' : 'Authorize Decrypt'}
                </button>
              </div>
            )}

          </div>
        </div>
      )}

      {/* DELETE WALLET MODAL */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-md">
          <div className="absolute inset-0 bg-surface-dim/80 backdrop-blur-sm" onClick={() => setShowDeleteModal(false)}></div>
          <div className="glass-panel w-full max-w-md rounded-xl p-xl relative z-10 shadow-[0_0_50px_rgba(255,51,102,0.15)] border border-error/20 flex flex-col gap-lg">

            <div className="flex justify-between items-center border-b border-outline-variant/15 pb-xs">
              <h3 className="font-headline-lg text-base text-error uppercase">Confirm Node Deletion</h3>
              <button onClick={() => setShowDeleteModal(false)} className="material-symbols-outlined text-on-surface-variant hover:text-primary">close</button>
            </div>

            {deleteError && (
              <div className="p-sm text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg">
                {deleteError}
              </div>
            )}

            <div className="flex flex-col gap-md">
              <div className="bg-error/5 border border-error/25 p-md rounded-lg space-y-xs font-label-mono text-[10px] text-error/85 uppercase leading-normal">
                <p><strong>Warning:</strong> This removes the wallet only from CryptoVault.</p>
                <p>The blockchain wallet itself and its on-chain balance are NOT deleted.</p>
                <p>You can recover this node later using the recovery seed phrase or private key.</p>
              </div>

              <div className="flex flex-col gap-xs">
                <label className="text-[10px] uppercase text-outline">Confirm Local Password</label>
                <input
                  className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:outline-none focus:ring-0 focus:border-primary-container transition-all"
                  placeholder="••••••••••••"
                  value={deletePwdConfirm}
                  onChange={(e) => setDeletePwdConfirm(e.target.value)}
                  type="password"
                />
              </div>

              <div className="flex flex-col gap-xs">
                <label className="text-[10px] uppercase text-error font-bold font-label-mono">Type "DELETE" to confirm</label>
                <input
                  className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-md text-on-surface focus:outline-none focus:ring-0 focus:border-primary-container font-bold text-center tracking-wider"
                  placeholder="DELETE"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  type="text"
                />
              </div>

              <button
                disabled={deleteLoading || !deletePwdConfirm || deleteConfirmText !== 'DELETE'}
                onClick={handleDeleteWallet}
                className="w-full bg-error text-white py-md rounded-lg font-bold uppercase tracking-wider disabled:opacity-40 transition-all shadow-[0_0_15px_rgba(255,51,102,0.2)] hover:bg-error/85"
              >
                {deleteLoading ? 'Processing Deletion...' : 'Permanently Delete Node'}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* FLOATING TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="fixed bottom-4 right-4 z-[200] p-md bg-surface-dim border border-primary-container rounded-lg shadow-[0_0_15px_rgba(0,245,255,0.4)] animate-[scan_0.2s_ease-out] font-label-mono text-xs text-primary-container uppercase font-bold flex items-center gap-sm">
          <span className="material-symbols-outlined text-[16px] animate-pulse">info</span>
          {toastMessage}
        </div>
      )}

    </div>
  );
}
