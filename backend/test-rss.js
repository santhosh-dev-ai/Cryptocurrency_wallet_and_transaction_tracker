const axios = require('axios');

async function test() {
  console.log("Fetching Cointelegraph RSS feed...");
  try {
    const res = await axios.get('https://cointelegraph.com/rss', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });
    const xml = res.data;
    console.log("SUCCESS! XML length:", xml.length);
    const items = xml.split('<item>');
    console.log("Items count:", items.length - 1);
    
    if (items.length > 1) {
      const firstItem = items[1];
      const titleMatch = firstItem.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/) || firstItem.match(/<title>([\s\S]*?)<\/title>/);
      const linkMatch = firstItem.match(/<link>([\s\S]*?)<\/link>/);
      const descMatch = firstItem.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/) || firstItem.match(/<description>([\s\S]*?)<\/description>/);
      const dateMatch = firstItem.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
      
      console.log("First item raw:", firstItem.substring(0, 300));
      console.log("Parsed fields:", {
        title: titleMatch ? titleMatch[1].trim() : 'null',
        link: linkMatch ? linkMatch[1].trim() : 'null',
        desc: descMatch ? descMatch[1].trim().replace(/<[^>]*>/g, '').substring(0, 100) : 'null',
        date: dateMatch ? dateMatch[1].trim() : 'null'
      });
    }
  } catch (err) {
    console.error("FAILED to fetch RSS:", err.message);
  }
  process.exit(0);
}

test();
