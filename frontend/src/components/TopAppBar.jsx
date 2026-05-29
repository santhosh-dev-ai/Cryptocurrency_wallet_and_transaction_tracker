import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import { logoutUser } from '../store/authSlice';

export default function TopAppBar({ onSearch }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [searchVal, setSearchVal] = useState('');
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const getInitials = (name) => {
    if (!name) return 'US';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + (parts[parts.length - 1][0] || '')).toUpperCase();
  };

  useEffect(() => {
    const handleNotification = (e) => {
      setNotifications((prev) => [e.detail, ...prev]);
    };
    window.addEventListener('app_notification', handleNotification);
    return () => window.removeEventListener('app_notification', handleNotification);
  }, []);

  useEffect(() => {
    if (!showProfileMenu) return;
    const closeMenu = () => setShowProfileMenu(false);
    document.addEventListener('click', closeMenu);
    return () => document.removeEventListener('click', closeMenu);
  }, [showProfileMenu]);

  const handleLogout = () => {
    dispatch(logoutUser());
    navigate('/login');
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (onSearch) onSearch(searchVal);
  };

  return (
    <header className="fixed top-0 w-full z-50 bg-surface-dim/80 backdrop-blur-xl border-b border-outline-variant/30 shadow-[0_0_20px_rgba(0,245,255,0.1)] flex justify-between items-center px-gutter py-md">
      <div className="flex items-center gap-md">
        <Link to="/" className="font-display-lg text-2xl font-bold text-primary-container tracking-tighter cursor-pointer hover:drop-shadow-[0_0_8px_rgba(0,245,255,0.5)] transition-all">
          NEON_WALLET
        </Link>
      </div>

      <nav className="hidden md:flex items-center gap-xl font-label-mono text-label-mono uppercase tracking-widest text-xs">
        <Link className="text-on-surface-variant hover:text-primary-fixed transition-colors duration-300" to="/market">Market</Link>
        <Link className="text-on-surface-variant hover:text-primary-fixed transition-colors duration-300" to="/wallet">Exchange</Link>
        <Link className="text-on-surface-variant hover:text-primary-fixed transition-colors duration-300" to="/news">News</Link>
      </nav>

      <div className="flex items-center gap-md">
        {/* Search Input */}
        <form onSubmit={handleSearchSubmit} className="hidden lg:flex items-center bg-surface-container-low px-md py-xs rounded-xl border border-outline-variant/30 focus-within:border-primary-container transition-colors">
          <span className="material-symbols-outlined text-outline text-lg">search</span>
          <input
            className="bg-transparent border-none focus:ring-0 text-sm font-label-mono w-48 text-on-surface ml-1 focus:outline-none placeholder-outline-variant/60"
            placeholder="Search hash/wallet..."
            value={searchVal}
            onChange={(e) => setSearchVal(e.target.value)}
            type="text"
          />
        </form>

        {/* Notifications Icon with count */}
        <div className="relative">
          <button 
            onClick={() => setShowNotifications(!showNotifications)} 
            className="material-symbols-outlined text-primary-fixed-dim hover:drop-shadow-[0_0_8px_rgba(0,245,255,0.5)] transition-all cursor-pointer text-2xl relative flex items-center justify-center"
          >
            notifications
            {notifications.filter(n => !n.isRead).length > 0 && (
              <span className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-full bg-error border border-background flex items-center justify-center text-[8px] font-label-mono text-on-error font-bold">
                {notifications.filter(n => !n.isRead).length}
              </span>
            )}
          </button>

          {/* Notifications Dropdown Panel */}
          {showNotifications && (
            <div className="absolute right-0 mt-md w-80 glass-panel-heavy rounded-xl p-md border border-primary-container/20 shadow-2xl z-[100] max-h-96 overflow-y-auto flex flex-col gap-sm">
              <div className="flex justify-between items-center border-b border-outline-variant/20 pb-xs mb-xs">
                <span className="font-label-mono text-code-sm text-primary-container uppercase">ALERT_FEED</span>
                {notifications.length > 0 && (
                  <button onClick={() => setNotifications([])} className="text-[10px] font-label-mono text-outline hover:text-error uppercase">Wipe</button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="text-center font-label-mono text-code-sm text-on-surface-variant/40 py-md">Node system idle. No alerts.</p>
              ) : (
                notifications.map((n, idx) => (
                  <div key={idx} className={`p-sm rounded border text-xs font-label-mono flex flex-col gap-xs ${
                    n.type === 'success' ? 'bg-secondary-container/5 border-secondary-fixed-dim/20 text-secondary-fixed-dim' :
                    n.type === 'danger' ? 'bg-error-container/5 border-error/20 text-error' :
                    'bg-surface-container border-outline-variant/10 text-on-surface'
                  }`}>
                    <p className="leading-tight">{n.message}</p>
                    <span className="text-[9px] text-outline text-right mt-1">
                      {new Date(n.createdAt || Date.now()).toLocaleTimeString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Profile Button with Dropdown Menu */}
        <div className="relative ml-xs">
          <button 
            onClick={(e) => {
              e.stopPropagation();
              setShowProfileMenu(!showProfileMenu);
            }}
            className="flex items-center gap-xs px-sm py-1.5 rounded-lg border border-primary-container/30 bg-surface-container-low hover:border-primary-container hover:shadow-[0_0_12px_rgba(0,245,255,0.15)] text-on-surface font-label-mono text-xs transition-all duration-300 focus:outline-none"
          >
            <span className="text-primary-container font-bold tracking-widest text-sm select-none">[{getInitials(user?.name)}]</span>
            <span 
              className="material-symbols-outlined text-outline text-[16px] transition-transform duration-300"
              style={{ transform: showProfileMenu ? 'rotate(180deg)' : 'rotate(0deg)' }}
            >
              expand_more
            </span>
          </button>

          {showProfileMenu && (
            <div 
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 mt-sm w-48 glass-panel-heavy rounded-lg p-sm border border-primary-container/20 shadow-2xl z-[100] flex flex-col gap-xs"
            >
              <div className="px-sm py-1 border-b border-outline-variant/15 mb-1 flex flex-col">
                <span className="text-[10px] text-outline uppercase font-label-mono tracking-wider">Verified Node</span>
                <p className="text-xs text-on-surface truncate max-w-full font-label-mono font-bold leading-tight">{user?.name || 'Santo'}</p>
                <span className="text-[9px] text-primary-container/85 truncate max-w-full font-label-mono uppercase tracking-widest">{user?.role || 'USER'}</span>
              </div>
              
              <Link 
                to="/profile" 
                onClick={() => setShowProfileMenu(false)}
                className="px-sm py-md text-xs font-label-mono hover:bg-primary-container/10 hover:text-primary-container rounded transition-all flex items-center gap-xs"
              >
                <span className="material-symbols-outlined text-sm">person</span>
                <span>My Profile</span>
              </Link>
              
              <Link 
                to="/settings" 
                onClick={() => setShowProfileMenu(false)}
                className="px-sm py-md text-xs font-label-mono hover:bg-primary-container/10 hover:text-primary-container rounded transition-all flex items-center gap-xs"
              >
                <span className="material-symbols-outlined text-sm">settings</span>
                <span>Settings</span>
              </Link>
              
              {user?.role === 'ADMIN' && (
                <Link 
                  to="/admin" 
                  onClick={() => setShowProfileMenu(false)}
                  className="px-sm py-md text-xs font-label-mono hover:bg-primary-container/10 hover:text-primary-container rounded transition-all flex items-center gap-xs border-t border-outline-variant/10 pt-2"
                >
                  <span className="material-symbols-outlined text-sm">terminal</span>
                  <span>Admin Panel</span>
                </Link>
              )}
              
              <button 
                onClick={() => {
                  setShowProfileMenu(false);
                  handleLogout();
                }}
                className="w-full text-left px-sm py-md text-xs font-label-mono hover:bg-error-container/10 text-error rounded transition-all uppercase border-t border-outline-variant/15 mt-1 pt-2 flex items-center gap-xs"
              >
                <span className="material-symbols-outlined text-sm text-error/80">logout</span>
                <span>Disconnect</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
