// Password-protected project files. Uses the browser's built-in Web Crypto
// (works offline and from file://): PBKDF2-SHA-256 turns the password into an
// AES-256-GCM key; GCM also detects a wrong password or a damaged file.
//
// File format (JSON, so it still opens as "a Planner file"):
//   { "planner": "encrypted", "version": 1, "kdf": "PBKDF2-SHA-256",
//     "iterations": 600000, "salt": b64, "iv": b64, "data": b64 }

const ITERATIONS = 600_000;
const enc = new TextEncoder();
const dec = new TextDecoder();

export interface EncryptedFile {
  planner: 'encrypted';
  version: 1;
  kdf: 'PBKDF2-SHA-256';
  iterations: number;
  salt: string;
  iv: string;
  data: string;
}

export class WrongPasswordError extends Error {
  constructor() {
    super('That password does not open this file.');
  }
}

const b64 = (u: Uint8Array) => {
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export function isEncrypted(raw: unknown): raw is EncryptedFile {
  return typeof raw === 'object' && raw !== null && (raw as { planner?: unknown }).planner === 'encrypted';
}

async function keyFor(password: string, salt: Uint8Array, iterations: number) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** Encrypt a project's JSON text into the file text. */
export async function encryptText(plain: string, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(password, salt, ITERATIONS);
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plain)));
  const file: EncryptedFile = { planner: 'encrypted', version: 1, kdf: 'PBKDF2-SHA-256', iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), data: b64(data) };
  return JSON.stringify(file, null, 2);
}

/** Decrypt a parsed encrypted file back to the project's JSON text. */
export async function decryptFile(file: EncryptedFile, password: string): Promise<string> {
  if (file.version !== 1 || file.kdf !== 'PBKDF2-SHA-256') throw new Error('This file was protected by a newer version of Planner.');
  const key = await keyFor(password, unb64(file.salt), file.iterations);
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(file.iv) as BufferSource }, key, unb64(file.data) as BufferSource);
    return dec.decode(plain);
  } catch {
    throw new WrongPasswordError();
  }
}
