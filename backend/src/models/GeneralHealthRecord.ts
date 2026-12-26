import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IGeneralHealthRecord extends Document {
  recordId: string;
  memberId: Types.ObjectId;
  householdId: Types.ObjectId;
  reportedCondition: string;
  recordedDate: Date;
  screeningDetails?: string;
  bloodPressure?: string;
  temperature?: string;
  weightKg?: number;
  bloodSugar?: string;
  followUpInfo?: string;
  remarks?: string;
  recordedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const generalHealthRecordSchema = new Schema<IGeneralHealthRecord>(
  {
    recordId: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    memberId: { type: Schema.Types.ObjectId, ref: "FamilyMember", required: true, index: true },
    householdId: { type: Schema.Types.ObjectId, ref: "Household", required: true, index: true },
    reportedCondition: { type: String, required: true, trim: true },
    recordedDate: { type: Date, default: () => new Date(), index: true },
    screeningDetails: { type: String, trim: true },
    bloodPressure: { type: String, trim: true },
    temperature: { type: String, trim: true },
    weightKg: { type: Number },
    bloodSugar: { type: String, trim: true },
    followUpInfo: { type: String, trim: true },
    remarks: { type: String, trim: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: true },
);

export const GeneralHealthRecordModel =
  (mongoose.models.GeneralHealthRecord as mongoose.Model<IGeneralHealthRecord>) ||
  mongoose.model<IGeneralHealthRecord>("GeneralHealthRecord", generalHealthRecordSchema);
