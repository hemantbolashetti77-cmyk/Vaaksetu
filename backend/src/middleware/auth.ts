import type { NextFunction, Request, Response } from "express";
import type { Types } from "mongoose";
import { verifyAuthToken, type UserRole } from "../lib/auth";
import { UserModel, type IUser } from "../models/User";

declare global {
  namespace Express {
    interface Request {
      currentUser?: IUser;
    }
  }
}

/** Verifies the Bearer JWT token and loads the active User from MongoDB. */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) {
      res.status(401).json({ error: "Authentication required. Please log in." });
      return;
    }

    const decoded = verifyAuthToken(token);
    const user = await UserModel.findById(decoded.sub);
    if (!user) {
      res.status(401).json({ error: "Account not found." });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ error: "Account is deactivated. Contact your Administrator." });
      return;
    }

    req.currentUser = user;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired session token. Please log in again." });
  }
}

/** Enforces role-based access control on backend endpoints. */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.currentUser) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (!roles.includes(req.currentUser.role)) {
      res.status(403).json({ error: `Access denied for role '${req.currentUser.role}'.` });
      return;
    }
    next();
  };
}

/** Scopes data queries based on role: Admin (all), Supervisor (self + assigned ASHA workers), ASHA (self), Patient (none). */
export async function getAllowedWorkerIds(user: IUser): Promise<Types.ObjectId[] | null> {
  if (user.role === "admin") return null;
  if (user.role === "asha") return [user._id as Types.ObjectId];
  if (user.role === "patient") return [];
  const supervisedWorkers = await UserModel.find({
    role: "asha",
    assignedSupervisorId: user._id,
  }).select("_id");
  return [user._id as Types.ObjectId, ...supervisedWorkers.map((w) => w._id as Types.ObjectId)];
}
