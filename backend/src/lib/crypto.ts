import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Turns a plain-text PIN/password into a secure "salt:hash" string.
 * A random salt ensures two users with the same PIN get different stored hashes.
 */
export function hashPin(pin: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pin, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

/**
 * Checks if a typed PIN/password matches the stored "salt:hash" value.
 * Uses timingSafeEqual to protect against timing-based guessing attacks.
 */
export function verifyPin(pin: string, stored: string): boolean {
  const [salt, hashHex] = stored.split(":");
  if (!salt || !hashHex) return false;
  const candidate = scryptSync(pin, salt, 64);
  const expected = Buffer.from(hashHex, "hex");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}
