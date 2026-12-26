import mongoose, { Schema, type Document, type Types } from "mongoose";

export type SpecialCareType =
  | "None"
  | "Pregnant"
  | "Lactating"
  | "Child Under 5"
  | "Elderly Care"
  | "Chronic Condition"
  | "Disability Support";

export interface IFamilyMember extends Document {
  memberId: string;
  householdId: Types.ObjectId;
  fullName: string;
  dateOfBirth: Date;
  gender: "Female" | "Male" | "Other";
  relationshipWithHead: string;
  occupation: string;
  contactNumber: string;
  bloodGroup?: string;
  healthHistory?: string;
  birthWeightKg?: number;
  birthPlace?: string;
  parentNames?: string;
  consentGiven?: boolean;
  consentDate?: Date;
  specialCareRequirement: SpecialCareType;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const familyMemberSchema = new Schema<IFamilyMember>(
  {
    memberId: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    householdId: { type: Schema.Types.ObjectId, ref: "Household", required: true, index: true },
    fullName: { type: String, required: true, trim: true },
    dateOfBirth: { type: Date, required: true },
    gender: { type: String, enum: ["Female", "Male", "Other"], required: true },
    relationshipWithHead: { type: String, required: true, trim: true },
    occupation: { type: String, default: "Not specified", trim: true },
    contactNumber: { type: String, default: "", trim: true },
    bloodGroup: { type: String, default: "", trim: true },
    healthHistory: { type: String, default: "", trim: true },
    birthWeightKg: { type: Number, min: 0 },
    birthPlace: { type: String, trim: true },
    parentNames: { type: String, trim: true },
    consentGiven: { type: Boolean, default: true },
    consentDate: { type: Date },
    specialCareRequirement: {
      type: String,
      enum: ["None", "Pregnant", "Lactating", "Child Under 5", "Elderly Care", "Chronic Condition", "Disability Support"],
      default: "None",
      index: true,
    },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const FamilyMemberModel =
  (mongoose.models.FamilyMember as mongoose.Model<IFamilyMember>) ||
  mongoose.model<IFamilyMember>("FamilyMember", familyMemberSchema);
