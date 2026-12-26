import mongoose, { Schema, type Document, type Types } from "mongoose";

export type HealthRuleCategory =
  | "pregnancy_high_risk"
  | "urgent_warning_sign"
  | "nutrition_guidance"
  | "anc_protocol"
  | "immunization_protocol"
  | "postnatal_protocol";

export interface IHealthRule extends Document {
  ruleCode: string;
  category: HealthRuleCategory;
  title: string;
  titleKn?: string;
  description: string;
  descriptionKn?: string;
  conditionField?: string;
  operator?: "lt" | "lte" | "gt" | "gte" | "eq" | "contains";
  thresholdValue?: string;
  severity: "info" | "warning" | "urgent_referral";
  approvedSource: string;
  approvedBy?: Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const healthRuleSchema = new Schema<IHealthRule>(
  {
    ruleCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    category: {
      type: String,
      enum: [
        "pregnancy_high_risk",
        "urgent_warning_sign",
        "nutrition_guidance",
        "anc_protocol",
        "immunization_protocol",
        "postnatal_protocol",
      ],
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    titleKn: { type: String, trim: true },
    description: { type: String, required: true, trim: true },
    descriptionKn: { type: String, trim: true },
    conditionField: { type: String, trim: true },
    operator: { type: String, enum: ["lt", "lte", "gt", "gte", "eq", "contains"] },
    thresholdValue: { type: String, trim: true },
    severity: { type: String, enum: ["info", "warning", "urgent_referral"], default: "info" },
    approvedSource: { type: String, default: "MoHFW / NHM Approved Guideline", trim: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const HealthRuleModel =
  (mongoose.models.HealthRule as mongoose.Model<IHealthRule>) ||
  mongoose.model<IHealthRule>("HealthRule", healthRuleSchema);
