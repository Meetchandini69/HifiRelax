/**
 * Password hashing that fits the Cloudflare Workers free plan (10 ms CPU per
 * request).
 *
 * New hashes: PBKDF2-SHA256 via WebCrypto (native code, ~5 ms).
 *   Format: pbkdf2_sha256$<iterations>$<salt b64>$<hash b64>
 *
 * Legacy hashes: bcrypt ($2a$/$2b$/$2y$) still verify, but bcryptjs at cost 12
 * costs ~200 ms of CPU. Callers should re-hash with hashPassword() when
 * verifyPassword() returns needsRehash, so each user pays that cost only once.
 */
import bcrypt from "bcryptjs";

const PREFIX = "pbkdf2_sha256";
const ITERATIONS = 50_000;
const SALT_BYTES = 16;
const KEY_BITS = 256;

const toB64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");
const fromB64 = (value: string) => Uint8Array.from(Buffer.from(value, "base64"));

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    KEY_BITS,
  );
  return new Uint8Array(bits);
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derive(password, salt, ITERATIONS);
  return `${PREFIX}$${ITERATIONS}$${toB64(salt)}$${toB64(hash)}`;
}

export async function verifyPassword(
  password: string,
  stored: string | null | undefined,
): Promise<{ ok: boolean; needsRehash: boolean }> {
  if (!stored) return { ok: false, needsRehash: false };

  if (stored.startsWith(`${PREFIX}$`)) {
    const [, iter, saltB64, hashB64] = stored.split("$");
    const iterations = Number(iter);
    if (!iterations || !saltB64 || !hashB64) return { ok: false, needsRehash: false };
    const actual = await derive(password, fromB64(saltB64), iterations);
    const ok = timingSafeEqual(actual, fromB64(hashB64));
    return { ok, needsRehash: ok && iterations !== ITERATIONS };
  }

  if (/^\$2[aby]\$/.test(stored)) {
    const ok = await bcrypt.compare(password, stored);
    return { ok, needsRehash: ok };
  }

  return { ok: false, needsRehash: false };
}
