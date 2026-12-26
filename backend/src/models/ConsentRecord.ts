import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IConsentRecord extends Document {
  consentId: string;
  memberId: Types.ObjectId;
  householdId: Types.ObjectId;
  consentType: "Data Collection" | "Referral Sharing" | "Health Record Storage" | "Reminder Messages";
  status: "granted" | "revoked";
  consentDate: Date;
  recordedBy: Types.ObjectId;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const consentRecordSchema = new Schema<IConsentRecord>(
  {
    consentId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    memberId: { type: Schema.Types.ObjectId, ref: "FamilyMember", required: true, index: true },
    householdId: { type: Schema.Types.ObjectId, ref: "Household", required: true, index: true },
    consentType: {
      type: String,
      enum: ["Data Collection", "Referral Sharing", "Health Record Storage", "Reminder Messages"],
      default: "Data Collection",
    },
    status: { type: String, enum: ["granted", "revoked"], default: "granted" },
    consentDate: { type: Date, default: () => new Date() },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

export const ConsentRecordModel =
  (mongoose.models.ConsentRecord as mongoose.Model<IConsentRecord>) ||
  mongoose.model<IConsentRecord>("ConsentRecord", consentRecordSchema);
