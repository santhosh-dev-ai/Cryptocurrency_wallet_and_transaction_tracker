import React from 'react';
import { useNavigate } from 'react-router-dom';

// Official brand images list for high-resolution graphics
const COIN_LOGOS = {
  bitcoin: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/btc.png',
  ethereum: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/eth.png',
  solana: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/sol.png',
  binancecoin: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/bnb.png',
  ripple: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/xrp.png',
  cardano: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/ada.png',
  dogecoin: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/doge.png',
  polkadot: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/dot.png',
  'avalanche-2': 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/avax.png',
  chainlink: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/link.png',
  uniswap: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/uni.png',
  polygon: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/matic.png',
  near: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/near.png',
  litecoin: 'https://raw.githubusercontent.com/spothq/cryptocurrency-icons/master/128/color/ltc.png'
};

export default function LiveAssetsList({ prices, loading }) {
  const navigate = useNavigate();

  if (loading && prices.length === 0) {
    return (
      <div className="space-y-sm">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 bg-surface-container/50 border border-outline-variant/10 rounded-lg animate-pulse"></div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-md">
      {prices.slice(0, 8).map((coin) => {
        const isUp = coin.price_change_percentage_24h >= 0;
        const logoUrl = COIN_LOGOS[coin.id] || coin.image;
        
        return (
          <div 
            key={coin.id}
            onClick={() => navigate(`/analytics?coin=${coin.id}`, { state: { selectAssetId: coin.id } })}
            className="p-md rounded border border-outline-variant/20 bg-surface-container-low/40 hover:bg-surface-variant/20 hover:border-primary-container/60 hover:shadow-[0_0_15px_rgba(0,245,255,0.15)] transition-all cursor-pointer group"
          >
            <div className="flex justify-between items-center mb-sm">
              <div className="flex items-center gap-sm">
                <img 
                  alt={coin.name} 
                  className="h-8 w-8 rounded-full bg-surface-container-high/50 p-0.5 object-contain" 
                  src={logoUrl}
                  onError={(e) => {
                    // Fallback to initial if image fails
                    e.target.onerror = null;
                    e.target.src = 'https://assets.coingecko.com/coins/images/1/large/bitcoin.png';
                  }}
                />
                <span className="font-label-mono text-xs uppercase tracking-wider text-on-surface font-bold">{coin.name}</span>
              </div>
              <div className={`font-label-mono text-xs font-bold px-sm py-[2px] rounded ${
                isUp 
                  ? 'text-secondary-fixed-dim bg-secondary-fixed-dim/10 border border-secondary-fixed-dim/20' 
                  : 'text-tertiary-fixed-dim bg-tertiary-fixed-dim/10 border border-tertiary-fixed-dim/20'
              }`}>
                {isUp ? '+' : ''}{coin.price_change_percentage_24h?.toFixed(2)}%
              </div>
            </div>
            <div className="flex justify-between items-end">
              <div className="font-headline-lg text-lg text-primary-fixed-dim">
                ${coin.current_price?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
              </div>
              <div className="text-on-surface-variant text-[10px] font-label-mono uppercase tracking-wider opacity-60">
                Cap: ${(coin.market_cap / 1e9).toFixed(2)}B
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
