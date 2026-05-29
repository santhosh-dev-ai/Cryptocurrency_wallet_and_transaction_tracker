import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchTransactionHistory } from '../store/walletSlice';

export default function HistoryPage() {
  const dispatch = useDispatch();
  const { transactions, totalPages, currentPage, loading } = useSelector((state) => state.wallet);

  const [search, setSearch] = useState('');
  const [network, setNetwork] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const loadHistory = () => {
    dispatch(fetchTransactionHistory({
      network,
      status,
      search,
      page,
      limit: 10
    }));
  };

  useEffect(() => {
    loadHistory();
  }, [network, status, page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadHistory();
  };

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    alert('Copied to clipboard!');
  };

  return (
    <div className="max-w-[1440px] mx-auto p-gutter space-y-lg animate-[scan_0.4s_ease-out] font-label-mono text-xs text-on-surface">
      
      {/* Header */}
      <div className="pb-xs border-b border-outline-variant/15 flex flex-col md:flex-row justify-between items-start md:items-center gap-md">
        <div>
          <h3 className="font-headline-lg text-lg text-primary uppercase tracking-widest">TRANSACTION_HISTORY_LEDGER</h3>
          <p className="text-on-surface-variant/80 mt-1 uppercase text-[10px]">Real-time cryptographic audit of ledger activities</p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="glass-panel p-md rounded-xl flex flex-col md:flex-row gap-md items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="relative flex-grow max-w-md w-full">
          <input
            type="text"
            className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg py-sm pl-md pr-xl text-on-surface focus:outline-none focus:border-primary transition-all placeholder-on-surface-variant/70"
            placeholder="SEARCH BY HASH / ADDRESS..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit" className="material-symbols-outlined absolute right-md top-1/2 -translate-y-1/2 text-primary hover:scale-110 transition-transform">search</button>
        </form>

        <div className="flex gap-sm w-full md:w-auto">
          {/* Network Filter */}
          <select
            value={network}
            onChange={(e) => { setNetwork(e.target.value); setPage(1); }}
            className="bg-surface-container-lowest border border-outline-variant/30 rounded-lg p-sm focus:outline-none focus:border-primary text-on-surface uppercase text-[10px]"
          >
            <option value="">ALL NETWORKS</option>
            <option value="sepolia">SEPOLIA TESTNET</option>
            <option value="mainnet">MAINNET</option>
          </select>

          {/* Status Filter */}
          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            className="bg-surface-container-lowest border border-outline-variant/30 rounded-lg p-sm focus:outline-none focus:border-primary text-on-surface uppercase text-[10px]"
          >
            <option value="">ALL STATUS</option>
            <option value="success">SUCCESS</option>
            <option value="pending">PENDING</option>
            <option value="failed">FAILED</option>
          </select>
        </div>
      </div>

      {/* Table Log */}
      {loading ? (
        <div className="flex flex-col gap-md py-xl items-center justify-center text-center">
          <div className="w-10 h-10 border-2 border-primary-container/20 border-t-primary-container rounded-full animate-spin"></div>
          <p className="text-outline uppercase text-[10px] tracking-wider mt-sm">Decrypting block history logs...</p>
        </div>
      ) : transactions.length === 0 ? (
        <div className="p-xl text-center glass-panel rounded-xl">
          <span className="material-symbols-outlined text-outline text-4xl mb-sm opacity-55">swap_horiz</span>
          <p className="text-on-surface-variant uppercase text-xs">No ledger entries detected matching the parameters.</p>
        </div>
      ) : (
        <div className="glass-panel rounded-xl overflow-hidden border border-outline-variant/15">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low/40 border-b border-outline-variant/15 text-[10px] text-outline uppercase tracking-wider">
                  <th className="p-md">TX_HASH</th>
                  <th className="p-md">DIRECTION</th>
                  <th className="p-md">PARTNER_NODE</th>
                  <th className="p-md">VALUE</th>
                  <th className="p-md">NET</th>
                  <th className="p-md">STATUS</th>
                  <th className="p-md">TIMESTAMP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/10">
                {transactions.map((tx) => {
                  const isOutgoing = tx.type === 'send' || tx.type === 'outgoing';
                  return (
                    <tr key={tx._id || tx.hash} className="hover:bg-surface-variant/5 transition-colors">
                      {/* Hash */}
                      <td className="p-md font-bold text-primary-fixed-dim">
                        <div className="flex items-center gap-xs">
                          <span className="font-mono">{tx.hash.substring(0, 10)}...{tx.hash.substring(tx.hash.length - 8)}</span>
                          <button onClick={() => handleCopy(tx.hash)} className="material-symbols-outlined text-[14px] text-on-surface-variant hover:text-primary transition-colors">content_copy</button>
                        </div>
                      </td>

                      {/* Direction */}
                      <td className="p-md uppercase font-bold">
                        <div className="flex items-center gap-xs">
                          {isOutgoing ? (
                            <span className="flex items-center gap-1 text-error text-[10px]">
                              <span className="material-symbols-outlined text-[14px]">arrow_upward</span> OUTGOING
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-secondary-fixed text-[10px]">
                              <span className="material-symbols-outlined text-[14px]">arrow_downward</span> INCOMING
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Partner Node address */}
                      <td className="p-md text-on-surface-variant font-mono">
                        <div className="flex items-center gap-xs">
                          <span>{isOutgoing ? `${tx.recipientAddress?.substring(0, 8)}...${tx.recipientAddress?.substring(tx.recipientAddress.length - 6)}` : `${tx.senderAddress?.substring(0, 8) || 'External Address'}`}</span>
                          <button onClick={() => handleCopy(isOutgoing ? tx.recipientAddress : tx.senderAddress)} className="material-symbols-outlined text-[14px] text-on-surface-variant hover:text-primary transition-colors">content_copy</button>
                        </div>
                      </td>

                      {/* Value */}
                      <td className={`p-md font-bold text-sm ${isOutgoing ? 'text-error' : 'text-secondary-fixed'}`}>
                        {isOutgoing ? '-' : '+'}{parseFloat(tx.amount).toFixed(6)} ETH
                      </td>

                      {/* Net */}
                      <td className="p-md uppercase text-[10px] text-outline font-bold">
                        {tx.network || 'SEPOLIA'}
                      </td>

                      {/* Status */}
                      <td className="p-md">
                        <div className="flex items-center gap-1 font-bold uppercase text-[9px]">
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            tx.status === 'success' ? 'bg-secondary-fixed glow-green' :
                            tx.status === 'failed' ? 'bg-error glow-red' :
                            'bg-primary-container glow-cyan'
                          }`}></span>
                          <span className={
                            tx.status === 'success' ? 'text-secondary-fixed' :
                            tx.status === 'failed' ? 'text-error' :
                            'text-primary-container'
                          }>{tx.status}</span>
                        </div>
                      </td>

                      {/* Date */}
                      <td className="p-md text-on-surface-variant/80">
                        {new Date(tx.createdAt || tx.timestamp).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="p-md bg-surface-container-low/40 border-t border-outline-variant/15 flex justify-between items-center text-[10px] uppercase font-bold text-on-surface-variant">
              <button
                disabled={page <= 1}
                onClick={() => setPage(prev => Math.max(prev - 1, 1))}
                className="px-sm py-xs border border-outline-variant/30 rounded-lg bg-surface-container-lowest hover:border-primary disabled:opacity-40 transition-colors uppercase"
              >
                Previous
              </button>
              <span>Page {currentPage} of {totalPages}</span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(prev => Math.min(prev + 1, totalPages))}
                className="px-sm py-xs border border-outline-variant/30 rounded-lg bg-surface-container-lowest hover:border-primary disabled:opacity-40 transition-colors uppercase"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
