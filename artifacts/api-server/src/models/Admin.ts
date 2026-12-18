import mongoose, { Schema, type Document } from "mongoose";

/** Shape of a clinic Administrator document stored in MongoDB ("admins" collection). */
export interface IAdmin extends Document {
  adminId: string;           // Short login ID like "ADM-1024"
  fullName: string;          // Display name of the clinician/admin
  email: string;             // Unique email address
  phone: string;             // Contact phone number
  department: string;        // Clinic department name
  location: string;          // Health hub / village center name
  preferredLanguage: string; // Default speech language code (e.g., "en-IN", "hi-IN")
  pinHash: string;           // Scrypt-hashed login PIN (never plain text)
  createdAt: Date;
  updatedAt: Date;
}

// Mongoose schema rules for storing admin accounts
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

// Reuse existing compiled model during hot-reloads, or register a new one
export const AdminModel =
  (mongoose.models.Admin as mongoose.Model<IAdmin>) ||
  mongoose.model<IAdmin>("Admin", adminSchema);
