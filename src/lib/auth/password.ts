import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

/**
 * Password hashing with scrypt from Node's standard crypto library — a
 * memory-hard KDF, no native add-on to build on Vercel. Format:
 *   scrypt$<N>$<r>$<p>$<salt b64>$<hash b64>
 * Parameters are stored with the hash, so they can be raised later and old
 * hashes still verify.
 */

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

const N = 2 ** 15;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;
const MAX_MEM = 128 * N * R * 2;

export const MIN_PASSWORD_LENGTH = 10;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, { N, r: R, p: P, maxmem: MAX_MEM });
  return ["scrypt", N, R, P, salt.toString("base64"), hash.toString("base64")].join("$");
}

/**
 * Bounds for parameters read back from a stored hash. The stored string is
 * data, not trusted input: without limits a corrupted or planted hash
 * (huge N, giant salt/hash) turns one login attempt into a memory/CPU DoS.
 * Current parameters are N=2^15, r=8, p=1, 16-byte salt, 64-byte hash;
 * the bounds leave room to raise them later.
 */
const MAX_SCRYPT_MEMORY = 256 * 1024 * 1024;

function parseBoundedInt(value: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (password.length > 1024) return false;
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, nRaw, rRaw, pRaw, saltB64, hashB64] = parts;
  const n = parseBoundedInt(nRaw, 2 ** 10, 2 ** 19);
  const r = parseBoundedInt(rRaw, 1, 32);
  const p = parseBoundedInt(pRaw, 1, 16);
  if (n === null || r === null || p === null) return false;
  if ((n & (n - 1)) !== 0) return false; // scrypt requires N to be a power of two
  const memory = 128 * r * (n + p);
  if (memory > MAX_SCRYPT_MEMORY) return false;
  const salt = Buffer.from(saltB64, "base64");
  const expected = Buffer.from(hashB64, "base64");
  if (salt.length < 8 || salt.length > 64) return false;
  if (expected.length < 16 || expected.length > 128) return false;
  try {
    const actual = await scrypt(password.normalize("NFKC"), salt, expected.length, {
      N: n,
      r,
      p,
      maxmem: memory * 2,
    });
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/** Burns the same time as a real check, so "no such user" isn't faster. */
let dummyHash: Promise<string> | null = null;
export async function verifyAgainstDummy(password: string): Promise<false> {
  dummyHash ??= hashPassword("dummy-password-for-timing");
  await verifyPassword(password, await dummyHash);
  return false;
}

export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `סיסמה של לפחות ${MIN_PASSWORD_LENGTH} תווים`;
  if (password.length > 200) return "הסיסמה ארוכה מדי";
  if (!/[A-Za-z\u0590-\u05FF]/.test(password) || !/\d/.test(password)) {
    return "הסיסמה צריכה לכלול אותיות וספרות";
  }
  return null;
}
