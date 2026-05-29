import React, { useState, useEffect } from 'react';
import API from '../services/api';

export default function AdminPanel() {
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [health, setHealth] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchAdminData = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      
      const [usersRes, statsRes, healthRes] = await Promise.all([
        API.get(`/admin/users?search=${searchQuery}`),
        API.get('/admin/stats'),
        API.get('/admin/health')
      ]);

      if (usersRes.data.success) setUsers(usersRes.data.users);
      if (statsRes.data.success) setStats(statsRes.data.stats);
      if (healthRes.data.success) setHealth(healthRes.data.health);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to sync administrative nodes data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, [searchQuery]);

  const handleDeleteUser = async (userId, name) => {
    if (!window.confirm(`CONFIRM DELETION: Are you sure you want to permanently delete user node '${name}'? This action is irreversible and wipes all linked wallet keys.`)) return;

    try {
      const res = await API.delete(`/admin/users/delete/${userId}`);
      if (res.data.success) {
        alert(res.data.message);
        fetchAdminData();
      }
    } catch (err) {
      alert(err.message || 'Deletion failed.');
    }
  };

  const handleToggleSuspend = async (userId) => {
    try {
      const res = await API.post(`/admin/users/suspend/${userId}`);
      if (res.data.success) {
        alert(res.data.message);
        fetchAdminData();
      }
    } catch (err) {
      alert(err.message || 'Status update failed.');
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto p-gutter space-y-lg animate-[scan_0.4s_ease-out] font-label-mono text-xs text-on-surface">
      <div className="pb-xs border-b border-outline-variant/15 flex justify-between items-center">
        <div>
          <h3 className="font-headline-lg text-lg text-primary uppercase tracking-widest">Platform Command Center</h3>
          <p className="text-on-surface-variant/80 mt-1 uppercase text-[10px]">Administrative cockpit and system monitor</p>
        </div>
      </div>

      {errorMsg && (
        <div className="p-sm text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg">
          {errorMsg}
        </div>
      )}

      {/* PLATFORM METRICS SUMMARY GRID */}
      {stats && (
        <section className="grid grid-cols-1 md:grid-cols-4 gap-lg">
          <div className="glass-panel p-md rounded-xl border border-primary-container/10 text-center">
            <span className="text-outline uppercase text-[9px] tracking-wider">Total Registered Nodes</span>
            <h4 className="text-xl font-bold text-primary-fixed-dim mt-xs">{stats.totalUsers}</h4>
            <p className="text-[9px] text-on-surface-variant/50 mt-1">{stats.activeUsers} active today</p>
          </div>
          <div className="glass-panel p-md rounded-xl border border-primary-container/10 text-center">
            <span className="text-outline uppercase text-[9px] tracking-wider">Total Active Wallets</span>
            <h4 className="text-xl font-bold text-primary-fixed-dim mt-xs">{stats.totalWallets}</h4>
          </div>
          <div className="glass-panel p-md rounded-xl border border-primary-container/10 text-center">
            <span className="text-outline uppercase text-[9px] tracking-wider">Total Transactions</span>
            <h4 className="text-xl font-bold text-primary-fixed-dim mt-xs">{stats.totalTransactions}</h4>
          </div>
          <div className="glass-panel p-md rounded-xl border border-primary-container/10 text-center">
            <span className="text-outline uppercase text-[9px] tracking-wider">System Commissions (Revenue)</span>
            <h4 className="text-xl font-bold text-secondary-fixed mt-xs">${stats.revenueUSD.toLocaleString()}</h4>
            <p className="text-[9px] text-outline mt-1">{stats.networkVolumeETH} ETH Volume</p>
          </div>
        </section>
      )}

      {/* DUAL WORKSPACE: OS Telemetry vs User Database Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg">
        
        {/* TELEMETRY HEALH MONITORS */}
        {health && (
          <div className="lg:col-span-4 space-y-lg">
            <section className="glass-panel p-lg rounded-xl border border-primary-container/15 flex flex-col gap-sm">
              <h4 className="font-bold text-primary-container uppercase pb-xs border-b border-outline-variant/10 tracking-widest text-[10px]">OS Telemetry</h4>
              <div className="flex justify-between py-xs border-b border-outline-variant/5">
                <span className="text-outline uppercase text-[9px]">Uptime</span>
                <span>{Math.round(health.uptime / 60)} mins</span>
              </div>
              <div className="flex justify-between py-xs border-b border-outline-variant/5">
                <span className="text-outline uppercase text-[9px]">Ram load</span>
                <span>{health.ramUsage}</span>
              </div>
              <div className="flex justify-between py-xs">
                <span className="text-outline uppercase text-[9px]">API Status</span>
                <span className="text-secondary-fixed">OPERATIONAL</span>
              </div>
            </section>

            <section className="glass-panel p-lg rounded-xl border border-primary-container/15 flex flex-col gap-sm">
              <h4 className="font-bold text-primary-container uppercase pb-xs border-b border-outline-variant/10 tracking-widest text-[10px]">Error Logs Feed</h4>
              <div className="space-y-sm max-h-48 overflow-y-auto">
                {health.errorLogs.map((log, idx) => (
                  <div key={idx} className="p-xs bg-surface-container border border-outline-variant/10 rounded flex flex-col gap-xs">
                    <div className="flex justify-between text-[8px] font-bold">
                      <span className={log.level === 'WARNING' ? 'text-error' : 'text-primary-fixed'}>{log.level}</span>
                      <span className="text-outline">{new Date(log.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <p className="text-[9px] leading-tight opacity-75">{log.message}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* USER DATABASE MANAGEMENT */}
        <div className="lg:col-span-8 space-y-md">
          <section className="glass-panel p-lg rounded-xl border border-primary-container/15 flex flex-col gap-md">
            <div className="flex justify-between items-center border-b border-outline-variant/10 pb-xs">
              <h4 className="font-bold text-primary-container uppercase tracking-widest text-[10px]">User Registers Command</h4>
              <div className="bg-surface-container-low px-md py-[2px] rounded-lg border border-outline-variant/30 flex items-center gap-xs">
                <span className="material-symbols-outlined text-outline text-base">search</span>
                <input
                  className="bg-transparent border-none focus:ring-0 text-[10px] font-label-mono w-36 text-on-surface"
                  placeholder="Filter users..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  type="text"
                />
              </div>
            </div>

            {loading && users.length === 0 ? (
              <p className="text-center text-outline uppercase animate-pulse">Syncing user matrix...</p>
            ) : (
              <div className="space-y-sm">
                {users.map(u => (
                  <div key={u._id} className="p-md rounded bg-surface-container-low/40 border border-outline-variant/20 flex justify-between items-center group">
                    <div>
                      <h5 className="font-bold text-primary uppercase text-xs">{u.name}</h5>
                      <p className="text-[10px] text-on-surface-variant/70 mt-1">{u.email}</p>
                      <span className="text-[8px] uppercase text-outline mt-1 inline-block">
                        Active: {u.isEmailVerified ? 'Verified/Active' : 'Suspended/Inactive'}
                      </span>
                    </div>
                    <div className="flex gap-sm opacity-60 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleToggleSuspend(u._id)}
                        className={`px-sm py-[4px] border rounded text-[9px] uppercase font-bold transition-all ${
                          u.isEmailVerified
                            ? 'border-error/30 text-error hover:bg-error/10'
                            : 'border-secondary-fixed/30 text-secondary-fixed hover:bg-secondary-fixed/10'
                        }`}
                      >
                        {u.isEmailVerified ? 'Suspend' : 'Activate'}
                      </button>
                      <button
                        onClick={() => handleDeleteUser(u._id, u.name)}
                        className="px-sm py-[4px] bg-error/15 border border-error/30 text-error hover:bg-error/25 rounded text-[9px] uppercase font-bold transition-all"
                      >
                        Wipe
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

      </div>

    </div>
  );
}
