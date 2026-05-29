import React from 'react';
import { Link } from 'react-router-dom';

export default function LandingPage() {
  return (
    <div className="relative min-h-screen bg-transparent overflow-hidden flex flex-col items-center justify-center p-gutter select-none mesh-gradient">

      {/* Floating atmospheric shards */}
      <div className="shard w-32 h-64 top-10 left-[10%]" style={{ animationDuration: '25s', filter: 'blur(4px)' }}></div>
      <div className="shard w-48 h-32 bottom-20 right-[5%]" style={{ animationDuration: '35s', filter: 'blur(8px)' }}></div>

      {/* Main branding core */}
      <main className="relative z-10 w-full max-w-4xl text-center flex flex-col items-center gap-xl">
        <header className="space-y-sm">
          <h1 className="font-display-lg text-4xl md:text-6xl font-bold text-primary-container tracking-tighter drop-shadow-[0_0_15px_rgba(0,245,255,0.45)] uppercase">
            NEON_WALLET
          </h1>
          <p className="font-label-mono text-xs md:text-sm text-on-surface-variant uppercase tracking-[0.3em]">
            Protocol Encryption Ledger Layer
          </p>
        </header>

        {/* Bento grid panel intro */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-lg w-full mt-lg">
          <div className="glass-panel p-lg rounded-xl border-primary-container/10 flex flex-col gap-sm hover:border-primary-container/30 transition-all duration-300">
            <span className="material-symbols-outlined text-primary-fixed-dim text-4xl">security</span>
            <h3 className="font-headline-lg text-base text-primary uppercase font-bold">Quantum Secure</h3>
            <p className="text-on-surface-variant text-xs leading-relaxed font-body-md">
              Encrypted private key architecture using AES-256-GCM combined with secure Speakeasy 2FA credentials rotation.
            </p>
          </div>
          <div className="glass-panel p-lg rounded-xl border-primary-container/10 flex flex-col gap-sm hover:border-primary-container/30 transition-all duration-300">
            <span className="material-symbols-outlined text-secondary-fixed-dim text-4xl">change_history</span>
            <h3 className="font-headline-lg text-base text-secondary uppercase font-bold">Multi-Chain</h3>
            <p className="text-on-surface-variant text-xs leading-relaxed font-body-md">
              Full Ethereum network provisioning initially backed by Ethereum Sepolia testnets with local sandbox ledger simulation.
            </p>
          </div>
          <div className="glass-panel p-lg rounded-xl border-primary-container/10 flex flex-col gap-sm hover:border-primary-container/30 transition-all duration-300">
            <span className="material-symbols-outlined text-tertiary-fixed-dim text-4xl">monitoring</span>
            <h3 className="font-headline-lg text-base text-tertiary uppercase font-bold">Advanced Analytics</h3>
            <p className="text-on-surface-variant text-xs leading-relaxed font-body-md">
              On-chain smart money whale logging scans, validator slot audits, and live gas trackers running on WebSockets.
            </p>
          </div>
        </section>

        {/* Enter Vault CTA */}
        <div className="flex flex-col md:flex-row gap-md mt-xl w-full max-w-md">
          <Link
            to="/login"
            className="flex-1 bg-primary-container text-surface-dim font-label-mono text-sm font-bold py-md rounded-lg text-center hover:shadow-[0_0_20px_rgba(0,245,255,0.4)] active:scale-95 transition-all duration-300 uppercase tracking-wider border border-primary-container"
          >
            Access Vault
          </Link>
          <Link
            to="/onboarding"
            className="flex-1 border border-primary-container/40 text-primary-container font-label-mono text-sm font-bold py-md rounded-lg text-center hover:bg-primary-container/10 active:scale-95 transition-all duration-300 uppercase tracking-wider"
          >
            Create Vault Node
          </Link>
        </div>
      </main>
    </div>
  );
}
