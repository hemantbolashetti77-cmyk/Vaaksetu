import mongoose, { Schema, type Document, type Types } from "mongoose";
import type { UserRole } from "../lib/auth";

export interface IUser extends Document {
  userCode: string;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  assignedVillages: string[];
  assignedSupervisorId?: Types.ObjectId;
  linkedMemberId?: Types.ObjectId;
  preferredLanguage?: "en" | "kn";
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    userCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: "", trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["admin", "asha", "supervisor", "patient"], required: true, index: true },
    assignedVillages: { type: [String], default: [] },
    assignedSupervisorId: { type: Schema.Types.ObjectId, ref: "User" },
    linkedMemberId: { type: Schema.Types.ObjectId, ref: "FamilyMember" },
    preferredLanguage: { type: String, enum: ["en", "kn"], default: "en" },
    isActive: { type: Boolean, default: true, index: true },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);

export const UserModel =
  (mongoose.models.User as mongoose.Model<IUser>) ||
  mongoose.model<IUser>("User", userSchema);
