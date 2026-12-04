import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/** Hash a PIN/password with a random 16-byte salt using scrypt. */
export function hashPin(pin: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pin, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

/** Verify a plaintext PIN/password against a stored salt:hash string. */
export function verifyPin(pin: string, stored: string): boolean {
  const [salt, hashHex] = stored.split(":");
  if (!salt || !hashHex) return false;
  const candidate = scryptSync(pin, salt, 64);
  const expected = Buffer.from(hashHex, "hex");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}
