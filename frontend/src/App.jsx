import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { autoLogin } from './store/authSlice';


// Layout & Core Component imports
import TopAppBar from './components/TopAppBar';
import SideNavBar from './components/SideNavBar';
import SendModal from './components/SendModal';
import AdminPanel from './components/AdminPanel';
import CryptoMatrixBackground from './components/CryptoMatrixBackground';

// Pages imports
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import OnboardingPage from './pages/OnboardingPage';
import Dashboard from './pages/Dashboard';
import WalletPage from './pages/WalletPage';
import MarketOverview from './pages/MarketOverview';
import NewsView from './pages/NewsView';
import ProfileSettings from './pages/ProfileSettings';
import SettingsPage from './pages/SettingsPage';
import HistoryPage from './pages/HistoryPage';
import AnalyticsPage from './pages/AnalyticsPage';
import AIChatDrawer from './components/AIChatDrawer';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import AIMarketIntelligence from './pages/AIMarketIntelligence';
import WalletRiskScanner from './pages/WalletRiskScanner';
import BlockchainIntelligence from './pages/BlockchainIntelligence';
import WhaleAlerts from './pages/WhaleAlerts';
import DiagnosticsPage from './pages/DiagnosticsPage';



/**
 * Route protection wrapper - Redirects to /login if no token present
 */
function ProtectedRoute({ children }) {
  const { token } = useSelector((state) => state.auth);
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

/**
 * Administrative role protection wrapper
 */
function AdminRoute({ children }) {
  const { user, token } = useSelector((state) => state.auth);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (user?.role !== 'ADMIN') {
    return <Navigate to="/" replace />;
  }

  return children;
}

/**
 * Master layout assembler containing top navigation, sidebars and active routers
 */
function AppLayout() {
  const { activeWallet } = useSelector((state) => state.wallet);
  const navigate = useNavigate();

  const [isSendOpen, setIsSendOpen] = useState(false);
  const [isReceiveOpen, setIsReceiveOpen] = useState(false);
  const [addressSearch, setAddressSearch] = useState('');

  return (
    <div className="min-h-screen bg-surface-dim/35 text-on-surface select-none relative z-10">

      <TopAppBar onSearch={(val) => setAddressSearch(val)} />
      <SideNavBar onOpenConnectModal={() => navigate('/wallet', { state: { openConnect: true } })} />

      {/* Main viewport canvas */}
      <main className="pl-64 pt-24 min-h-[90vh] pb-xxl">
        <Routes>
          <Route path="/" element={<Dashboard onOpenSendModal={() => setIsSendOpen(true)} onOpenReceiveModal={() => setIsReceiveOpen(true)} />} />
          <Route path="/wallet" element={<WalletPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/market" element={<MarketOverview />} />
          <Route path="/news" element={<NewsView />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/profile" element={<ProfileSettings />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/ai-market" element={<AIMarketIntelligence />} />
          <Route path="/risk-scanner" element={<WalletRiskScanner />} />
          <Route path="/blockchain-intelligence" element={<BlockchainIntelligence />} />
          <Route path="/whale-alerts" element={<WhaleAlerts />} />
          <Route path="/admin" element={
            <AdminRoute>
              <AdminPanel />
            </AdminRoute>
          } />
        </Routes>
      </main>

      {/* Send modal popup */}
      <SendModal isOpen={isSendOpen} onClose={() => setIsSendOpen(false)} />

      {/* Receive Modal (Inline design to perfectly match Stitch visual theme) */}
      {isReceiveOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-md">
          <div className="absolute inset-0 bg-surface-dim/80 backdrop-blur-sm" onClick={() => setIsReceiveOpen(false)}></div>
          <div className="glass-panel w-full max-w-sm rounded-xl p-xl relative z-10 shadow-[0_0_50px_rgba(0,245,255,0.15)] flex flex-col gap-lg items-center text-center font-label-mono text-xs">
            <div className="flex justify-between items-center border-b border-outline-variant/15 pb-xs w-full">
              <h3 className="font-headline-lg text-base text-primary uppercase">Receive Node</h3>
              <button onClick={() => setIsReceiveOpen(false)} className="material-symbols-outlined text-on-surface-variant hover:text-primary">close</button>
            </div>

            {activeWallet ? (
              <div className="flex flex-col gap-md items-center w-full">
                <p className="text-on-surface-variant text-[10px] uppercase leading-relaxed tracking-wider max-w-[85%]">
                  Display this QR Code code to depositors to receive payload tokens
                </p>
                <div className="bg-white p-sm rounded-lg border border-outline shadow-xl">
                  <img
                    alt="Address QR Code"
                    className="h-40 w-40 object-contain"
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${activeWallet.address}`}
                  />
                </div>
                <div className="w-full text-center">
                  <span className="text-[9px] text-outline uppercase tracking-wider">Public Address Key</span>
                  <div className="mt-1 p-sm bg-surface-container-lowest/80 border border-outline-variant/30 rounded-lg text-[10px] break-all select-text font-bold text-primary-fixed-dim">
                    {activeWallet.address}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-on-surface-variant/40 py-md uppercase">Establish a secure vault address first.</p>
            )}
          </div>
        </div>
      )}

      {/* A.E.G.I.S. Chatbot Drawer */}
      <AIChatDrawer />

      {/* Atmospheric footer indicators */}
      <footer className="fixed bottom-0 left-64 w-[calc(100%-256px)] p-sm bg-surface-container-lowest/10 text-center opacity-30 pointer-events-none text-[8px] font-label-mono tracking-widest uppercase z-0">
        AES-256 GCM Secure Connection • Sepolia Node active
      </footer>
    </div>
  );
}

export default function App() {
  const dispatch = useDispatch();
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    const checkSession = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        try {
          await dispatch(autoLogin()).unwrap();
          window.dispatchEvent(new CustomEvent('app_notification', {
            detail: {
              message: `🔐 SECURITY RESTORED: Session auto-login node matched on trusted device.`,
              type: 'success'
            }
          }));
        } catch (err) {
          console.log("No trusted device session discovered.");
        }
      }
      setCheckingAuth(false);
    };
    checkSession();
  }, [dispatch]);

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-surface-dim/95 flex items-center justify-center font-label-mono text-xs text-primary-container">
        INITIALIZING SECURE SESSION TUNNEL...
      </div>
    );
  }

  return (
    <Router>
      <CryptoMatrixBackground />
      <Routes>
        {/* Public view gateway entrypoints */}
        <Route path="/landing" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        <Route path="/diagnostics" element={
          <ProtectedRoute>
            <DiagnosticsPage />
          </ProtectedRoute>
        } />

        {/* Protected Dashboard core portals */}
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        />
      </Routes>
    </Router>
  );
}
