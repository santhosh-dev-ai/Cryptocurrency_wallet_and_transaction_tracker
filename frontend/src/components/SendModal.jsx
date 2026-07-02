import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { executeTransfer, fetchGasEstimates, fetchWallets } from '../store/walletSlice';

export default function SendModal({ isOpen, onClose }) {
  const dispatch = useDispatch();
  const { wallets, gasEstimates, actionLoading, error } = useSelector((state) => state.wallet);
  const { user } = useSelector((state) => state.auth);
  
  const [senderWalletId, setSenderWalletId] = useState('');
  const [recipientAddress, setRecipientAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [gasSpeed, setGasSpeed] = useState('standard');
  const [showBroadcasting, setShowBroadcasting] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [showOTPStep, setShowOTPStep] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');

  useEffect(() => {
    if (isOpen) {
      dispatch(fetchGasEstimates());
      if (wallets.length > 0) {
        // Filter out watch-only wallets for sending
        const activeSenders = wallets.filter(w => !w.isWatchOnly);
        if (activeSenders.length > 0) {
          setSenderWalletId(activeSenders[0].id);
        }
      }
      // Reset inputs
      setRecipientAddress('');
      setAmount('');
      setValidationError('');
      setShowBroadcasting(false);
      setShowOTPStep(false);
      setTwoFactorCode('');
    }
  }, [isOpen, wallets, dispatch]);

  if (!isOpen) return null;

  const activeWallet = wallets.find(w => w.id === senderWalletId);
  const activeSenders = wallets.filter(w => !w.isWatchOnly);

  const handleMaxClick = () => {
    if (activeWallet) {
      // Reserve 0.005 ETH for gas
      const maxVal = Math.max(0, activeWallet.balance - 0.005);
      setAmount(maxVal.toString());
    }
  };

  const handleConfirm = async () => {
    setValidationError('');
    
    if (!senderWalletId) {
      setValidationError('Please select a signing wallet.');
      return;
    }
    if (!recipientAddress || recipientAddress.trim().length < 20) {
      setValidationError('Please provide a valid Ethereum destination address.');
      return;
    }
    if (!amount || parseFloat(amount) <= 0) {
      setValidationError('Please enter a positive value amount.');
      return;
    }
    if (activeWallet && parseFloat(amount) > activeWallet.balance) {
      setValidationError('Insufficient balance to cover transaction amount.');
      return;
    }

    if (user?.twoFactorEnabled && !showOTPStep) {
      setShowOTPStep(true);
      return;
    }

    if (showOTPStep) {
      if (!twoFactorCode || twoFactorCode.trim().length < 6) {
        setValidationError('Please enter your 6-digit Google 2FA verification code.');
        return;
      }
    }

    try {
      setShowBroadcasting(true);
      
      const res = await dispatch(executeTransfer({
        senderWalletId,
        recipientAddress,
        amount,
        gasSpeed,
        twoFactorCode: user?.twoFactorEnabled ? twoFactorCode : undefined
      })).unwrap();

      // Dispatch Transaction Confirmation Notification
      window.dispatchEvent(new CustomEvent('app_notification', {
        detail: {
          message: `✔️ TRANSACTION CONFIRMED: Sent ${amount} ETH to recipient node ${recipientAddress.substring(0, 10)}...`,
          type: 'success'
        }
      }));

      // Trigger wallets list reload to sync balances
      dispatch(fetchWallets());

      // Delayed close on successful mock confirmations
      setTimeout(() => {
        onClose();
      }, 2500);
    } catch (err) {
      setShowBroadcasting(false);
      const errMsg = err.message || err || 'Transaction execution failed.';
      setValidationError(errMsg);
      
      // Dispatch Transaction Failed Notification
      window.dispatchEvent(new CustomEvent('app_notification', {
        detail: {
          message: `❌ TRANSACTION FAILED: Transfer of ${amount} ETH to ${recipientAddress.substring(0, 10)}... failed. Reason: ${errMsg}`,
          type: 'danger'
        }
      }));
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-md">
      {/* Backdrop blur */}
      <div className="absolute inset-0 bg-surface-dim/80 backdrop-blur-sm" onClick={onClose}></div>
      
      <div className="glass-panel w-full max-w-md rounded-xl p-xl relative z-10 shadow-[0_0_50px_rgba(0,245,255,0.15)] overflow-hidden">
        
        {/* Success Broadcaster Overlay State */}
        {showBroadcasting && (
          <div className="absolute inset-0 bg-surface-dim/95 z-20 flex flex-col items-center justify-center gap-xl text-center p-xl">
            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-primary-container to-primary-fixed flex items-center justify-center shadow-[0_0_35px_rgba(0,245,255,0.5)] animate-bounce">
              <span className="material-symbols-outlined text-4xl text-surface-dim">currency_bitcoin</span>
            </div>
            <div>
              <h4 className="font-headline-lg text-lg text-primary-fixed-dim mb-xs uppercase tracking-widest">Broadcasting Node...</h4>
              <p className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-widest">Syncing with Beacon Chain</p>
            </div>
            <div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
              <div className="h-full bg-primary-container w-full animate-[scan_2s_infinite_linear]"></div>
            </div>
          </div>
        )}

        <div className="flex justify-between items-center mb-xl border-b border-outline-variant/15 pb-xs">
          <h3 className="font-headline-lg text-lg text-on-surface uppercase tracking-wider">Initiate Transfer</h3>
          <button className="text-on-surface-variant hover:text-primary-fixed transition-colors" onClick={onClose}>
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="flex flex-col gap-lg">
          {/* Validation/Error alerts */}
          {(validationError || error) && (
            <div className="p-sm text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg">
              {validationError || error}
            </div>
          )}

          {showOTPStep ? (
            <div className="flex flex-col gap-lg animate-[scan_0.3s_ease-out]">
              <div className="text-center space-y-sm py-xs">
                <span className="material-symbols-outlined text-primary-container text-[48px] drop-shadow-[0_0_8px_rgba(0,245,255,0.3)]">security</span>
                <h4 className="font-bold text-on-surface uppercase tracking-wider text-sm">Google 2FA Challenge</h4>
                <p className="font-label-mono text-[10px] text-on-surface-variant/80">
                  Authorize the transfer of <span className="text-primary font-bold">{amount} ETH</span> to:
                </p>
                <div className="bg-surface-container-lowest/50 p-xs rounded font-label-mono text-[9px] text-primary truncate max-w-full text-center select-all border border-outline-variant/10">
                  {recipientAddress}
                </div>
              </div>
              <div className="flex flex-col gap-xs">
                <label className="font-label-mono text-[10px] text-primary-container uppercase tracking-wider font-bold">Verification Code</label>
                <input
                  className="bg-surface-container-lowest border border-primary-container/40 rounded-xl p-md text-on-surface focus:outline-none focus:ring-0 focus:border-primary-container text-center tracking-[0.4em] font-bold text-lg w-full font-label-mono focus:shadow-[0_0_15px_rgba(0,245,255,0.15)]"
                  maxLength="6"
                  placeholder="000000"
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  type="text"
                />
              </div>
              <div className="flex gap-md mt-sm">
                <button
                  onClick={() => setShowOTPStep(false)}
                  className="w-1/2 border border-outline-variant/25 hover:border-outline-variant/50 text-on-surface py-md rounded-xl font-bold uppercase text-[10px] font-label-mono transition-all"
                >
                  Cancel
                </button>
                <button
                  disabled={twoFactorCode.length < 6 || actionLoading}
                  onClick={handleConfirm}
                  className="w-1/2 bg-primary-container text-surface-dim py-md rounded-xl font-bold uppercase tracking-wider text-[10px] font-label-mono hover:brightness-110 shadow-[0_0_15px_rgba(0,245,255,0.3)] disabled:opacity-40 transition-all"
                >
                  {actionLoading ? 'Broadcasting...' : 'Verify & Send'}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Select Source Wallet */}
              <div className="flex flex-col gap-xs">
                <label className="font-label-mono text-[10px] text-primary-fixed-dim uppercase tracking-wider">Signing Node</label>
                <select
                  className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-md py-sm font-label-mono text-sm text-on-surface focus:border-primary-container focus:ring-0 cursor-pointer w-full"
                  value={senderWalletId}
                  onChange={(e) => setSenderWalletId(e.target.value)}
                >
                  {activeSenders.length === 0 ? (
                    <option value="">No signing wallets. Import one.</option>
                  ) : (
                    activeSenders.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.label} ({w.address.substring(0, 6)}...{w.address.substring(38)}) - {w.balance.toFixed(4)} ETH
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Recipient Address */}
              <div className="flex flex-col gap-xs">
                <label className="font-label-mono text-[10px] text-primary-fixed-dim uppercase tracking-wider">Recipient Node Address</label>
                <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-md py-sm flex items-center focus-within:border-primary-container transition-colors">
                  <input
                    className="bg-transparent border-none focus:ring-0 w-full font-label-mono text-sm text-on-surface focus:outline-none placeholder-outline-variant/50"
                    placeholder="0x... or ENS domain"
                    value={recipientAddress}
                    onChange={(e) => setRecipientAddress(e.target.value)}
                    type="text"
                  />
                  <span className="material-symbols-outlined text-outline-variant text-lg cursor-pointer hover:text-primary-container">qr_code_scanner</span>
                </div>
              </div>

              {/* Transfer Amount */}
              <div className="flex flex-col gap-xs">
                <label className="font-label-mono text-[10px] text-primary-fixed-dim uppercase tracking-wider">Payload Quantity</label>
                <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-md py-sm flex items-center focus-within:border-primary-container transition-colors">
                  <input
                    className="bg-transparent border-none focus:ring-0 w-full font-label-mono text-lg text-on-surface focus:outline-none placeholder-outline-variant/50"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    step="0.01"
                    min="0"
                    type="number"
                  />
                  <div className="flex items-center gap-xs text-on-surface-variant font-label-mono text-xs uppercase tracking-wider">
                    ETH
                  </div>
                </div>
                {activeWallet && (
                  <div className="flex justify-between text-[10px] font-label-mono text-on-surface-variant mt-1 px-xs">
                    <span>Available: {activeWallet.balance.toFixed(4)} ETH</span>
                    <span className="text-primary-container cursor-pointer hover:underline" onClick={handleMaxClick}>MAX_CAP</span>
                  </div>
                )}
              </div>

              {/* Gas Speed selections */}
              <div className="flex flex-col gap-xs">
                <label className="font-label-mono text-[10px] text-primary-fixed-dim uppercase tracking-wider">Network Congestion Bypass (Fee Speed)</label>
                <div className="grid grid-cols-3 gap-sm">
                  {['slow', 'standard', 'fast'].map((speed) => {
                    const isSelected = gasSpeed === speed;
                    const cost = gasEstimates ? (21000 * gasEstimates[speed] * 1e-9 * 3800).toFixed(2) : '0.05';
                    
                    return (
                      <button
                        key={speed}
                        onClick={() => setGasSpeed(speed)}
                        className={`p-sm border rounded-lg flex flex-col items-center justify-center font-label-mono transition-all ${
                          isSelected 
                            ? 'border-primary-container bg-primary-container/10 text-primary-fixed shadow-[0_0_10px_rgba(0,245,255,0.15)]'
                            : 'border-outline-variant/20 bg-surface-container-low/40 text-on-surface-variant hover:border-outline-variant/50'
                        }`}
                      >
                        <span className="text-xs uppercase font-bold">{speed}</span>
                        <span className="text-[9px] opacity-75 mt-1">${cost}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Trigger Send */}
              <button 
                disabled={actionLoading || activeSenders.length === 0}
                onClick={handleConfirm}
                className="mt-md w-full bg-primary-container text-surface-dim py-md rounded-xl font-headline-lg text-sm font-bold tracking-widest hover:brightness-110 active:scale-95 transition-all shadow-[0_10px_20px_rgba(0,245,255,0.2)] uppercase disabled:opacity-40 animate-[scan_0.3s_ease-out]"
              >
                {actionLoading ? 'Broadcasting Node...' : 'Confirm Transaction'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
