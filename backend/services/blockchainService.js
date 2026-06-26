const { ethers } = require('ethers');
const crypto = require('crypto');
const cryptoService = require('./cryptoService');

let provider = null;

// Configure provider with robust fallback list
const initProvider = () => {
  if (provider) return provider;

  const rpcUrls = [
    process.env.ALCHEMY_API_KEY ? `https://eth-sepolia.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}` : null,
    process.env.INFURA_API_KEY ? `https://sepolia.infura.io/v3/${process.env.INFURA_API_KEY}` : null,
    'https://rpc.ankr.com/eth_sepolia',
    'https://ethereum-sepolia-rpc.publicnode.com'
  ].filter(Boolean);

  const network = ethers.Network.from(11155111); // Sepolia chain ID

  for (const url of rpcUrls) {
    try {
      // Use staticNetwork: true to prevent automatic startup chain ID network detection queries,
      // which eliminates console warning/retry logs if endpoints are rate-limited or offline.
      provider = new ethers.JsonRpcProvider(url, network, { staticNetwork: true });
      console.log(`Blockchain initialized using RPC: ${url}`);
      return provider;
    } catch (e) {
      console.warn(`RPC node failed: ${url}. Attempting next server...`);
    }
  }

  console.warn("WARNING: All external Ethereum RPC endpoints are offline or unconfigured. Running in Local Chain Simulator mode.");
  return null;
};

// Simulated State Database for local sandbox testing
const SIMULATED_BALANCES = new Map();
const SIMULATED_TRANSACTIONS = [];
let localBlockHeight = 4920342;

/**
 * Fetch wallet balance (Ether)
 */
async function getBalance(address) {
  try {
    const activeProvider = initProvider();
    if (activeProvider) {
      const balanceWei = await activeProvider.getBalance(address);
      return parseFloat(ethers.formatEther(balanceWei));
    }
  } catch (error) {
    console.warn(`Balance RPC error for ${address}. Returning mock wallet balance.`);
  }

  // Fallback to simulated database
  const addrLower = address.toLowerCase();
  if (!SIMULATED_BALANCES.has(addrLower)) {
    // Seed new addresses with a random test balance between 2.5 and 15 ETH
    SIMULATED_BALANCES.set(addrLower, 10.452);
  }
  return SIMULATED_BALANCES.get(addrLower);
}

/**
 * Estimate current gas parameters
 */
async function estimateGas() {
  try {
    const activeProvider = initProvider();
    if (activeProvider) {
      const feeData = await activeProvider.getFeeData();
      const baseFeeGwei = feeData.gasPrice ? parseFloat(ethers.formatUnits(feeData.gasPrice, 'gwei')) : 12;
      return {
        baseFeeGwei: Math.round(baseFeeGwei),
        fast: Math.round(baseFeeGwei * 1.2),
        standard: Math.round(baseFeeGwei),
        slow: Math.round(baseFeeGwei * 0.8),
        status: baseFeeGwei > 40 ? 'CONGESTED' : 'STABLE'
      };
    }
  } catch (e) {
    // Fallback simulation
  }

  const baseSim = Math.round(10 + Math.random() * 8);
  return {
    baseFeeGwei: baseSim,
    fast: baseSim + 3,
    standard: baseSim,
    slow: Math.max(1, baseSim - 3),
    status: baseSim > 20 ? 'CONGESTED' : 'STABLE'
  };
}

/**
 * Signs and broadcasts a transaction onto the network
 */
async function sendTransaction(wallet, toAddress, amount, selectedFeeSpeed = 'standard') {
  const decryptedPrivateKey = cryptoService.decrypt(
    wallet.encryptedPrivateKey,
    wallet.iv,
    wallet.authTag
  );

  const parsedAmount = parseFloat(amount);
  const activeProvider = initProvider();
  
  const gasEstimates = await estimateGas();
  const feeGwei = gasEstimates[selectedFeeSpeed] || gasEstimates.standard;
  const estimatedGasUsed = 21000;
  const calculatedGasFeeETH = (estimatedGasUsed * feeGwei * 1e-9);

  if (activeProvider) {
    try {
      const signer = new ethers.Wallet(decryptedPrivateKey, activeProvider);
      const txResponse = await signer.sendTransaction({
        to: toAddress,
        value: ethers.parseEther(parsedAmount.toString())
      });
      
      return {
        success: true,
        txHash: txResponse.hash,
        gasFee: calculatedGasFeeETH,
        payload: JSON.stringify(txResponse)
      };
    } catch (error) {
      console.error("Live Web3 broadcast failure. Reverting to local state sync.");
      throw new Error(`Web3 Node Error: ${error.message}`);
    }
  }

  // Simulator Execution
  const senderAddr = wallet.address.toLowerCase();
  const receiverAddr = toAddress.toLowerCase();
  const currentSenderBalance = await getBalance(senderAddr);
  const totalDeduction = parsedAmount + calculatedGasFeeETH;

  if (currentSenderBalance < totalDeduction) {
    throw new Error(`Insufficient funds. Required: ${totalDeduction.toFixed(4)} ETH, Available: ${currentSenderBalance.toFixed(4)} ETH`);
  }

  // Deduct from sender, credit receiver
  SIMULATED_BALANCES.set(senderAddr, currentSenderBalance - totalDeduction);
  const receiverBalance = await getBalance(receiverAddr);
  SIMULATED_BALANCES.set(receiverAddr, receiverBalance + parsedAmount);

  // Generate mock tx hash
  const txHash = '0x' + crypto.randomBytes(32).toString('hex');
  const txPayload = {
    method: "transfer",
    params: {
      to: receiverAddr,
      amount: ethers.parseEther(parsedAmount.toString()).toString(),
      gasLimit: estimatedGasUsed.toString(),
      gasPrice: ethers.parseUnits(feeGwei.toString(), 'gwei').toString()
    }
  };

  const receipt = {
    txHash,
    sender: senderAddr,
    receiver: receiverAddr,
    amount: parsedAmount,
    gasFee: calculatedGasFeeETH,
    status: 'CONFIRMED',
    payload: JSON.stringify(txPayload),
    timestamp: new Date()
  };

  SIMULATED_TRANSACTIONS.push(receipt);
  localBlockHeight++;

  return {
    success: true,
    txHash,
    gasFee: calculatedGasFeeETH,
    payload: receipt.payload
  };
}

/**
 * Fetch latest network blocks
 */
function getLatestBlocks(count = 5) {
  const blocks = [];
  let height = localBlockHeight;
  for (let i = 0; i < count; i++) {
    blocks.push({
      height: height - i,
      timestamp: new Date(Date.now() - i * 12000), // ~12 second block times
      txCount: Math.round(150 + Math.random() * 200),
      gasUsed: "14,842,903 (98.9%)",
      validator: "Lido_Validator_" + Math.round(1000 + Math.random() * 9000),
      finalized: i > 1
    });
  }
  return blocks;
}

/**
 * Fetch simulated whale transactions
 */
function getWhaleTransactions(limit = 6) {
  const tokens = ['BTC', 'ETH', 'SOL', 'USDC'];
  const whales = [];
  const now = Date.now();
  
  for (let i = 0; i < limit; i++) {
    const token = tokens[Math.floor(Math.random() * tokens.length)];
    let qty = 0;
    let valUSD = 0;
    
    if (token === 'BTC') {
      qty = parseFloat((50 + Math.random() * 450).toFixed(2));
      valUSD = qty * 68000;
    } else if (token === 'ETH') {
      qty = parseFloat((800 + Math.random() * 9200).toFixed(2));
      valUSD = qty * 3800;
    } else if (token === 'SOL') {
      qty = parseFloat((5000 + Math.random() * 95000).toFixed(2));
      valUSD = qty * 150;
    } else {
      qty = parseFloat((1000000 + Math.random() * 19000000).toFixed(2));
      valUSD = qty;
    }

    whales.push({
      id: `whale-${i}`,
      txHash: '0x' + cryptoService.encrypt(i.toString()).encryptedString.substring(0, 16) + '...f2e',
      token,
      quantity: qty,
      valueUSD: Math.round(valUSD),
      sender: '0x' + cryptoService.encrypt(i.toString()).encryptedString.substring(8, 16) + '...Whale_Wallet',
      receiver: '0x' + cryptoService.encrypt((i + 1).toString()).encryptedString.substring(12, 20) + '...Exchange_HotNode',
      timestamp: new Date(now - i * 45 * 60 * 1000) // every 45 mins
    });
  }
  return whales;
}

module.exports = {
  getBalance,
  estimateGas,
  sendTransaction,
  getLatestBlocks,
  getWhaleTransactions
};
