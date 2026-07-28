import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import API from '../services/api';

const initialState = {
  wallets: [],
  activeWallet: null, // Holds selected Wallet object
  transactions: [],
  transactionsCount: 0,
  totalPages: 1,
  currentPage: 1,
  gasEstimates: null,
  loading: false,
  error: null,
  actionLoading: false,
  actionSuccess: false,
  seedPhrase: null // seed phrase backup for newly created wallets
};

// Async Thunks
export const fetchWallets = createAsyncThunk(
  'wallet/fetchList',
  async (_, thunkAPI) => {
    try {
      const response = await API.get('/wallets/list');
      return response.data.wallets;
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const createNewWallet = createAsyncThunk(
  'wallet/create',
  async ({ label, network }, thunkAPI) => {
    try {
      const response = await API.post('/wallets/create', { label, network });
      return response.data;
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const importWalletMnemonic = createAsyncThunk(
  'wallet/import',
  async ({ label, network, keyOrMnemonic }, thunkAPI) => {
    try {
      const response = await API.post('/wallets/import', { label, network, keyOrMnemonic });
      return response.data;
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const connectWalletAddress = createAsyncThunk(
  'wallet/connect',
  async ({ label, network, address }, thunkAPI) => {
    try {
      const response = await API.post('/wallets/connect', { label, network, address });
      return response.data;
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const executeTransfer = createAsyncThunk(
  'wallet/transfer',
  async ({ senderWalletId, recipientAddress, amount, gasSpeed, twoFactorCode }, thunkAPI) => {
    try {
      const response = await API.post('/transactions/send', {
        senderWalletId,
        recipientAddress,
        amount,
        gasSpeed,
        twoFactorCode
      });
      return response.data;
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const fetchTransactionHistory = createAsyncThunk(
  'wallet/txHistory',
  async ({ network, status, search, page = 1, limit = 10 } = {}, thunkAPI) => {
    try {
      let url = `/transactions/history?page=${page}&limit=${limit}`;
      if (network) url += `&network=${network}`;
      if (status) url += `&status=${status}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      
      const response = await API.get(url);
      return response.data;
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const fetchGasEstimates = createAsyncThunk(
  'wallet/gasEstimates',
  async (_, thunkAPI) => {
    try {
      const response = await API.get('/transactions/gas');
      return response.data.estimates;
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

const walletSlice = createSlice({
  name: 'wallet',
  initialState,
  reducers: {
    setActiveWallet: (state, action) => {
      state.activeWallet = action.payload;
    },
    clearWalletActions: (state) => {
      state.actionSuccess = false;
      state.seedPhrase = null;
      state.error = null;
    },
    appendTransaction: (state, action) => {
      state.transactions = [action.payload, ...state.transactions];
    }
  },
  extraReducers: (builder) => {
    builder
      // Fetch Wallets List
      .addCase(fetchWallets.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchWallets.fulfilled, (state, action) => {
        state.loading = false;
        state.wallets = action.payload;
        // Make sure the primary wallet (isDefault: true) is sorted first or selected by default
        const sortedWallets = [...action.payload].sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));
        state.wallets = sortedWallets;

        if (sortedWallets.length > 0 && !state.activeWallet) {
          state.activeWallet = sortedWallets.find(w => w.isDefault) || sortedWallets[0];
        } else if (state.activeWallet) {
          const updated = sortedWallets.find(w => w.id === state.activeWallet.id);
          if (updated) {
            state.activeWallet = updated;
          } else {
            state.activeWallet = sortedWallets.find(w => w.isDefault) || sortedWallets[0] || null;
          }
        }
      })
      .addCase(fetchWallets.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      
      // Create Wallet
      .addCase(createNewWallet.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
        state.actionSuccess = false;
      })
      .addCase(createNewWallet.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.actionSuccess = true;
        state.wallets.push(action.payload.wallet);
        state.activeWallet = action.payload.wallet;
        state.seedPhrase = action.payload.seedPhrase;
      })
      .addCase(createNewWallet.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      // Import Wallet
      .addCase(importWalletMnemonic.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
        state.actionSuccess = false;
      })
      .addCase(importWalletMnemonic.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.actionSuccess = true;
        state.wallets.push(action.payload.wallet);
        state.activeWallet = action.payload.wallet;
      })
      .addCase(importWalletMnemonic.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      // Connect Wallet
      .addCase(connectWalletAddress.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
        state.actionSuccess = false;
      })
      .addCase(connectWalletAddress.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.actionSuccess = true;
        state.wallets.push(action.payload.wallet);
        if (!state.activeWallet) state.activeWallet = action.payload.wallet;
      })
      .addCase(connectWalletAddress.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      // Execute Send Transfer
      .addCase(executeTransfer.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
        state.actionSuccess = false;
      })
      .addCase(executeTransfer.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.actionSuccess = true;
        state.transactions = [action.payload.transaction, ...state.transactions];
      })
      .addCase(executeTransfer.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      // Fetch Transaction History
      .addCase(fetchTransactionHistory.fulfilled, (state, action) => {
        state.transactions = action.payload.transactions;
        state.transactionsCount = action.payload.count;
        state.totalPages = action.payload.totalPages;
        state.currentPage = action.payload.currentPage;
      })

      // Fetch Gas Estimates
      .addCase(fetchGasEstimates.fulfilled, (state, action) => {
        state.gasEstimates = action.payload;
      });
  }
});

export const { setActiveWallet, clearWalletActions, appendTransaction } = walletSlice.actions;
export default walletSlice.reducer;
