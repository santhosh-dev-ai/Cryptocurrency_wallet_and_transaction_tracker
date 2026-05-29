import React from 'react';

export default function TransactionDetailsModal({ isOpen, onClose, transaction }) {
  if (!isOpen || !transaction) return null;

  let parsedPayload = {};
  try {
    parsedPayload = JSON.parse(transaction.payload || '{}');
  } catch (e) {
    parsedPayload = { raw: transaction.payload };
  }

  // Derived mock slot and epoch height
  const mockSlot = Math.round(1029342 + (transaction.amount * 1000));
  const mockEpoch = Math.round(4920 + (transaction.gasFee * 10000));

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-md">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-surface-dim/80 backdrop-blur-sm" onClick={onClose}></div>

      <div className="glass-panel w-full max-w-2xl rounded-xl p-xl relative z-10 shadow-[0_0_50px_rgba(0,245,255,0.15)] flex flex-col gap-lg max-h-[85vh] overflow-y-auto">
        <div className="flex justify-between items-center border-b border-outline-variant/15 pb-xs">
          <h3 className="font-headline-lg text-lg text-on-surface uppercase tracking-wider">Payload Receipts</h3>
          <button className="text-on-surface-variant hover:text-primary-fixed transition-colors" onClick={onClose}>
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-lg">
          {/* Validator status card */}
          <div className="glass-panel p-lg rounded-xl border-primary-container/20 flex flex-col justify-between">
            <h4 className="font-label-mono text-[10px] uppercase text-primary-fixed-dim mb-md tracking-wider">Validator Status</h4>
            <div className="flex items-center gap-md">
              <div className="w-12 h-12 rounded-xl bg-surface-container flex items-center justify-center border border-outline-variant/20">
                <span className="material-symbols-outlined text-secondary-fixed-dim text-3xl">verified</span>
              </div>
              <div className="font-label-mono">
                <p className="text-xs text-on-surface uppercase font-bold">Finality Reached</p>
                <p className="text-[9px] text-on-surface-variant/70 mt-0.5">Epoch {mockEpoch} • Slot {mockSlot}</p>
              </div>
            </div>
          </div>

          {/* Execution details */}
          <div className="glass-panel p-lg rounded-xl border-primary-container/20 col-span-2 flex flex-col">
            <h4 className="font-label-mono text-[10px] uppercase text-primary-fixed-dim mb-md tracking-wider">Execution Payload</h4>
            <pre className="font-label-mono text-[10px] text-on-surface-variant/90 leading-relaxed break-all bg-surface-container-lowest/50 p-md rounded-lg overflow-x-auto select-text">
              {JSON.stringify(parsedPayload, null, 2)}
            </pre>
          </div>
        </div>

        {/* Ledger Details List */}
        <div className="p-md bg-surface-container/30 border border-outline-variant/25 rounded-xl flex flex-col gap-sm font-label-mono text-xs">
          <div className="flex justify-between items-center py-xs border-b border-outline-variant/10">
            <span className="text-outline uppercase text-[10px]">Transaction Hash</span>
            <span className="text-primary-fixed-dim select-text">{transaction.txHash}</span>
          </div>
          <div className="flex justify-between items-center py-xs border-b border-outline-variant/10">
            <span className="text-outline uppercase text-[10px]">Sender Address</span>
            <span className="text-on-surface select-text">{transaction.sender}</span>
          </div>
          <div className="flex justify-between items-center py-xs border-b border-outline-variant/10">
            <span className="text-outline uppercase text-[10px]">Recipient Address</span>
            <span className="text-on-surface select-text">{transaction.receiver}</span>
          </div>
          <div className="flex justify-between items-center py-xs border-b border-outline-variant/10">
            <span className="text-outline uppercase text-[10px]">Transfer Amount</span>
            <span className="text-secondary-fixed font-bold">{transaction.amount} ETH</span>
          </div>
          <div className="flex justify-between items-center py-xs border-b border-outline-variant/10">
            <span className="text-outline uppercase text-[10px]">Gas Fee Paid</span>
            <span className="text-tertiary-fixed">{transaction.gasFee.toFixed(6)} ETH</span>
          </div>
          <div className="flex justify-between items-center py-xs border-b border-outline-variant/10">
            <span className="text-outline uppercase text-[10px]">Block Timestamp</span>
            <span className="text-on-surface-variant">{new Date(transaction.timestamp).toLocaleString()}</span>
          </div>
          <div className="flex justify-between items-center py-xs">
            <span className="text-outline uppercase text-[10px]">Ledger Network</span>
            <span className="px-sm py-[2px] bg-surface-variant/40 border border-outline-variant/30 text-[10px] rounded uppercase">{transaction.network}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
