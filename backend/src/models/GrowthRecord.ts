import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IGrowthRecord extends Document {
  growthId: string;
  memberId: Types.ObjectId;
  householdId: Types.ObjectId;
  subjectType: "child" | "pregnant_woman";
  recordedDate: Date;
  weightKg?: number;
  heightCm?: number;
  hemoglobinGdL?: number;
  muacCm?: number;
  feedingInfo?: string;
  nutritionCounselling?: string;
  supplementationNotes?: string;
  ruleAdvisory?: string;
  recordedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const growthRecordSchema = new Schema<IGrowthRecord>(
  {
    growthId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    memberId: { type: Schema.Types.ObjectId, ref: "FamilyMember", required: true, index: true },
    householdId: { type: Schema.Types.ObjectId, ref: "Household", required: true, index: true },
    subjectType: { type: String, enum: ["child", "pregnant_woman"], required: true, index: true },
    recordedDate: { type: Date, default: () => new Date(), index: true },
    weightKg: { type: Number, min: 0 },
    heightCm: { type: Number, min: 0 },
    hemoglobinGdL: { type: Number, min: 0 },
    muacCm: { type: Number, min: 0 },
    feedingInfo: { type: String, trim: true },
    nutritionCounselling: { type: String, trim: true },
    supplementationNotes: { type: String, trim: true },
    ruleAdvisory: { type: String, trim: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: true },
);

export const GrowthRecordModel =
  (mongoose.models.GrowthRecord as mongoose.Model<IGrowthRecord>) ||
  mongoose.model<IGrowthRecord>("GrowthRecord", growthRecordSchema);
