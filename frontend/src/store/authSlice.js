import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import API from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';

// Retrieve cached session from localStorage if rememberMe was verified
const cachedUser = localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')) : null;
const cachedToken = localStorage.getItem('token') || null;

const initialState = {
  user: cachedUser,
  token: cachedToken,
  tempToken: null, // Holds session for 2FA verification steps
  mfaRequired: false,
  loading: false,
  error: null,
  logs: [],
  logsLoading: false
};

// Async Thunks
export const registerUser = createAsyncThunk(
  'auth/register',
  async ({ name, email, password, mnemonic }, thunkAPI) => {
    try {
      const response = await API.post('/auth/register', { name, email, password, mnemonic });
      if (response.data.success) {
        if (response.data.token) {
          localStorage.setItem('token', response.data.token);
          localStorage.setItem('user', JSON.stringify(response.data.user));
          connectSocket(response.data.user.id);
        }
        return response.data;
      }
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const loginUser = createAsyncThunk(
  'auth/login',
  async ({ email, password, rememberMe }, thunkAPI) => {
    try {
      const response = await API.post('/auth/login', { email, password });
      if (response.data.success) {
        if (response.data.mfaRequired) {
          return response.data; // Return mfaRequired state and tempToken
        }

        localStorage.setItem('token', response.data.token);
        localStorage.setItem('user', JSON.stringify(response.data.user));
        connectSocket(response.data.user.id);
        if (rememberMe) {
          localStorage.setItem('rememberMe', 'true');
        } else {
          localStorage.removeItem('rememberMe');
        }
        return response.data;
      }
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const restoreUserWallet = createAsyncThunk(
  'auth/restoreWallet',
  async ({ mnemonic, password }, thunkAPI) => {
    try {
      const response = await API.post('/auth/restore-wallet', { mnemonic, password });
      if (response.data.success) {
        if (response.data.mfaRequired) {
          return response.data; // Return mfaRequired state and tempToken
        }
        localStorage.setItem('token', response.data.token);
        localStorage.setItem('user', JSON.stringify(response.data.user));
        connectSocket(response.data.user.id);
        return response.data;
      }
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const verifyMFACode = createAsyncThunk(
  'auth/verifyMFA',
  async ({ code, tempToken }, thunkAPI) => {
    try {
      const response = await API.post('/auth/verify-2fa', { code, tempToken });
      if (response.data.success) {
        localStorage.setItem('token', response.data.token);
        localStorage.setItem('user', JSON.stringify(response.data.user));
        connectSocket(response.data.user.id);
        return response.data;
      }
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const autoLogin = createAsyncThunk(
  'auth/autoLogin',
  async (_, thunkAPI) => {
    try {
      const response = await API.post('/auth/auto-login');
      if (response.data.success) {
        localStorage.setItem('token', response.data.token);
        localStorage.setItem('user', JSON.stringify(response.data.user));
        connectSocket(response.data.user.id);
        return response.data;
      }
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const getProfile = createAsyncThunk(
  'auth/getProfile',
  async (_, thunkAPI) => {
    try {
      const response = await API.get('/auth/profile');
      return response.data.user;
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const getActivityLogs = createAsyncThunk(
  'auth/getLogs',
  async (_, thunkAPI) => {
    try {
      const response = await API.get('/auth/logs');
      return response.data.logs;
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logoutUser: (state) => {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      disconnectSocket();
      state.user = null;
      state.token = null;
      state.tempToken = null;
      state.mfaRequired = false;
      state.error = null;
      API.post('/auth/logout').catch(() => { });
    },
    clearError: (state) => {
      state.error = null;
    }
  },
  extraReducers: (builder) => {
    builder
      // Register
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Login
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.mfaRequired = false;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload.mfaRequired) {
          state.mfaRequired = true;
          state.tempToken = action.payload.tempToken;
        } else {
          state.user = action.payload.user;
          state.token = action.payload.token;
        }
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Restore Wallet
      .addCase(restoreUserWallet.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.mfaRequired = false;
      })
      .addCase(restoreUserWallet.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload.mfaRequired) {
          state.mfaRequired = true;
          state.tempToken = action.payload.tempToken;
        } else {
          state.user = action.payload.user;
          state.token = action.payload.token;
        }
      })
      .addCase(restoreUserWallet.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // 2FA Verification
      .addCase(verifyMFACode.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(verifyMFACode.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.mfaRequired = false;
        state.tempToken = null;
      })
      .addCase(verifyMFACode.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Auto Login
      .addCase(autoLogin.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(autoLogin.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
      })
      .addCase(autoLogin.rejected, (state) => {
        state.loading = false;
        // Do not display background auto-login errors to prevent UI noise
      })

      // Profile
      .addCase(getProfile.fulfilled, (state, action) => {
        state.user = action.payload;
      })

      // Logs
      .addCase(getActivityLogs.pending, (state) => {
        state.logsLoading = true;
      })
      .addCase(getActivityLogs.fulfilled, (state, action) => {
        state.logsLoading = false;
        state.logs = action.payload;
      })
      .addCase(getActivityLogs.rejected, (state) => {
        state.logsLoading = false;
      });
  }
});

export const { logoutUser, clearError } = authSlice.actions;
export default authSlice.reducer;
