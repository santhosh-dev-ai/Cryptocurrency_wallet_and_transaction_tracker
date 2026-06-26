import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { fetchLivePrices } from '../store/marketSlice';

export default function MarketOverview() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { prices, loading } = useSelector((state) => state.market);

  useEffect(() => {
    dispatch(fetchLivePrices());
  }, [dispatch]);

  return (
    <div className="max-w-[1440px] mx-auto p-gutter space-y-lg animate-[scan_0.4s_ease-out] font-label-mono text-xs text-on-surface">
      <div className="pb-xs border-b border-outline-variant/15 flex justify-between items-center">
        <div>
          <h3 className="font-headline-lg text-lg text-primary uppercase tracking-widest">Global Asset Index</h3>
          <p className="text-on-surface-variant/80 mt-1 uppercase text-[10px]">Real-time cryptographic pricing data feed</p>
        </div>
        <span className="flex items-center gap-xs text-[10px] text-secondary-fixed-dim bg-secondary-fixed-dim/10 px-md py-xs rounded-full border border-secondary-fixed-dim/20 uppercase tracking-widest font-bold">
          <span className="h-1.5 w-1.5 rounded-full bg-secondary-fixed animate-ping"></span>
          Synchronized
        </span>
      </div>

      <div className="glass-panel rounded-xl overflow-hidden shadow-2xl border border-outline-variant/15">
        {loading && prices.length === 0 ? (
          <div className="p-xl text-center text-outline uppercase animate-pulse">
            Querying index matrix nodes...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low/80 border-b border-outline-variant/20 uppercase text-[9px] tracking-widest text-outline">
                  <th className="p-md text-center">Rank</th>
                  <th className="p-md">Asset Name</th>
                  <th className="p-md text-right">Current Price</th>
                  <th className="p-md text-center">24h delta</th>
                  <th className="p-md text-right">Capitalization</th>
                  <th className="p-md text-right">Circulating Supply</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/10">
                {prices.map((coin) => {
                  const isUp = coin.price_change_percentage_24h >= 0;
                  return (
                    <tr 
                      key={coin.id} 
                      onClick={() => navigate(`/analytics?coin=${coin.id}`)}
                      className="hover:bg-primary-container/5 transition-all cursor-pointer"
                    >
                      <td className="p-md text-center text-outline">#{coin.market_cap_rank || coin.market_cap_rank_custom || 1}</td>
                      <td className="p-md font-bold flex items-center gap-sm uppercase">
                        <span>{coin.name}</span>
                        <span className="text-[10px] text-outline">({coin.symbol})</span>
                      </td>
                      <td className="p-md text-right text-primary-fixed-dim font-bold text-sm">
                        ${coin.current_price?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className={`p-md text-center font-bold ${
                        isUp ? 'text-secondary-fixed-dim' : 'text-tertiary-fixed-dim'
                      }`}>
                        {isUp ? '▲' : '▼'} {coin.price_change_percentage_24h?.toFixed(2)}%
                      </td>
                      <td className="p-md text-right text-on-surface-variant">
                        ${coin.market_cap?.toLocaleString()}
                      </td>
                      <td className="p-md text-right text-outline">
                        {coin.circulating_supply?.toLocaleString()} {coin.symbol?.toUpperCase()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
