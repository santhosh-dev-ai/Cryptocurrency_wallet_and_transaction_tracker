import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';

export default function SideNavBar({ onOpenConnectModal }) {
  const { user } = useSelector((state) => state.auth);
  
  const linkClasses = ({ isActive }) => 
    `flex items-center gap-md p-md rounded-lg transition-all duration-300 ${
      isActive 
        ? 'bg-primary-container/10 text-primary-fixed shadow-[inset_0_0_12px_rgba(0,245,255,0.25)] border-l-4 border-primary-container' 
        : 'text-on-surface-variant/70 hover:bg-surface-variant/40 hover:translate-x-1 group active:scale-95'
    }`;

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 z-40 bg-surface-container-low/60 backdrop-blur-md border-r border-outline-variant/20 shadow-2xl flex flex-col py-xl px-md gap-sm pt-24 overflow-y-auto scrollbar-thin scrollbar-thumb-outline-variant/20 scrollbar-track-transparent">
      {/* Node Branding Header */}
      <div className="mb-xl px-md">
        <div className="flex items-center gap-sm">
          <div className="w-2.5 h-2.5 rounded-full bg-secondary-fixed shadow-[0_0_8px_rgba(0,230,57,0.5)] animate-pulse"></div>
          <h2 className="font-headline-lg text-lg text-primary-container leading-none">CYBER_SHELL</h2>
        </div>
        <p className="font-label-mono text-[10px] text-on-surface-variant/60 mt-1 uppercase tracking-wider">
          Verified Node: 0x{user?.id ? user.id.substring(0, 6) : '82...F2'}
        </p>
      </div>

      {/* Main sidebar routes */}
      <nav className="flex-1 space-y-2">
        <NavLink to="/" className={linkClasses} end>
          <span className="material-symbols-outlined text-xl">dashboard</span>
          <span className="font-label-mono text-xs uppercase tracking-wider">Dashboard</span>
        </NavLink>
        <NavLink to="/wallet" className={linkClasses}>
          <span className="material-symbols-outlined text-xl">account_balance_wallet</span>
          <span className="font-label-mono text-xs uppercase tracking-wider">Wallet</span>
        </NavLink>
        <NavLink to="/history" className={linkClasses}>
          <span className="material-symbols-outlined text-xl">receipt_long</span>
          <span className="font-label-mono text-xs uppercase tracking-wider">History</span>
        </NavLink>
        <NavLink to="/analytics" className={linkClasses}>
          <span className="material-symbols-outlined text-xl">verified_user</span>
          <span className="font-label-mono text-xs uppercase tracking-wider">Analytics</span>
        </NavLink>
        <NavLink to="/news" className={linkClasses}>
          <span className="material-symbols-outlined text-xl">feed</span>
          <span className="font-label-mono text-xs uppercase tracking-wider">News</span>
        </NavLink>
        <NavLink to="/ai-market" className={linkClasses}>
          <span className="material-symbols-outlined text-xl">insights</span>
          <span className="font-label-mono text-xs uppercase tracking-wider">AI Intelligence</span>
        </NavLink>
        <NavLink to="/risk-scanner" className={linkClasses}>
          <span className="material-symbols-outlined text-xl">verified_user</span>
          <span className="font-label-mono text-xs uppercase tracking-wider">Risk Scanner</span>
        </NavLink>
        <NavLink to="/blockchain-intelligence" className={linkClasses}>
          <span className="material-symbols-outlined text-xl">hub</span>
          <span className="font-label-mono text-xs uppercase tracking-wider">Block Intel</span>
        </NavLink>
        <NavLink to="/whale-alerts" className={linkClasses}>
          <span className="material-symbols-outlined text-xl">notifications_active</span>
          <span className="font-label-mono text-xs uppercase tracking-wider">Whale Alerts</span>
        </NavLink>
      </nav>

      {/* Trigger connection options */}
      <button 
        onClick={onOpenConnectModal}
        className="w-full bg-primary-container text-surface-dim font-label-mono text-xs font-bold py-md rounded hover:brightness-110 active:scale-95 transition-all shadow-[0_0_15px_rgba(0,245,255,0.4)] uppercase tracking-wider"
      >
        CONNECT WALLET
      </button>
    </aside>
  );
}
