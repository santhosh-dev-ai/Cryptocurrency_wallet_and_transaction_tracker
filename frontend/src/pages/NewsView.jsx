import React, { useState, useEffect } from 'react';
import API from '../services/api';

export default function NewsView() {
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchNews = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await API.get('/market/news');
      if (res.data.success && Array.isArray(res.data.news)) {
        setNews(res.data.news);
        setError('');
      }
    } catch (err) {
      console.error("Failed to fetch live crypto news feed:", err);
      setError('Signal feed connection delayed. Attempting auto-reconnect...');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchNews();

    // Change/refresh news frequently (every 60 seconds)
    const interval = setInterval(() => {
      fetchNews(true);
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="max-w-[1440px] mx-auto p-gutter space-y-lg animate-[scan_0.4s_ease-out] font-label-mono text-xs text-on-surface">
      <div className="pb-xs border-b border-outline-variant/15 flex justify-between items-center">
        <div>
          <h3 className="font-headline-lg text-lg text-primary uppercase tracking-widest">Protocol Signal Feed</h3>
          <p className="text-on-surface-variant/80 mt-1 uppercase text-[10px]">Real-time sentiment and breaking stories monitors</p>
        </div>
        <button 
          onClick={() => fetchNews()}
          disabled={loading}
          className="px-md py-xs rounded-lg border border-primary-container/30 bg-surface-container-low hover:border-primary-container hover:shadow-[0_0_10px_rgba(0,245,255,0.2)] font-bold text-xs uppercase tracking-wider transition-all disabled:opacity-40"
        >
          {loading ? 'SYNCING...' : 'RE-SYNC'}
        </button>
      </div>

      {error && (
        <div className="p-sm text-xs font-label-mono bg-error-container/10 border border-error/30 text-error rounded-lg">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col gap-md py-xl items-center justify-center text-center">
          <div className="w-10 h-10 border-2 border-primary-container/20 border-t-primary-container rounded-full animate-spin"></div>
          <p className="text-outline uppercase text-[10px] tracking-wider mt-sm">Tapping breaking global market pipelines...</p>
        </div>
      ) : news.length === 0 ? (
        <div className="p-xl text-center glass-panel rounded-xl">
          <span className="material-symbols-outlined text-outline text-4xl mb-sm opacity-55">feed</span>
          <p className="text-on-surface-variant uppercase text-xs">No active signals fetched. Synchronize again shortly.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-md">
          {news.map((item) => (
            <div 
              key={item.id}
              className="glass-panel p-lg rounded-xl border border-outline-variant/20 flex flex-col md:flex-row gap-md hover:border-primary-container/30 transition-all duration-300"
            >
              <div className="flex flex-col justify-between items-start md:w-48 gap-xs">
                <span className={`px-sm py-[2px] rounded text-[9px] uppercase font-bold ${
                  item.sentiment === 'bullish' ? 'bg-secondary-container/10 text-secondary-fixed' :
                  item.sentiment === 'bearish' ? 'bg-error-container/10 text-error' :
                  'bg-surface-variant/30 text-on-surface-variant'
                }`}>
                  {item.sentiment}
                </span>
                <div className="text-outline text-[10px] uppercase font-bold">{item.source}</div>
                <div className="text-[10px] text-primary-fixed">{item.time}</div>
              </div>

              <div className="flex-1 space-y-sm">
                <div className="flex justify-between items-start">
                  <span className="text-[10px] text-primary-fixed bg-primary-container/5 px-sm py-[2px] rounded uppercase font-bold border border-primary-container/20">
                    #{item.tag}
                  </span>
                  {item.url && (
                    <a 
                      href={item.url} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="text-[10px] font-label-mono text-primary-container hover:underline uppercase tracking-wider flex items-center gap-1 font-bold"
                    >
                      Source Signal <span className="material-symbols-outlined text-[12px]">open_in_new</span>
                    </a>
                  )}
                </div>
                <h4 className="text-sm font-bold text-on-surface mt-sm leading-tight leading-relaxed">
                  {item.url ? (
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className="hover:text-primary-container transition-colors">
                      {item.title}
                    </a>
                  ) : (
                    item.title
                  )}
                </h4>
                <p className="text-on-surface-variant leading-relaxed font-body-md mt-sm text-xs opacity-80">{item.summary}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
