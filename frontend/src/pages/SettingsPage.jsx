import React, { useState } from 'react';
import { useSelector } from 'react-redux';

export default function SettingsPage() {
  const { user } = useSelector((state) => state.auth);

  // Load from localStorage if present to ensure settings are FULLY FUNCTIONAL and persistent!
  const [selectedNetwork, setSelectedNetwork] = useState(() => localStorage.getItem('cryptovault_selected_network') || 'sepolia');
  const [customRpcUrl, setCustomRpcUrl] = useState(() => localStorage.getItem('cryptovault_rpc_url') || 'https://eth-sepolia.g.alchemy.com/v2/SfzNZKMsRfFu3HNz5uxwz');
  const [gasBuffer, setGasBuffer] = useState(() => parseInt(localStorage.getItem('cryptovault_gas_buffer')) || 15);
  
  const [matrixBackground, setMatrixBackground] = useState(() => localStorage.getItem('cryptovault_matrix_bg') === 'false' ? false : true);
  const [terminalSFX, setTerminalSFX] = useState(() => localStorage.getItem('cryptovault_terminal_sfx') === 'true' ? true : false);
  const [baseCurrency, setBaseCurrency] = useState(() => localStorage.getItem('cryptovault_base_currency') || 'USD');

  const [sessionAutoLock, setSessionAutoLock] = useState(() => parseInt(localStorage.getItem('cryptovault_session_lock')) || 15);
  const [biometricsEnabled, setBiometricsEnabled] = useState(() => localStorage.getItem('cryptovault_biometrics') === 'false' ? false : true);
  const [hideBalancesOnBlur, setHideBalancesOnBlur] = useState(() => localStorage.getItem('cryptovault_hide_balances') === 'true' ? true : false);

  const [whaleThreshold, setWhaleThreshold] = useState(() => parseInt(localStorage.getItem('cryptovault_whale_threshold')) || 50);
  const [gasAlertThreshold, setGasAlertThreshold] = useState(() => parseInt(localStorage.getItem('cryptovault_gas_threshold')) || 15);
  const [depositNotifications, setDepositNotifications] = useState(() => localStorage.getItem('cryptovault_deposit_notify') === 'false' ? false : true);
  const [networkCongestionAlerts, setNetworkCongestionAlerts] = useState(() => localStorage.getItem('cryptovault_congestion_alerts') === 'true' ? true : false);

  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleSaveSettings = (e) => {
    e.preventDefault();
    setSaveSuccess(true);
    
    // Save to localStorage for full application persistency
    localStorage.setItem('cryptovault_selected_network', selectedNetwork);
    localStorage.setItem('cryptovault_rpc_url', customRpcUrl);
    localStorage.setItem('cryptovault_gas_buffer', gasBuffer);
    localStorage.setItem('cryptovault_matrix_bg', matrixBackground);
    localStorage.setItem('cryptovault_terminal_sfx', terminalSFX);
    localStorage.setItem('cryptovault_base_currency', baseCurrency);
    localStorage.setItem('cryptovault_session_lock', sessionAutoLock);
    localStorage.setItem('cryptovault_biometrics', biometricsEnabled);
    localStorage.setItem('cryptovault_hide_balances', hideBalancesOnBlur);
    localStorage.setItem('cryptovault_whale_threshold', whaleThreshold);
    localStorage.setItem('cryptovault_gas_threshold', gasAlertThreshold);
    localStorage.setItem('cryptovault_deposit_notify', depositNotifications);
    localStorage.setItem('cryptovault_congestion_alerts', networkCongestionAlerts);

    // Play simulated SFX if enabled
    if (terminalSFX) {
      try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.setValueAtTime(880, audioCtx.currentTime); // high chime
        gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
      } catch (err) {
        console.warn("AudioContext failed:", err);
      }
    }

    alert("SUCCESS: System configurations successfully secured and written to local device vault storage!");

    setTimeout(() => {
      setSaveSuccess(false);
    }, 2500);
  };

  const handleWipeVault = () => {
    if (confirm("CAUTION! Wiping the Vault will securely delete all encrypted keys and local session states from this device. Are you sure you want to proceed?")) {
      localStorage.clear();
      alert("Vault erased. All cryptographic records successfully purged from local storage.");
      window.location.reload();
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto p-gutter space-y-lg animate-[scan_0.4s_ease-out] font-label-mono text-xs text-on-surface">
      
      {/* Settings Page Header */}
      <div className="pb-xs border-b border-outline-variant/15 flex justify-between items-center">
        <div>
          <h3 className="font-headline-lg text-lg text-primary uppercase tracking-widest">System Configurations</h3>
          <p className="text-on-surface-variant/80 mt-1 uppercase text-[10px]">Tuning parameters, network nodes, and secure storage presets</p>
        </div>
        
        {saveSuccess && (
          <div className="px-md py-xs bg-secondary-container/10 border border-secondary-fixed-dim/30 text-secondary-fixed-dim rounded uppercase tracking-wider animate-[pulse_1s_infinite]">
            SYSTEM PARAMS SECURED
          </div>
        )}
      </div>

      <form onSubmit={handleSaveSettings} className="grid grid-cols-12 gap-lg">
        
        {/* LEFT COLUMN: Networks & Vault Alerts (7 of 12 columns) */}
        <div className="col-span-12 lg:col-span-7 space-y-lg">
          
          {/* Network configurations */}
          <section className="glass-panel rounded-xl p-lg space-y-md border border-primary-container/15">
            <div className="flex items-center gap-xs border-b border-outline-variant/10 pb-xs">
              <span className="material-symbols-outlined text-primary-container text-base">dns</span>
              <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">Node & Network Gateway</h3>
            </div>

            <div className="grid grid-cols-2 gap-md">
              <div className="flex flex-col gap-xs">
                <label className="text-[10px] uppercase text-outline">Network Node</label>
                <select 
                  value={selectedNetwork}
                  onChange={(e) => setSelectedNetwork(e.target.value)}
                  className="w-full h-[48px] px-md bg-surface-container-lowest border border-outline-variant/30 rounded-xl text-on-surface focus:outline-none focus:border-primary-container transition-all cursor-pointer"
                >
                  <option value="sepolia">Ethereum Sepolia Testnet</option>
                  <option value="mainnet">Ethereum Mainnet (Simulated)</option>
                  <option value="amoy">Polygon Amoy Testnet</option>
                  <option value="solana">Solana Devnet</option>
                </select>
              </div>

              <div className="flex flex-col gap-xs">
                <label className="text-[10px] uppercase text-outline">Gas Price Buffer (Delta)</label>
                <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-md flex items-center h-[48px] justify-between">
                  <input 
                    type="range" 
                    min="0" 
                    max="50" 
                    value={gasBuffer}
                    onChange={(e) => setGasBuffer(parseInt(e.target.value))}
                    className="w-[75%] accent-primary-container bg-surface-container h-1 rounded appearance-none cursor-pointer"
                  />
                  <span className="font-bold text-primary-fixed-dim text-xs font-label-mono">+{gasBuffer}%</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-xs">
              <label className="text-[10px] uppercase text-outline">RPC Provider endpoint Gateway</label>
              <input
                className="w-full h-[48px] px-md bg-surface-container-lowest border border-outline-variant/30 rounded-xl text-on-surface focus:outline-none focus:border-primary-container transition-all font-bold text-primary-fixed-dim"
                value={customRpcUrl}
                onChange={(e) => setCustomRpcUrl(e.target.value)}
                type="text"
                placeholder="https://eth-sepolia.g.alchemy.com/v2/your-key"
              />
            </div>
          </section>

          {/* Cryptographic Vault Alerts Section [PROJECT RELATED] */}
          <section className="glass-panel rounded-xl p-lg space-y-md border border-primary-container/15">
            <div className="flex items-center gap-xs border-b border-outline-variant/10 pb-xs">
              <span className="material-symbols-outlined text-primary-container text-base">notifications_active</span>
              <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">Vault Security Alerts</h3>
            </div>

            <div className="flex flex-col gap-xs">
              <label className="text-[10px] uppercase text-outline">Whale Alert Threshold (ETH)</label>
              <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-md flex items-center h-[48px] justify-between">
                <input 
                  type="range" 
                  min="5" 
                  max="500" 
                  step="5"
                  value={whaleThreshold}
                  onChange={(e) => setWhaleThreshold(parseInt(e.target.value))}
                  className="w-[75%] accent-primary-container bg-surface-container h-1 rounded appearance-none cursor-pointer"
                />
                <span className="font-bold text-primary-fixed-dim text-xs font-label-mono">{whaleThreshold} ETH</span>
              </div>
            </div>

            <div className="flex flex-col gap-xs">
              <label className="text-[10px] uppercase text-outline">Gas Price Notification Threshold (Gwei)</label>
              <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-md flex items-center h-[48px] justify-between">
                <input 
                  type="range" 
                  min="5" 
                  max="100" 
                  step="1"
                  value={gasAlertThreshold}
                  onChange={(e) => setGasAlertThreshold(parseInt(e.target.value))}
                  className="w-[75%] accent-primary-container bg-surface-container h-1 rounded appearance-none cursor-pointer"
                />
                <span className="font-bold text-primary-fixed-dim text-xs font-label-mono">{gasAlertThreshold} Gwei</span>
              </div>
            </div>

            {/* Deposit & Withdrawal Alerts Toggle Box */}
            <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-md flex items-center justify-between h-[48px]">
              <div className="flex flex-col justify-center">
                <h4 className="font-bold uppercase tracking-wider text-[10px]">Deposit & Withdrawal Alerts</h4>
                <p className="text-[8px] text-on-surface-variant opacity-70 leading-tight">Receive active system chimes on transaction finalities.</p>
              </div>
              <button
                type="button"
                onClick={() => setDepositNotifications(!depositNotifications)}
                className={`w-10 h-5 rounded-[9999px] p-0.5 transition-all duration-300 flex items-center ${
                  depositNotifications ? 'bg-primary-container' : 'bg-surface-container-high'
                }`}
              >
                <div className={`w-4 h-4 rounded-[9999px] bg-surface-dim shadow transition-all duration-300 ${
                  depositNotifications ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>

            {/* Network Congestion Alerts Toggle Box */}
            <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-md flex items-center justify-between h-[48px]">
              <div className="flex flex-col justify-center">
                <h4 className="font-bold uppercase tracking-wider text-[10px]">Network Congestion Alerts</h4>
                <p className="text-[8px] text-on-surface-variant opacity-70 leading-tight">Alert if Sepolia network gas surges beyond limits.</p>
              </div>
              <button
                type="button"
                onClick={() => setNetworkCongestionAlerts(!networkCongestionAlerts)}
                className={`w-10 h-5 rounded-[9999px] p-0.5 transition-all duration-300 flex items-center ${
                  networkCongestionAlerts ? 'bg-primary-container' : 'bg-surface-container-high'
                }`}
              >
                <div className={`w-4 h-4 rounded-[9999px] bg-surface-dim shadow transition-all duration-300 ${
                  networkCongestionAlerts ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>

            <div className="pt-sm">
              <button
                type="button"
                onClick={handleWipeVault}
                className="w-full h-[48px] flex items-center justify-center rounded-xl bg-error-container/10 border border-error/30 text-error hover:bg-error/20 font-bold uppercase transition-all duration-300 shadow-[0_0_12px_rgba(255,0,127,0.1)] cursor-pointer"
              >
                WIPE DEVICE VAULT STORAGE
              </button>
            </div>
          </section>

        </div>

        {/* RIGHT COLUMN: Security & Visual Interface Presets (5 of 12 columns) */}
        <div className="col-span-12 lg:col-span-5 space-y-lg">
          
          {/* Security and Auto Locks */}
          <section className="glass-panel rounded-xl p-lg space-y-md border border-primary-container/15">
            <div className="flex items-center gap-xs border-b border-outline-variant/10 pb-xs">
              <span className="material-symbols-outlined text-primary-container text-base">shield</span>
              <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">Vault Access Security</h3>
            </div>

            <div className="flex flex-col gap-xs">
              <label className="text-[10px] uppercase text-outline">Session Auto-Lock Timeout</label>
              <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-md flex items-center h-[48px] justify-between">
                <input 
                  type="range" 
                  min="5" 
                  max="60" 
                  step="5"
                  value={sessionAutoLock}
                  onChange={(e) => setSessionAutoLock(parseInt(e.target.value))}
                  className="w-[75%] accent-primary-container bg-surface-container h-1 rounded appearance-none cursor-pointer"
                />
                <span className="font-bold text-primary-fixed-dim text-xs font-label-mono">{sessionAutoLock} MINS</span>
              </div>
            </div>

            {/* Biometric Face Scanning Toggle Box */}
            <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-md flex items-center justify-between h-[48px]">
              <div className="flex flex-col justify-center">
                <h4 className="font-bold uppercase tracking-wider text-[10px]">Biometric camera face scanning</h4>
                <p className="text-[8px] text-on-surface-variant opacity-70 leading-tight">Enable secure camera face scanning on logins.</p>
              </div>
              <button
                type="button"
                onClick={() => setBiometricsEnabled(!biometricsEnabled)}
                className={`w-10 h-5 rounded-[9999px] p-0.5 transition-all duration-300 flex items-center ${
                  biometricsEnabled ? 'bg-primary-container' : 'bg-surface-container-high'
                }`}
              >
                <div className={`w-4 h-4 rounded-[9999px] bg-surface-dim shadow transition-all duration-300 ${
                  biometricsEnabled ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>

            {/* Conceal Balances Toggle Box */}
            <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-md flex items-center justify-between h-[48px]">
              <div className="flex flex-col justify-center">
                <h4 className="font-bold uppercase tracking-wider text-[10px]">Conceal Balances on Defocus</h4>
                <p className="text-[8px] text-on-surface-variant opacity-70 leading-tight">Mask currency sums if browser window is defocused.</p>
              </div>
              <button
                type="button"
                onClick={() => setHideBalancesOnBlur(!hideBalancesOnBlur)}
                className={`w-10 h-5 rounded-[9999px] p-0.5 transition-all duration-300 flex items-center ${
                  hideBalancesOnBlur ? 'bg-primary-container' : 'bg-surface-container-high'
                }`}
              >
                <div className={`w-4 h-4 rounded-[9999px] bg-surface-dim shadow transition-all duration-300 ${
                  hideBalancesOnBlur ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>
          </section>

          {/* Interface options */}
          <section className="glass-panel rounded-xl p-lg space-y-md border border-primary-container/15">
            <div className="flex items-center gap-xs border-b border-outline-variant/10 pb-xs">
              <span className="material-symbols-outlined text-primary-container text-base">display_settings</span>
              <h3 className="font-headline-lg text-sm text-primary-container uppercase tracking-wider">Visual Interface Presets</h3>
            </div>

            {/* Matrix Background Toggle */}
            <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-md flex items-center justify-between h-[48px]">
              <div className="flex flex-col justify-center">
                <h4 className="font-bold uppercase tracking-wider text-[10px]">Matrix Grid Overlay</h4>
                <p className="text-[8px] text-on-surface-variant opacity-70 leading-tight">Toggle interactive laser matrix grid lines.</p>
              </div>
              <button
                type="button"
                onClick={() => setMatrixBackground(!matrixBackground)}
                className={`w-10 h-5 rounded-[9999px] p-0.5 transition-all duration-300 flex items-center ${
                  matrixBackground ? 'bg-primary-container' : 'bg-surface-container-high'
                }`}
              >
                <div className={`w-4 h-4 rounded-[9999px] bg-surface-dim shadow transition-all duration-300 ${
                  matrixBackground ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>

            {/* Sound Effects Toggle */}
            <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-md flex items-center justify-between h-[48px]">
              <div className="flex flex-col justify-center">
                <h4 className="font-bold uppercase tracking-wider text-[10px]">Tactile Audio (SFX)</h4>
                <p className="text-[8px] text-on-surface-variant opacity-70 leading-tight">Play synthetic chime sounds upon secure clicks.</p>
              </div>
              <button
                type="button"
                onClick={() => setTerminalSFX(!terminalSFX)}
                className={`w-10 h-5 rounded-[9999px] p-0.5 transition-all duration-300 flex items-center ${
                  terminalSFX ? 'bg-primary-container' : 'bg-surface-container-high'
                }`}
              >
                <div className={`w-4 h-4 rounded-[9999px] bg-surface-dim shadow transition-all duration-300 ${
                  terminalSFX ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>

            {/* Base Currency Select */}
            <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-xl px-md flex items-center justify-between h-[48px]">
              <div className="flex flex-col justify-center">
                <h4 className="font-bold uppercase tracking-wider text-[10px]">Valuation Base Currency</h4>
                <p className="text-[8px] text-on-surface-variant opacity-70 leading-tight">Convert portfolio balances to base target asset.</p>
              </div>
              <div className="flex gap-sm">
                {['USD', 'EUR', 'BTC', 'ETH'].map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => setBaseCurrency(curr)}
                    className={`px-md py-xs rounded font-label-mono text-[9px] uppercase transition-all ${
                      baseCurrency === curr
                        ? 'bg-primary-container text-surface-dim font-bold shadow-[0_0_8px_rgba(0,245,255,0.2)]'
                        : 'bg-surface-container-high text-on-surface-variant hover:bg-primary-container/20'
                    }`}
                  >
                    {curr}
                  </button>
                ))}
              </div>
            </div>
          </section>

        </div>

        {/* Global Save Button bar */}
        <div className="col-span-12 flex justify-end gap-md pt-sm border-t border-outline-variant/10">
          <button
            type="submit"
            className="h-[48px] px-xl rounded-xl bg-primary-container text-surface-dim font-bold uppercase tracking-wider hover:shadow-[0_0_20px_rgba(0,245,255,0.4)] active:scale-95 transition-all shadow-[0_0_10px_rgba(0,245,255,0.15)] cursor-pointer flex items-center justify-center"
          >
            SECURE SYSTEM PRESETS
          </button>
        </div>

      </form>
      
    </div>
  );
}
