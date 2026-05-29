const crypto = require('crypto');
const dotenv = require('dotenv');

dotenv.config();

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // Standard IV length for GCM
const SALT_LENGTH = 64;
const KEY_LENGTH = 32; // 256 bits

// Retrieve the secret key from environment variables or use a secure fallback
const getSecretKey = () => {
  const secret = process.env.CRYPTO_SECRET;
  if (!secret || secret.length < 64) {
    console.warn("WARNING: CRYPTO_SECRET is not configured correctly. Using a developmental fallback.");
    return crypto.scryptSync('development-fallback-key', 'salt', KEY_LENGTH);
  }
  return Buffer.from(secret, 'hex');
};

/**
 * Encrypts cleartext using AES-256-GCM
 * @param {string} text - The plain text string to encrypt
 * @returns {object} Encrypted data containing encryptedString, iv, and authTag
 */
function encrypt(text) {
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const key = getSecretKey();
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag().toString('hex');
    
    return {
      encryptedString: encrypted,
      iv: iv.toString('hex'),
      authTag: authTag
    };
  } catch (error) {
    console.error("Encryption error:", error);
    throw new Error("Cryptographic encryption failed");
  }
}

/**
 * Decrypts ciphertext using AES-256-GCM
 * @param {string} encryptedString - The hex encrypted string
 * @param {string} iv - The hex initialization vector
 * @param {string} authTag - The hex authentication tag
 * @returns {string} The decrypted cleartext string
 */
function decrypt(encryptedString, iv, authTag) {
  try {
    const key = getSecretKey();
    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      key,
      Buffer.from(iv, 'hex')
    );
    
    decipher.setAuthTag(Buffer.from(authTag, 'hex'));
    
    let decrypted = decipher.update(encryptedString, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    console.error("Decryption error:", error);
    throw new Error("Cryptographic decryption failed (unauthorized tampering or wrong key)");
  }
}

module.exports = {
  encrypt,
  decrypt
};
