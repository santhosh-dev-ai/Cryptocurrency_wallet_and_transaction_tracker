const axios = require('axios');

let newsCache = [];

const MOCK_NEWS = [
  {
    id: 1,
    title: 'SEC finalizes approval of multi-asset options indexes on national exchanges.',
    source: 'CYBER_WIRE',
    tag: 'REGULATION',
    sentiment: 'bullish',
    time: '24 mins ago',
    summary: 'The regulatory agency has approved options index listing rules for leading digital trust assets, signaling institutional maturity.',
    url: 'https://www.coindesk.com/policy/2024/sec-multi-asset-options'
  },
  {
    id: 2,
    title: 'Beacon chain slots register record validator participation speeds.',
    source: 'BLOCK_CORE',
    tag: 'ETH_UPGRADE',
    sentiment: 'neutral',
    time: '1 hour ago',
    summary: 'Epoch finalization slot times fell to historical lows under Lido validator pools integration, boosting transaction capacity.',
    url: 'https://etherscan.io'
  },
  {
    id: 3,
    title: 'Whale alert node logs 8,400 BTC transfer to cold storage ledger.',
    source: 'LEDGER_OBSERVER',
    tag: 'WHALE_ALERT',
    sentiment: 'bullish',
    time: '3 hours ago',
    summary: 'A massive wallet profile shifted BTC away from active exchange hot addresses, reducing immediate selling liquidity buffers.',
    url: 'https://whale-alert.io'
  },
  {
    id: 4,
    title: 'Layer 2 zero-knowledge rollups testnet deployed on Sepolia.',
    source: 'SYNAPSE',
    tag: 'SOL_SCALING',
    sentiment: 'bullish',
    time: '6 hours ago',
    summary: 'Zero-knowledge proving mechanics were verified with zero proving times, validating cryptographic scaling capabilities.',
    url: 'https://sepolia.etherscan.io'
  },
  {
    id: 5,
    title: 'Network congestion alerts: Polygon gas parameters briefly spiked 140%.',
    source: 'CONGESTION_LOG',
    tag: 'GAS_TRACK',
    sentiment: 'bearish',
    time: '12 hours ago',
    summary: 'Due to automated smart contract liquidations, gas parameters briefly surged, but are currently stable at 18 Gwei.',
    url: 'https://polygonscan.com'
  }
];

async function fetchLiveNews() {
  try {
    const url = 'https://cointelegraph.com/rss';
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      timeout: 8000
    });
    
    const xml = response.data;
    const items = xml.split('<item>');
    
    if (items.length > 1) {
      const parsedItems = items.slice(1).map((item, idx) => {
        const titleMatch = item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/) || item.match(/<title>([\s\S]*?)<\/title>/);
        let linkMatch = item.match(/<link><!\[CDATA\[([\s\S]*?)\]\]><\/link>/) || item.match(/<link>([\s\S]*?)<\/link>/);
        const descMatch = item.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/) || item.match(/<description>([\s\S]*?)<\/description>/);
        const dateMatch = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
        const categoryMatch = item.match(/<category><!\[CDATA\[([\s\S]*?)\]\]><\/category>/) || item.match(/<category>([\s\S]*?)<\/category>/);

        const title = titleMatch ? titleMatch[1].trim() : 'Breaking Cryptographic Telemetry';
        
        let link = linkMatch ? linkMatch[1].trim() : 'https://cointelegraph.com';
        if (link.includes('<![CDATA[')) {
          link = link.replace('<![CDATA[', '').replace(']]>', '');
        }

        const rawSummary = descMatch ? descMatch[1].trim().replace(/<[^>]*>/g, '') : '';
        const summary = rawSummary.length > 180 ? rawSummary.substring(0, 180) + '...' : rawSummary;

        const category = categoryMatch ? categoryMatch[1].toUpperCase() : 'MARKET';

        // Dynamic sentiment classification
        let sentiment = 'neutral';
        const lowerTitle = title.toLowerCase();
        const bullishWords = ['surge', 'up', 'grow', 'rise', 'gain', 'high', 'record', 'bull', 'positive', 'adopt', 'partner', 'buy', 'approved', 'approve', 'boost', 'soar', 'skyrocket'];
        const bearishWords = ['drop', 'fall', 'down', 'low', 'bear', 'negative', 'crash', 'hack', 'exploit', 'sell', 'ban', 'restrict', 'regulate', 'warn', 'fine', 'lawsuit', 'sink', 'plunge'];
        
        if (bullishWords.some(w => lowerTitle.includes(w))) sentiment = 'bullish';
        else if (bearishWords.some(w => lowerTitle.includes(w))) sentiment = 'bearish';

        // Date calculation
        let timeStr = 'Just now';
        if (dateMatch) {
          const dateMs = Date.parse(dateMatch[1].trim());
          if (!isNaN(dateMs)) {
            const diffHours = Math.round((Date.now() - dateMs) / (1000 * 60 * 60));
            if (diffHours > 0) {
              timeStr = diffHours === 1 ? '1 hour ago' : `${diffHours} hours ago`;
              if (diffHours >= 24) {
                const days = Math.round(diffHours / 24);
                timeStr = days === 1 ? '1 day ago' : `${days} days ago`;
              }
            } else {
              const diffMins = Math.round((Date.now() - dateMs) / (1000 * 60));
              if (diffMins > 0) {
                timeStr = diffMins === 1 ? '1 min ago' : `${diffMins} mins ago`;
              }
            }
          }
        }

        return {
          id: idx + 200,
          title,
          source: 'COINTELEGRAPH',
          tag: category,
          sentiment,
          time: timeStr,
          summary,
          url: link
        };
      });

      newsCache = parsedItems;
      console.log(`Live Cointelegraph RSS news feed updated: loaded ${newsCache.length} articles.`);
      return newsCache;
    }
  } catch (error) {
    console.warn("Cointelegraph RSS feed unavailable. Falling back to mock news data. Reason:", error.message);
  }

  // Seed/refresh with realistic mock news if cache is empty
  if (newsCache.length === 0) {
    newsCache = MOCK_NEWS;
  }
  return newsCache;
}

async function getLiveNews() {
  if (newsCache.length === 0) {
    await fetchLiveNews();
  }
  return newsCache;
}

// Automatically update news cache every 60 seconds
let newsInterval = null;
function startNewsScheduler() {
  if (!newsInterval) {
    newsInterval = setInterval(fetchLiveNews, 60000); // 60 seconds (1 minute)
    console.log("CryptoCompare news fetch scheduler active (60s real-time interval).");
  }
}

module.exports = {
  getLiveNews,
  fetchLiveNews,
  startNewsScheduler
};
