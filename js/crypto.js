/**
 * Zero-Knowledge Client-Side Cryptography Module
 * Algorithm: AES-256-GCM + PBKDF2 (HMAC-SHA256, 310,000 iterations)
 * Used by both the public GitHub Pages viewer and the local Admin encryptor.
 */

const PortfolioCrypto = (() => {
  const ITERATIONS = 310000;
  const SALT_BYTES = 16;
  const IV_BYTES = 12;

  function toBase64(uint8) {
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < uint8.length; i += chunkSize) {
      const slice = uint8.subarray(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, slice);
    }
    return btoa(binary);
  }

  function fromBase64(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  async function deriveKey(password, saltBytes, usages) {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      enc.encode(password),
      { name: "PBKDF2" },
      false,
      ["deriveKey"]
    );

    return crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: saltBytes,
        iterations: ITERATIONS,
        hash: "SHA-256",
      },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      usages
    );
  }

  async function encryptJSON(dataObj, password) {
    if (!password || password.length < 4) {
      throw new Error("Password minimal 4 karakter.");
    }
    const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const key = await deriveKey(password, salt, ["encrypt"]);

    const plaintextBytes = new TextEncoder().encode(JSON.stringify(dataObj));
    const cipherBuffer = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      plaintextBytes
    );

    const updatedAt = new Date().toISOString();
    const versionBytes = crypto.getRandomValues(new Uint8Array(8));
    const version = Array.from(versionBytes, (b) => b.toString(16).padStart(2, "0")).join("");

    return {
      format: "darktech-aes256gcm-v1",
      iterations: ITERATIONS,
      version,
      updatedAt,
      salt: toBase64(salt),
      iv: toBase64(iv),
      ciphertext: toBase64(new Uint8Array(cipherBuffer)),
    };
  }

  async function decryptJSON(encryptedBundle, password) {
    if (!encryptedBundle || !encryptedBundle.ciphertext || !encryptedBundle.salt || !encryptedBundle.iv) {
      throw new Error("Format file terenkripsi tidak valid.");
    }

    const salt = fromBase64(encryptedBundle.salt);
    const iv = fromBase64(encryptedBundle.iv);
    const ciphertext = fromBase64(encryptedBundle.ciphertext);
    const iterations = encryptedBundle.iterations || ITERATIONS;

    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      enc.encode(password),
      { name: "PBKDF2" },
      false,
      ["deriveKey"]
    );

    const key = await crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt,
        iterations,
        hash: "SHA-256",
      },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );

    const plainBuffer = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext
    );

    const plainText = new TextDecoder().decode(plainBuffer);
    return JSON.parse(plainText);
  }

  return {
    encryptJSON,
    decryptJSON,
  };
})();
