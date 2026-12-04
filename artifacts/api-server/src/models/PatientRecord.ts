import mongoose, { Schema, type Document } from "mongoose";

export interface IPatientRecord extends Document {
  recordId: string;
  date: string;
  duration: number;
  transcript: string;
  response: string;
  symptoms: string;
  patientName: string;
  patientAge?: string;
  patientGender?: "Female" | "Male" | "Other";
  village?: string;
  urgency: "low" | "moderate" | "high" | "emergency";
  language: string;
  source: "voice" | "chat" | "manual";
  adminId?: string;
  adminName?: string;
  createdAt: Date;
  updatedAt: Date;
}

const patientRecordSchema = new Schema<IPatientRecord>(
  {
    recordId: { type: String, required: true, unique: true, index: true },
    date: { type: String, required: true },
    duration: { type: Number, default: 0 },
    transcript: { type: String, required: true },
    response: { type: String, required: true },
    symptoms: { type: String, default: "" },
    patientName: { type: String, default: "Walk-in Patient", trim: true },
    patientAge: { type: String },
    patientGender: { type: String, enum: ["Female", "Male", "Other"] },
    village: { type: String, trim: true },
    urgency: { type: String, enum: ["low", "moderate", "high", "emergency"], default: "low" },
    language: { type: String, default: "en-IN" },
    source: { type: String, enum: ["voice", "chat", "manual"], default: "voice" },
    adminId: { type: String },
    adminName: { type: String },
  },
  { timestamps: true },
);

patientRecordSchema.index({ createdAt: -1 });

export const PatientRecordModel =
  (mongoose.models.PatientRecord as mongoose.Model<IPatientRecord>) ||
  mongoose.model<IPatientRecord>("PatientRecord", patientRecordSchema);
