import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import API from '../services/api';

const initialState = {
  prices: [],
  history: {}, // Maps coinId -> Array of price objects { timestamp, price }
  loading: false,
  error: null
};

// Async Thunks
export const fetchLivePrices = createAsyncThunk(
  'market/fetchPrices',
  async (_, thunkAPI) => {
    try {
      const response = await API.get('/market/prices');
      return response.data.prices;
    } catch (error) {
      return thunkAPI.rejectWithValue(error.message);
    }
  }
);

export const fetchCoinHistory = createAsyncThunk(
  'market/fetchHistory',
  async ({ coinId, days = 7 }, thunkAPI) => {
    try {
      const response = await API.get(`/market/history/${coinId}?days=${days}`);
      return { coinId, data: response.data.history };
    } catch (error) {
      return thunkAPI.rejectWithValue(error.message);
    }
  }
);

const marketSlice = createSlice({
  name: 'market',
  initialState,
  reducers: {
    updatePrices: (state, action) => {
      state.prices = action.payload;
    }
  },
  extraReducers: (builder) => {
    builder
      // Prices list
      .addCase(fetchLivePrices.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchLivePrices.fulfilled, (state, action) => {
        state.loading = false;
        state.prices = action.payload;
      })
      .addCase(fetchLivePrices.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      
      // Historical data
      .addCase(fetchCoinHistory.fulfilled, (state, action) => {
        state.history[action.payload.coinId] = action.payload.data;
      });
  }
});

export const { updatePrices } = marketSlice.actions;
export default marketSlice.reducer;
