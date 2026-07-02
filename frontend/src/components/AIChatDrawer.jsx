import React, { useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import API from '../services/api';


export default function AIChatDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'bot',
      text: "Hello! I'm AEGIS, your AI-powered Blockchain Intelligence and Security Assistant. I can help you understand cryptocurrencies, blockchain technology, your portfolio, wallet security, market trends, and every feature available in Cryptinel.",
      time: new Date()
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  // Access app state from Redux
  const { wallets, transactions } = useSelector((state) => state.wallet);
  const { prices } = useSelector((state) => state.market);

  const messagesEndRef = useRef(null);

  // Auto-scroll to bottom of chat when messages update or typing changes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // Clean local NLP parsing for A.E.G.I.S. replies
  const getBotResponse = (query) => {
    const q = query.toLowerCase();

    // 1. HELP / CAPABILITIES
    if (q.includes('help') || q.includes('menu') || q.includes('what can you') || q.includes('capabilities') || q.includes('commands')) {
      return `I am programmed to analyze CryptoVault terminal parameters. You can query me about:
• **Portfolio Value**: "What is my balance?" or "How much is my wallet worth?"
• **Ledger Activity**: "Show my recent transactions"
• **Token Valuation**: "What is the price of Solana (or Bitcoin, Ethereum)?"
• **System Security**: "How are my private keys stored?" or "MFA profile"
• **Network Status**: "What is the network gas fee?"
• **Action Guidance**: "How do I create a wallet?" or "How do I send crypto?"`;
    }

    // 2. CREATE WALLET / HOW TO USE
    if (q.includes('create') && (q.includes('wallet') || q.includes('vault') || q.includes('node'))) {
      return `To create or provision a new wallet node:
1. Navigate to the **Wallet** section using the left-hand navigation sidebar.
2. Click the **Create Wallet** button.
3. Your new wallet address and BIP-39 mnemonic phrase will be cryptographically generated on the fly. Make sure to back up your recovery words!`;
    }

    // 3. SEND / RECEIVE
    if (q.includes('send') || (q.includes('transfer') && q.includes('how'))) {
      return `To dispatch a transaction:
1. Go to the main **Dashboard** using the left sidebar.
2. Click the **Send Crypto** button on the top Net Worth panel.
3. Input the destination address, transaction amount (in ETH), select your network gas speed, and sign the payload.`;
    }

    if (q.includes('receive') || (q.includes('deposit') && q.includes('how'))) {
      return `To receive assets into your secure vault:
1. Go to the main **Dashboard** using the left sidebar.
2. Click the **Receive Node** button on the top Net Worth panel.
3. This will display your public address QR code. Share the QR code or copy the text key to receive incoming deposits.`;
    }

    // 4. WALLET BALANCE & WORTH
    if (q.includes('balance') || q.includes('worth') || q.includes('portfolio') || q.includes('my fund') || (q.includes('asset') && q.includes('have'))) {
      if (!wallets || wallets.length === 0) {
        return 'No active vault wallets detected.\n\nPlease navigate to the **Wallet** page to provision a new vault address.';
      }

      const ethPrice = prices.find(p => p.symbol === 'eth')?.current_price || 3800;
      const totalEth = wallets.reduce((acc, w) => acc + (w.balance || 0), 0);
      const totalUsd = totalEth * ethPrice;

      return `**Active Vault Telemetry Index**:
• Synchronized Addresses: **${wallets.length}**
• Combined Balance: **${totalEth.toFixed(4)} ETH**
• Total Net Worth: **$${totalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD** (evaluated at $${ethPrice.toLocaleString()}/ETH).`;
    }

    // 5. TRANSACTIONS
    if (q.includes('transaction') || q.includes('history') || q.includes('ledger') || q.includes('activity')) {
      if (!transactions || transactions.length === 0) {
        return 'ledger status: empty.\n\nNo transaction records found on-chain. Go to the Dashboard and click **Send Crypto** to log transfer events.';
      }

      const recentTx = transactions.slice(0, 3);
      let txReport = `Scanning latest on-chain transaction records (Total parsed: ${transactions.length})...`;

      recentTx.forEach((tx, idx) => {
        const isIncoming = wallets.some(w => w.address.toLowerCase() === tx.receiver.toLowerCase());
        const direction = isIncoming ? 'Deposit (IN)' : 'Withdrawal (OUT)';
        const counterAddr = isIncoming ? tx.sender : tx.receiver;
        txReport += `\n\n**${idx + 1}. ${direction}**
• Amount: **${tx.amount} ETH**
• Status: **${tx.status}**
• Address: \`${counterAddr.substring(0, 12)}...\``;
      });

      return txReport;
    }

    // 6. PRICE CHECKS
    if (q.includes('price') || q.includes('how much is') || q.includes('cost of') || q.includes('valuation') || q.includes('rate')) {
      const matchCoin = prices.find(coin =>
        q.includes(coin.id.toLowerCase()) ||
        q.includes(coin.name.toLowerCase()) ||
        q.includes(coin.symbol.toLowerCase())
      );

      if (matchCoin) {
        const isUp = matchCoin.price_change_percentage_24h >= 0;
        return `**Live Price Telemetry (${matchCoin.name})**:
• Symbol: **${matchCoin.symbol.toUpperCase()}**
• Price: **$${matchCoin.current_price?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}**
• 24H Delta: **${isUp ? '▲' : '▼'} ${Math.abs(matchCoin.price_change_percentage_24h || 0).toFixed(2)}%**
• Market Cap: **$${(matchCoin.market_cap / 1e9).toFixed(2)}B**`;
      }

      return 'Which token valuation would you like to request? I track Bitcoin (BTC), Ethereum (ETH), Solana (SOL), BNB, XRP, Cardano (ADA), Dogecoin (DOGE), Chainlink (LINK), Litecoin (LTC), Avalanche (AVAX), and NEAR Protocol (NEAR).';
    }

    // 7. GAS / TPS / NETWORK SENSORS
    if (q.includes('gas') || q.includes('fee') || q.includes('tps') || q.includes('speed') || q.includes('network') || q.includes('sepolia') || q.includes('rpc')) {
      return `**Network Telemetry Status**:
• Ethereum Sepolia L1 Gas: **14 Gwei** (STABLE)
• Solana L1 TPS: **2,480 tx/sec**
• RPC Connection Mode: **Static Node Priority Tunnel**
• Fallback Layer: **Local Chain Simulator Active** (handles queries if public Sepolia RPCs rate-limit or fail)`;
    }

    // 8. CRYPTOVAULT OVERVIEW
    if (q.includes('what is') && (q.includes('cryptovault') || q.includes('neon') || q.includes('project') || q.includes('wallet'))) {
      return `**CryptoVault / Neon Wallet** is an enterprise-grade digital asset management dashboard. Key parameters:
• **Design System**: Glassmorphic cyberpunk console styling with neon cyan accent structures.
• **Security Protocol**: AES-256-GCM client-side encryption keys combined with Speakeasy TOTP Multi-Factor Authentication.
• **Reliability Layer**: Priority RPC routing backed by a zero-downtime Local Chain Simulator.
• **Price Telemetry**: Persistent WebSocket socket.io sync channels connecting directly to CoinGecko and Cointelegraph RSS feeds.`;
    }

    // 9. SECURITY / AES
    if (q.includes('aes') || q.includes('encryption') || q.includes('private key') || q.includes('secure')) {
      return `**A.E.G.I.S. Core Security Architecture**:
• **Algorithm**: AES-256-GCM.
• **Salt/IV**: Every encrypted key uses a random 12-byte Initialization Vector (IV) and a cryptographic auth tag.
• **Database Cleanliness**: Your unencrypted private keys never touch MongoDB Atlas. They are encrypted locally in Node.js, ensuring your credentials cannot be stolen from the cloud database.`;
    }

    // 10. MFA / 2FA
    if (q.includes('mfa') || q.includes('2fa') || q.includes('totp') || q.includes('speakeasy')) {
      return `**A.E.G.I.S. Two-Factor Authentication**:
• **Engine**: Speakeasy TOTP.
• **Format**: 6-digit verification code.
• **Access Control**: When active, logging in generates a short-lived 5-minute temporary token. Accessing sensitive private keys or dispatching transactions requires entering the current 2FA code to authenticate fully.`;
    }

    // 11. GREETINGS
    if (q.includes('hello') || q.includes('hi') || q.includes('hey') || q.includes('yo') || q.includes('who are you') || q.includes('greetings')) {
      return `A.E.G.I.S. (Automated Electronic Guardian & Indexing System) online.

Operator access confirmed. I am ready to process your query commands. What telemetry section shall we analyze? (Type **"help"** for available parameters).`;
    }

    // DEFAULT FALLBACK
    return `Telemetry query parameter not recognized by A.E.G.I.S. algorithms.

You can ask me:
• *"What is my balance?"* (Portfolio worth)
• *"Recent transactions"* (Ledger activity)
• *"What is the price of Solana?"* (Price check)
• *"How are my private keys stored?"* (Security details)

What parameters shall I index?`;
  };

  const handleQuickAction = (actionText) => {
    setInputValue(actionText);
    setTimeout(() => {
      const btn = document.getElementById('aegis-send-btn');
      if (btn) btn.click();
    }, 50);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    const userMessage = {
      id: Date.now(),
      sender: 'user',
      text: inputValue,
      time: new Date()
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue('');
    setIsTyping(true);

    try {
      const response = await API.post('/chat/query', { message: userMessage.text });
      if (response.data && response.data.success && response.data.text) {
        const botMessage = {
          id: Date.now() + 1,
          sender: 'bot',
          text: response.data.text,
          time: new Date()
        };
        setMessages((prev) => [...prev, botMessage]);
      } else {
        throw new Error('No response text');
      }
    } catch (error) {
      console.warn('Aegis remote service fallback triggered:', error);
      // Fallback to local rule-based NLP response
      const botText = getBotResponse(userMessage.text);
      const botMessage = {
        id: Date.now() + 1,
        sender: 'bot',
        text: botText,
        time: new Date()
      };
      setMessages((prev) => [...prev, botMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <>
      {/* SVG Chroma Key Filter to isolate the robot character by removing the black background */}
      <svg width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }}>
        <defs>
          <filter id="remove-black-bg" colorInterpolationFilters="sRGB">
            <feColorMatrix
              type="matrix"
              values="
                1 0 0 0 0
                0 1 0 0 0
                0 0 1 0 0
                3.5 3.5 3.5 0 -0.4
              "
            />
          </filter>
        </defs>
      </svg>

      {/* Smooth Holographic floating/bobbing animation styling */}
      <style>{`
        @keyframes aegisFloat {
          0% { transform: translateY(0px); }
          50% { transform: translateY(-8px); }
          100% { transform: translateY(0px); }
        }
        .aegis-float {
          animation: aegisFloat 4s ease-in-out infinite;
        }
        .aegis-video {
          filter: url(#remove-black-bg) contrast(1.05) brightness(1.05);
        }
      `}</style>

      {/* 1. FLOATING AVATAR CHARACTER TRIGGER */}
      {!isOpen && (
        <div
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-[99] flex flex-col items-center group cursor-pointer aegis-float"
          title="Open A.E.G.I.S. AI Co-Pilot"
        >
          <div className="relative h-32 w-32 flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95">
            <video
              src="/aegis_robot_animated.mp4"
              autoPlay
              loop
              muted
              playsInline
              className="h-full w-full object-cover aegis-video"
            />
          </div>
          <span className="mt-1 font-label-mono text-[8px] tracking-widest text-primary-container group-hover:text-primary uppercase scale-90 transition-all font-bold">
            A.E.G.I.S.
          </span>
        </div>
      )}

      {/* 2. GLASSMORPHIC SLIDE-OUT CHAT DRAWER */}
      <div className={`fixed top-0 right-0 h-full w-full max-w-sm md:w-[360px] bg-surface-dim/95 border-l border-outline-variant/20 shadow-[-10px_0_40px_rgba(0,0,0,0.5)] z-[98] flex flex-col transition-all duration-500 ease-in-out font-label-mono text-xs ${isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}>
        {/* Background grid scanning laser effect overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[size:100%_4px,3px_100%] pointer-events-none opacity-20"></div>

        {/* Drawer Header */}
        <header className="p-lg bg-surface-container-low border-b border-outline-variant/15 flex items-center justify-between z-10 pt-24">
          <div className="flex items-center gap-sm">
            <div className="h-16 w-16 flex items-center justify-center relative">
              <video
                src="/aegis_robot_animated.mp4"
                autoPlay
                loop
                muted
                playsInline
                style={{ filter: 'url(#remove-black-bg) contrast(1.1) brightness(1.1)' }}
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <h3 className="font-headline-lg text-primary uppercase text-[11px] font-bold tracking-widest leading-none">A.E.G.I.S. Core</h3>
              <span className="text-[8px] text-secondary-fixed-dim uppercase tracking-wider mt-0.5 inline-block font-bold">CO-PILOT INTERFACE: ONLINE</span>
            </div>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="material-symbols-outlined text-on-surface-variant hover:text-primary active:scale-90 transition-all"
          >
            chevron_right
          </button>
        </header>

        {/* Message Feeds Area */}
        <div className="flex-1 overflow-y-auto p-md space-y-md scrollbar-custom relative z-10 select-text">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col max-w-[85%] ${msg.sender === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
                }`}
            >
              <span className="text-[8px] text-outline uppercase tracking-wider mb-xs">
                {msg.sender === 'user' ? 'Operator' : 'A.E.G.I.S.'} • {new Date(msg.time).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
              <div className={`p-md rounded-lg whitespace-pre-wrap leading-relaxed shadow-md border ${msg.sender === 'user'
                ? 'bg-primary-container/10 border-primary/20 text-on-primary-container'
                : 'bg-surface-container-high/40 border-outline-variant/10 text-on-surface'
                }`}>
                {msg.text}
              </div>
            </div>
          ))}

          {/* Simulated Typing Indicator */}
          {isTyping && (
            <div className="flex flex-col max-w-[85%] mr-auto items-start">
              <span className="text-[8px] text-outline uppercase tracking-wider mb-xs">A.E.G.I.S. is calculating...</span>
              <div className="p-md rounded-lg bg-surface-container-high/40 border border-outline-variant/10 text-outline flex gap-xs items-center">
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-[bounce_0.6s_infinite_100ms]"></span>
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-[bounce_0.6s_infinite_200ms]"></span>
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-[bounce_0.6s_infinite_300ms]"></span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Actions Scrollable Row */}
        <div className="px-md py-sm bg-surface-container-lowest/50 border-t border-outline-variant/10 flex gap-xs overflow-x-auto scrollbar-none z-10">
          {[
            'Explain Blockchain',
            'Analyze Portfolio',
            'Explain Wallet',
            'Market Summary',
            'Security Check',
            'Scan Wallet',
            'Explain Gas Fees',
            'Whale Alerts',
            'Latest Crypto News',
            'Explain Cryptinel Features'
          ].map((action) => (
            <button
              key={action}
              type="button"
              onClick={() => handleQuickAction(action)}
              className="flex-shrink-0 bg-surface-container-high/60 border border-outline-variant/20 hover:border-primary-container text-on-surface-variant hover:text-primary-container font-label-mono text-[9px] px-sm py-xs rounded uppercase tracking-wider transition-all duration-300 focus:outline-none"
            >
              {action}
            </button>
          ))}
        </div>

        {/* Input Message Form */}
        <form
          onSubmit={handleSend}
          className="p-md border-t border-outline-variant/15 bg-surface-container-low/80 flex gap-sm items-center z-10"
        >
          <input
            type="text"
            className="flex-1 bg-surface-container-lowest border border-outline-variant/30 rounded py-sm px-md text-on-surface focus:outline-none focus:border-primary transition-all placeholder-on-surface-variant/50 uppercase text-[10px]"
            placeholder="INPUT TELEMETRY COMMAND..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
          />
          <button
            id="aegis-send-btn"
            type="submit"
            className="h-8 w-8 bg-primary-container text-surface-dim font-bold rounded flex items-center justify-center hover:shadow-[0_0_10px_rgba(0,245,255,0.3)] active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-sm font-bold">send</span>
          </button>
        </form>
      </div>
    </>
  );
}
