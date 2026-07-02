# CryptoVault – Cryptography Wallet & Portfolio Tracker

CryptoVault is an enterprise-grade, high-fidelity MERN-stack digital asset management dashboard. It delivers secure cryptographic wallet provisioning, BIP-39 mnemonic phrase management, automated multi-wallet portfolio worth indexing, live network gas monitoring, smart money whale scanning, and dual-factor account defenses. 

Visual aesthetics are rooted in a hyper-modern dark-terminal cyberpunk styling system inspired by Stitch designers, utilizing glassmorphic transparent elevation cards, floating vector shards, neon cyan laser scan-lines, and responsive graph interfaces.

---

## Technical Architecture Blueprint

```mermaid
graph TD
  User[Client Browser / Visual UI] -->|Web3 RPC / REST API| Express[Express Node Backend]
  User -->|Real-Time WS Connection| SocketIO[Socket.io Hub]
  Express -->|AES-256-GCM Decrypt| Crypto[Crypto Security Module]
  Express -->|Ethers.js Sepolia Network RPC| Blockchain[Ethereum Chain Node]
  Express -->|Axios REST Queries| CoinGecko[CoinGecko Price Cache]
  Express -->|Mongoose Collections Models| MongoDB[(MongoDB Database)]
  SocketIO -->|Live Price Signals Feed| User
```

---

## Core Security Implementations

1. **Cryptographic Key Defense (`AES-256-GCM`):**
   Private keys are never saved in cleartext format. Node-side encryption translates keys using random 12-byte initialization vectors (IVs) and appends cryptographic integrity auth tags. The master key is derived from standard environment secret strings or user credentials.
2. **Two-Factor Terminal Authentication (MFA):**
   Integrates `Speakeasy` engine generating time-based TOTP tokens. Access attempts on MFA-active accounts require a password verification phase first, issuing a brief 5-minute transient JWT, which is checked with a 6-digit TOTP validation step before full auth keys are generated.
3. **Session Token Rotation:**
   Employs brief 1-hour JWT access keys and long-duration 7-day Refresh tokens. Axios interceptors detect expired access tokens and query background rotations silently without interrupting workflows.
4. **Endpoint Rate Limiting & Cleanse:**
   `express-rate-limit` prevents brute-force credential challenges by restricting IPs. Express routes clean inputs preventing Mongo Injection attacks or XSS injections.

---

## Detailed Local Setup Guide

### Prerequisites
- **Node.js:** v18.0.0 or higher (v26 verified)
- **MongoDB:** MongoDB Atlas Connection string

### 1. Environment Configurations
Create a configuration file `/backend/.env` under the server directory (already templated):
```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/cryptovault?retryWrites=true&w=majority
JWT_SECRET=your_jwt_secret_key_hex
JWT_REFRESH_SECRET=your_jwt_refresh_secret_key_hex
CRYPTO_SECRET=64_character_hexadecimal_string
COINGECKO_API_KEY=your_coingecko_demo_key
INFURA_API_KEY=your_infura_key
ALCHEMY_API_KEY=your_alchemy_key
```

### 2. Manual Installation & Bootstrapping
Launch both service nodes side-by-side using shell terminals:

**To start the Backend Node:**
```bash
cd backend
npm install
npm start
```
*Note: The backend starts on port `5000` and initializes the automated CoinGecko price cache updates every 30 seconds.*

**To start the Frontend Node:**
```bash
cd frontend
npm install
npm run dev
```
*Note: The Vite React server boots up on `http://localhost:5173`. Access this address in a browser to run the interface.*

# Email Service
RESEND_API_KEY=your_resend_api_key
EMAIL_FROM=CryptoVault <noreply@yourdomain.com>

---

## Containerized Orchestration (Docker Compose)
To run the entire ecosystem (Backend REST servers, Nginx React hosts) as a unified background stack pointing to your cloud MongoDB instance:

**Build and execute the containers:**
```bash
docker-compose up --build -d
```
- **Frontend Dashboard Access:** `http://localhost` (Port 80)
- **Backend API Access:** `http://localhost:5000`

**To tear down active docker nodes:**
```bash
docker-compose down
```

