import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

/** Roles enforced across both backend APIs and frontend navigation. */
export type UserRole = "admin" | "asha" | "supervisor" | "patient";

export interface JwtPayload {
  sub: string;
  role: UserRole;
  userCode: string;
  fullName: string;
}

const SALT_ROUNDS = 10;

function getJwtSecret(): string {
  return process.env.JWT_SECRET || "asha-healthtrack-dev-jwt-secret-2026";
}

/** Hashes a plain password securely using bcrypt. */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/** Compares a plain password against a stored bcrypt hash. */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/** Creates a signed JWT token valid for 7 days. */
export function signAuthToken(payload: JwtPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: "7d" });
}

/** Verifies an incoming JWT token and returns its decoded payload. */
export function verifyAuthToken(token: string): JwtPayload {
  return jwt.verify(token, getJwtSecret()) as JwtPayload;
}

