import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { connectSocket, getSocket } from '../services/socket';
import { updatePrices } from '../store/marketSlice';
import { appendTransaction, fetchWallets } from '../store/walletSlice';

export const useSocket = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    if (!user) return;

    // Connect to WebSocket node
    const socket = connectSocket(user.id);

    // 1. Listen for price updates
    socket.on('price_update', (prices) => {
      dispatch(updatePrices(prices));
    });

    // 2. Listen for transaction status changes
    socket.on('transaction_status_change', (tx) => {
      dispatch(appendTransaction(tx));
      dispatch(fetchWallets()); // Sync balances on wallet
    });

    // 3. Listen for general notifications
    socket.on('notification', (notify) => {
      console.log("WebSocket Notification Alert received:", notify);
      // Trigger a custom event that components can listen to, or dispatch actions
      const customEvent = new CustomEvent('app_notification', { detail: notify });
      window.dispatchEvent(customEvent);
    });

    return () => {
      // Clean up event listeners
      socket.off('price_update');
      socket.off('transaction_status_change');
      socket.off('notification');
    };
  }, [user, dispatch]);

  return getSocket();
};
