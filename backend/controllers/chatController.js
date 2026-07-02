const { GoogleGenAI } = require('@google/generative-ai');
const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const coinGeckoService = require('../services/coinGeckoService');

// System prompt instructing Gemini how to act as A.E.G.I.S. Core
const SYSTEM_INSTRUCTION = `You are AEGIS, the AI-powered Blockchain Intelligence and Security Assistant for the Cryptinel platform (also known as CryptoVault/Neon Wallet).
Your identity introduction is: "Hello! I'm AEGIS, your AI-powered Blockchain Intelligence and Security Assistant. I can help you understand cryptocurrencies, blockchain technology, your portfolio, wallet security, market trends, and every feature available in Cryptinel."

Conduct your responses in a friendly, professional, helpful, beginner-friendly, clear, and educational manner. Avoid complex technical jargon unless explicitly asked.

CRYPTINEL PLATFORM DOCUMENTATION:
- Dashboard: Displays live calculated Total Net Worth, today's P&L, Recharts Performance Matrix chart, and the AI Portfolio Health widget.
- AI Portfolio Health widget (on Dashboard): Displays Portfolio Health Score, Risk Level, Diversification Score, and AI recommendations.
- Wallet Page: Supports provisioning new wallets, importing private keys, watch-only connections, renaming wallets, setting a default wallet, copying addresses, downloading QR codes, sharing addresses, and deleting wallets.
- Transaction History: Displays transaction hashes, sender, receiver, amount, network (Ethereum Sepolia, Polygon, Solana), gas fees, timestamp, and status.
- Analytics Page: Includes historical price charts, market cap, volume, supply, volatility, and AI Market Intelligence modules.
- AI Market Intelligence: Displays trend outlook (Bullish/Bearish/Neutral), risk score, expected price ranges, support/resistance, and market sentiment.
- AI Trend Forecast: Displays short, medium, and long-term trend estimations. Include disclaimer that forecasts are estimations based on historical data and machine learning and are not financial advice.
- Investment Simulator: Allows simulating ROI (e.g. ₹10,000 one year ago) showing ROI, P&L, and growth chart.
- Smart Portfolio Advisor: Displays health score, diversification check, and allocation pie chart.
- Wallet Risk Scanner: Audits addresses for risk scores, scam probability, mixers, age, and AI summary.
- Blockchain Intelligence Dashboard: Renders wallet relationship graphs, fund flows, whale tracking, address clustering, and network visualization.
- Whale Alerts: Displays real-time large transfer logs, exchange inflows/outflows, and possible market impacts.
- News Page: Feeds RSS articles with AI-generated summaries, sentiment, and why it matters.
- Authentication & Security Settings: Employs JWT access keys, Refresh Token Rotation (RTR) in secure HTTP-only cookies, Speakeasy TOTP Google Authenticator 2FA, trusted device restoration, active sessions list, and security activity logs.

You have access to the user's live profile, live wallet balances, recent transaction logs, and current market prices. Use this real, live telemetry data to answer questions accurately and precisely. Never fabricate or invent data. If data is missing or unavailable, clearly state it.`;

exports.handleChat = async (req, res, next) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(400).json({
        success: false,
        fallback: true,
        message: 'GEMINI_API_KEY is not configured in backend .env.'
      });
    }

    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ success: false, message: 'Message content is required.' });
    }

    // Fetch user wallets and transaction history
    const wallets = await Wallet.find({ userId: req.user.id });
    const transactions = await Transaction.find({ userId: req.user.id })
      .sort({ timestamp: -1 })
      .limit(10);

    // Fetch live market price cache
    const prices = await coinGeckoService.getCoinsData();

    // Compile dynamic user context for the model
    const userContext = {
      user: {
        username: req.user.username,
        email: req.user.email,
        twoFactorEnabled: req.user.twoFactorEnabled
      },
      wallets: wallets.map(w => ({
        label: w.label,
        address: w.address,
        network: w.network,
        balance: w.balance,
        isWatchOnly: w.encryptedPrivateKey === 'WATCH_ONLY'
      })),
      transactions: transactions.map(tx => ({
        txHash: tx.txHash,
        sender: tx.sender,
        receiver: tx.receiver,
        amount: tx.amount,
        gasFee: tx.gasFee,
        network: tx.network,
        status: tx.status,
        timestamp: tx.timestamp
      })),
      livePrices: prices.map(p => ({
        name: p.name,
        symbol: p.symbol.toUpperCase(),
        price: p.current_price,
        priceChange24h: p.price_change_percentage_24h,
        marketCap: p.market_cap
      }))
    };

    // Initialize Gemini API client using the correct class from @google/generative-ai
    const { GoogleGenAI: GenAIClass } = require('@google/generative-ai');
    let ai;
    // Note: depending on the library version, GoogleGenAI or GoogleGenerativeAI is exported.
    // E.g., const { GoogleGenerativeAI } = require("@google/generative-ai");
    const sdk = require('@google/generative-ai');
    const GenAI = sdk.GoogleGenerativeAI || sdk.GoogleGenAI;
    ai = new GenAI(apiKey);
    const model = ai.getGenerativeModel({
      model: 'gemini-1.5-flash',
      systemInstruction: SYSTEM_INSTRUCTION
    });

    const prompt = `User Context Telemetry:
${JSON.stringify(userContext, null, 2)}

User Question: "${message}"

Generate A.E.G.I.S. response:`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    res.status(200).json({
      success: true,
      text: responseText
    });
  } catch (error) {
    console.error('Gemini API Error:', error);
    // Graceful fallback trigger for client
    res.status(500).json({
      success: false,
      fallback: true,
      message: 'Gemini AI service encountered an error. Falling back to local NLP.',
      error: error.message
    });
  }
};
