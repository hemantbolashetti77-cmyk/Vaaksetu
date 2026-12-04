import mongoose, { Schema, type Document } from "mongoose";

export interface IAdmin extends Document {
  adminId: string;
  fullName: string;
  email: string;
  phone: string;
  department: string;
  location: string;
  preferredLanguage: string;
  pinHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const adminSchema = new Schema<IAdmin>(
  {
    adminId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: "N/A", trim: true },
    department: { type: String, default: "Primary Triage & Telehealth", trim: true },
    location: { type: String, default: "Central Health Hub", trim: true },
    preferredLanguage: { type: String, default: "en-IN" },
    pinHash: { type: String, required: true },
  },
  { timestamps: true },
);

export const AdminModel =
  (mongoose.models.Admin as mongoose.Model<IAdmin>) ||
  mongoose.model<IAdmin>("Admin", adminSchema);
