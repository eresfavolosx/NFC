/**
 * Free RFC 6238 TOTP (Time-Based One-Time Password) Engine for Tocaito / NFC Tag Manager
 * 100% Free ($0 forever) — Zero SMS costs or external paid identity tiers.
 * Fully compatible with Google Authenticator, Apple Passwords, Microsoft Authenticator, Authy, and 1Password.
 */

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const SESSION_2FA_KEY = 'nfc_2fa_session_verified';
const TRUSTED_2FA_STORAGE_KEY = 'nfc_2fa_trusted_devices_v1';

const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
];

function encodeUtf8Bytes(input) {
    const str = String(input ?? '');
    if (typeof TextEncoder !== 'undefined') {
        return Array.from(new TextEncoder().encode(str));
    }
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
        let code = str.charCodeAt(i);
        if (code < 0x80) {
            bytes.push(code);
        } else if (code < 0x800) {
            bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
        } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
            const low = str.charCodeAt(++i);
            const cp = 0x10000 + (((code - 0xd800) << 10) | (low - 0xdc00));
            bytes.push(
                0xf0 | (cp >> 18),
                0x80 | ((cp >> 12) & 0x3f),
                0x80 | ((cp >> 6) & 0x3f),
                0x80 | (cp & 0x3f)
            );
        } else {
            bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
        }
    }
    return bytes;
}

/**
 * Synchronous pure-JS FIPS 180-4 SHA-256 hex digest for synchronous route-guard trust checks.
 */
function sha256Hex(input) {
    const bytes = encodeUtf8Bytes(input);
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length + 8) % 64 !== 0) {
        bytes.push(0);
    }
    const highBits = Math.floor(bitLen / 0x100000000);
    const lowBits = bitLen >>> 0;
    for (let i = 3; i >= 0; i--) bytes.push((highBits >>> (i * 8)) & 0xff);
    for (let i = 3; i >= 0; i--) bytes.push((lowBits >>> (i * 8)) & 0xff);

    const H = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
        0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const W = new Array(64);
    const rotr = (v, n) => (v >>> n) | (v << (32 - n));

    for (let offset = 0; offset < bytes.length; offset += 64) {
        for (let i = 0; i < 16; i++) {
            const j = offset + i * 4;
            W[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
        }
        for (let i = 16; i < 64; i++) {
            const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
            const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
            W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
        }

        let [a, b, c, d, e, f, g, h] = H;
        for (let i = 0; i < 64; i++) {
            const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
            const ch = (e & f) ^ (~e & g);
            const temp1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
            const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
            const maj = (a & b) ^ (a & c) ^ (b & c);
            const temp2 = (S0 + maj) >>> 0;

            h = g;
            g = f;
            f = e;
            e = (d + temp1) >>> 0;
            d = c;
            c = b;
            b = a;
            a = (temp1 + temp2) >>> 0;
        }

        H[0] = (H[0] + a) >>> 0;
        H[1] = (H[1] + b) >>> 0;
        H[2] = (H[2] + c) >>> 0;
        H[3] = (H[3] + d) >>> 0;
        H[4] = (H[4] + e) >>> 0;
        H[5] = (H[5] + f) >>> 0;
        H[6] = (H[6] + g) >>> 0;
        H[7] = (H[7] + h) >>> 0;
    }

    return H.map(w => (w >>> 0).toString(16).padStart(8, '0')).join('');
}

function getSessionStorageSafe(storage) {
    if (storage !== undefined) return storage;
    try {
        if (typeof window !== 'undefined' && window.sessionStorage) return window.sessionStorage;
        if (typeof globalThis !== 'undefined' && globalThis.sessionStorage) return globalThis.sessionStorage;
    } catch {}
    return null;
}

function getLocalStorageSafe(storage) {
    if (storage !== undefined) return storage;
    try {
        if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
        if (typeof globalThis !== 'undefined' && globalThis.localStorage) return globalThis.localStorage;
    } catch {}
    return null;
}

function getSecureRandomBytes(length) {
    if (typeof globalThis === 'undefined' || !globalThis.crypto?.getRandomValues) {
        throw new Error('Cryptographically secure random generator (crypto.getRandomValues) is unavailable.');
    }
    const random = new Uint8Array(length);
    globalThis.crypto.getRandomValues(random);
    return random;
}

/**
 * Generate a cryptographically secure Base32 secret (32 chars = 160 bits).
 */
export function generateTotpSecret(length = 32) {
    const random = getSecureRandomBytes(length);
    let out = '';
    for (let i = 0; i < length; i++) {
        out += BASE32_ALPHABET[random[i] % BASE32_ALPHABET.length];
    }
    return out;
}

/**
 * Decode an RFC 4648 Base32 secret into raw bytes.
 */
export function base32ToBytes(secret = '') {
    const clean = String(secret ?? '').toUpperCase().replace(/[^A-Z2-7]/g, '');
    const bytes = [];
    let bits = 0;
    let value = 0;

    for (let i = 0; i < clean.length; i++) {
        const idx = BASE32_ALPHABET.indexOf(clean[i]);
        if (idx === -1) continue;
        value = (value << 5) | idx;
        bits += 5;
        if (bits >= 8) {
            bytes.push((value >>> (bits - 8)) & 0xff);
            bits -= 8;
        }
    }
    return new Uint8Array(bytes);
}

/**
 * Generate a 6-digit RFC 6238 TOTP code using Web Crypto HMAC-SHA1.
 */
export async function generateTotpCode(secret, timestampMs = Date.now()) {
    const keyBytes = base32ToBytes(secret);
    if (keyBytes.length === 0) {
        throw new Error('Invalid TOTP secret');
    }

    const step = Math.floor(timestampMs / 1000 / 30);
    const counter = new Uint8Array(8);
    let tmp = step;
    for (let i = 7; i >= 0; i--) {
        counter[i] = tmp & 0xff;
        tmp = Math.floor(tmp / 256);
    }

    const key = await globalThis.crypto.subtle.importKey(
        'raw',
        keyBytes.slice(),
        { name: 'HMAC', hash: 'SHA-1' },
        false,
        ['sign']
    );
    const signature = await globalThis.crypto.subtle.sign('HMAC', key, counter);
    const hmac = new Uint8Array(signature);
    const offset = hmac[hmac.length - 1] & 0x0f;
    const binary =
        ((hmac[offset] & 0x7f) << 24) |
        ((hmac[offset + 1] & 0xff) << 16) |
        ((hmac[offset + 2] & 0xff) << 8) |
        (hmac[offset + 3] & 0xff);

    return String(binary % 1_000_000).padStart(6, '0');
}

/**
 * Verify a 6-digit TOTP code across [-windowSteps, +windowSteps] 30-second steps.
 */
export async function verifyTotpCode(secret, inputCode, windowSteps = 1, timestampMs = Date.now()) {
    if (!secret || !inputCode) return false;
    const clean = String(inputCode).replace(/\D/g, '');
    if (!/^\d{6}$/.test(clean) || base32ToBytes(secret).length === 0) {
        return false;
    }

    for (let stepOffset = -windowSteps; stepOffset <= windowSteps; stepOffset++) {
        try {
            const candidate = await generateTotpCode(secret, timestampMs + stepOffset * 30_000);
            if (candidate === clean) {
                return true;
            }
        } catch {
            // Ignore individual step failure
        }
    }
    return false;
}

/**
 * Generate 8 emergency backup codes.
 */
export function generateBackupCodes(count = 8) {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const codes = [];
    const random = getSecureRandomBytes(count * 8);

    for (let i = 0; i < count; i++) {
        let part1 = '';
        let part2 = '';
        for (let j = 0; j < 4; j++) {
            part1 += alphabet[random[i * 8 + j] % alphabet.length];
            part2 += alphabet[random[i * 8 + j + 4] % alphabet.length];
        }
        codes.push(`${part1}-${part2}`);
    }
    return codes;
}

/**
 * Verify and consume a backup code.
 */
export function verifyAndConsumeBackupCode(inputCode, availableCodes = []) {
    if (!inputCode || !Array.isArray(availableCodes) || availableCodes.length === 0) {
        return { valid: false, remainingCodes: availableCodes };
    }
    const cleanInput = String(inputCode).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const foundIndex = availableCodes.findIndex(code => {
        const cleanSaved = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
        return cleanSaved === cleanInput;
    });

    if (foundIndex === -1) {
        return { valid: false, remainingCodes: availableCodes };
    }

    const remainingCodes = [...availableCodes];
    remainingCodes.splice(foundIndex, 1);
    return { valid: true, remainingCodes };
}

/**
 * Build standard otpauth:// URI for Authenticator Apps.
 */
export function buildOtpAuthUri(secret, accountEmail = 'user', issuer = 'Tocaito') {
    const cleanSecret = String(secret ?? '').toUpperCase().replace(/[^A-Z2-7]/g, '');
    const cleanIssuer = String(issuer ?? '').trim() || 'Tocaito';
    const cleanAccount = String(accountEmail ?? '').trim() || 'user';
    const label = `${encodeURIComponent(cleanIssuer)}:${encodeURIComponent(cleanAccount)}`;
    const params = new URLSearchParams({
        secret: cleanSecret,
        issuer: cleanIssuer,
        algorithm: 'SHA1',
        digits: '6',
        period: '30',
    });
    return `otpauth://totp/${label}?${params.toString()}`;
}

/**
 * Return seconds remaining in the current 30-second TOTP cycle (1..30).
 */
export function getTotpSecondsRemaining(timestampMs = Date.now()) {
    const elapsed = Math.floor(timestampMs / 1000) % 30;
    return 30 - elapsed;
}

function getSessionKey(uid) {
    return uid ? `${SESSION_2FA_KEY}:${uid}` : SESSION_2FA_KEY;
}

export function isSession2FAVerified(uid = null, storage = undefined) {
    const store = getSessionStorageSafe(storage);
    if (!store) return false;
    try {
        return store.getItem(getSessionKey(uid)) === 'true';
    } catch {
        return false;
    }
}

export function markSession2FAVerified(uid = null, storage = undefined) {
    const store = getSessionStorageSafe(storage);
    if (!store) return;
    try {
        store.setItem(getSessionKey(uid), 'true');
    } catch {}
}

export function clearSession2FAVerification(uid = null, storage = undefined) {
    const store = getSessionStorageSafe(storage);
    if (!store) return;
    try {
        if (uid) {
            store.removeItem(getSessionKey(uid));
        } else {
            for (let i = store.length - 1; i >= 0; i--) {
                const key = store.key(i);
                if (key === SESSION_2FA_KEY || key?.startsWith(`${SESSION_2FA_KEY}:`)) {
                    store.removeItem(key);
                }
            }
        }
    } catch {}
}

function readTrustedDevicesMap(store) {
    if (!store) return {};
    try {
        const raw = store.getItem(TRUSTED_2FA_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
        return parsed;
    } catch {
        return {};
    }
}

/**
 * Compute a deterministic non-reversible SHA-256 fingerprint binding device trust to uid + secret + enabledAt.
 */
export function compute2FATrustFingerprint(uid, security2FA) {
    const cleanUid = typeof uid === 'string' ? uid.trim() : '';
    const cleanSecret = typeof security2FA?.secret === 'string' ? security2FA.secret.trim() : '';
    if (!cleanUid || !security2FA?.enabled || !cleanSecret) return null;
    const enabledAt = typeof security2FA?.enabledAt === 'string' ? security2FA.enabledAt.trim() : '';
    return sha256Hex(`tocaito:2fa-device-trust:v1:${cleanUid}:${cleanSecret}:${enabledAt}`);
}

/**
 * Return `{ trustedAt }` if the current device holds a valid persistent 2FA trust entry for uid, else `null`.
 */
export function getTrusted2FADeviceInfo(uid, security2FA, storage = undefined) {
    const store = getLocalStorageSafe(storage);
    const expected = compute2FATrustFingerprint(uid, security2FA);
    if (!store || !expected) return null;

    const map = readTrustedDevicesMap(store);
    const entry = map[uid];
    if (!entry || typeof entry !== 'object' || typeof entry.fingerprint !== 'string') {
        return null;
    }
    if (entry.fingerprint !== expected) {
        return null;
    }
    return {
        trustedAt: typeof entry.trustedAt === 'string' ? entry.trustedAt : null
    };
}

/**
 * Check whether the current device is persistently trusted to skip 2FA for uid.
 */
export function isTrusted2FADevice(uid, security2FA, storage = undefined) {
    return Boolean(getTrusted2FADeviceInfo(uid, security2FA, storage));
}

/**
 * Persist a cryptographic per-device 2FA trust fingerprint in localStorage (never storing the TOTP secret).
 */
export function trustCurrent2FADevice(uid, security2FA, storage = undefined) {
    const store = getLocalStorageSafe(storage);
    const fingerprint = compute2FATrustFingerprint(uid, security2FA);
    if (!store || !fingerprint) return false;

    try {
        const map = readTrustedDevicesMap(store);
        map[uid] = {
            version: 1,
            fingerprint,
            trustedAt: new Date().toISOString()
        };
        store.setItem(TRUSTED_2FA_STORAGE_KEY, JSON.stringify(map));
        if (storage === undefined) {
            markSession2FAVerified(uid);
        }
        return true;
    } catch {
        return false;
    }
}

/**
 * Remove persistent per-device 2FA trust for uid (or clear the entire trusted device map when uid is omitted/null).
 */
export function clearTrusted2FADevice(uid = null, storage = undefined) {
    const store = getLocalStorageSafe(storage);
    if (!store) return;
    try {
        if (!uid) {
            store.removeItem(TRUSTED_2FA_STORAGE_KEY);
            return;
        }
        const map = readTrustedDevicesMap(store);
        if (Object.prototype.hasOwnProperty.call(map, uid)) {
            delete map[uid];
            if (Object.keys(map).length === 0) {
                store.removeItem(TRUSTED_2FA_STORAGE_KEY);
            } else {
                store.setItem(TRUSTED_2FA_STORAGE_KEY, JSON.stringify(map));
            }
        }
    } catch {}
}

/**
 * Return true if uid passed 2FA in the current session OR on this persistently trusted device.
 */
export function is2FAVerified(uid, security2FA, { sessionStorage: sStore, localStorage: lStore } = {}) {
    return isSession2FAVerified(uid, sStore) || isTrusted2FADevice(uid, security2FA, lStore);
}
