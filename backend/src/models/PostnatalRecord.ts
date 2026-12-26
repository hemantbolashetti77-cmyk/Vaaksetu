import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IPostnatalVisitEntry {
  visitLabel: string;
  visitDate: Date;
  motherHealthStatus: string;
  newbornHealthStatus: string;
  breastfeedingStatus?: string;
  temperatureNote?: string;
  weightKg?: number;
  notes?: string;
}

export interface IPostnatalRecord extends Document {
  postnatalId: string;
  motherMemberId: Types.ObjectId;
  newbornMemberId?: Types.ObjectId;
  pregnancyRecordId?: Types.ObjectId;
  householdId: Types.ObjectId;
  assignedWorkerId: Types.ObjectId;
  deliveryDate: Date;
  deliveryType: "Normal" | "C-Section" | "Assisted" | "Other";
  deliveryLocation: string;
  motherHealthStatus: string;
  newbornName?: string;
  newbornGender?: "Female" | "Male" | "Other";
  newbornBirthWeightKg?: number;
  newbornHealthStatus: string;
  breastfeedingInfo: string;
  newbornVaccinationsGiven: string[];
  homeVisits: IPostnatalVisitEntry[];
  nextFollowUpDate?: Date;
  referralInfo?: string;
  status: "active" | "completed" | "referred";
  createdAt: Date;
  updatedAt: Date;
}

const postnatalRecordSchema = new Schema<IPostnatalRecord>(
  {
    postnatalId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    motherMemberId: { type: Schema.Types.ObjectId, ref: "FamilyMember", required: true, index: true },
    newbornMemberId: { type: Schema.Types.ObjectId, ref: "FamilyMember" },
    pregnancyRecordId: { type: Schema.Types.ObjectId, ref: "PregnancyRecord" },
    householdId: { type: Schema.Types.ObjectId, ref: "Household", required: true, index: true },
    assignedWorkerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    deliveryDate: { type: Date, required: true, index: true },
    deliveryType: { type: String, enum: ["Normal", "C-Section", "Assisted", "Other"], default: "Normal" },
    deliveryLocation: { type: String, required: true, trim: true },
    motherHealthStatus: { type: String, default: "Stable", trim: true },
    newbornName: { type: String, trim: true },
    newbornGender: { type: String, enum: ["Female", "Male", "Other"] },
    newbornBirthWeightKg: { type: Number, min: 0 },
    newbornHealthStatus: { type: String, default: "Healthy", trim: true },
    breastfeedingInfo: { type: String, default: "", trim: true },
    newbornVaccinationsGiven: { type: [String], default: [] },
    homeVisits: [
      {
        visitLabel: { type: String, required: true, trim: true },
        visitDate: { type: Date, required: true },
        motherHealthStatus: { type: String, required: true, trim: true },
        newbornHealthStatus: { type: String, required: true, trim: true },
        breastfeedingStatus: { type: String, trim: true },
        temperatureNote: { type: String, trim: true },
        weightKg: { type: Number },
        notes: { type: String, trim: true },
      },
    ],
    nextFollowUpDate: { type: Date, index: true },
    referralInfo: { type: String, trim: true },
    status: { type: String, enum: ["active", "completed", "referred"], default: "active", index: true },
  },
  { timestamps: true },
);

export const PostnatalRecordModel =
  (mongoose.models.PostnatalRecord as mongoose.Model<IPostnatalRecord>) ||
  mongoose.model<IPostnatalRecord>("PostnatalRecord", postnatalRecordSchema);
