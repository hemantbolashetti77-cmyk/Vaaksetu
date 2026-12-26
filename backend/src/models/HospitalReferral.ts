import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IHospitalReferral extends Document {
  referralId: string;
  memberId: Types.ObjectId;
  householdId: Types.ObjectId;
  assignedWorkerId: Types.ObjectId;
  referralReason: string;
  referredFacility: string;
  referralDate: Date;
  status: "pending" | "visited" | "completed" | "cancelled";
  followUpResult?: string;
  remarks?: string;
  createdAt: Date;
  updatedAt: Date;
}

const hospitalReferralSchema = new Schema<IHospitalReferral>(
  {
    referralId: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    memberId: { type: Schema.Types.ObjectId, ref: "FamilyMember", required: true, index: true },
    householdId: { type: Schema.Types.ObjectId, ref: "Household", required: true, index: true },
    assignedWorkerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    referralReason: { type: String, required: true, trim: true },
    referredFacility: { type: String, required: true, trim: true },
    referralDate: { type: Date, required: true, index: true },
    status: { type: String, enum: ["pending", "visited", "completed", "cancelled"], default: "pending", index: true },
    followUpResult: { type: String, trim: true },
    remarks: { type: String, trim: true },
  },
  { timestamps: true },
);

export const HospitalReferralModel =
  (mongoose.models.HospitalReferral as mongoose.Model<IHospitalReferral>) ||
  mongoose.model<IHospitalReferral>("HospitalReferral", hospitalReferralSchema);
