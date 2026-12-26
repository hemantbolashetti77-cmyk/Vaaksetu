import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IImmunizationRecord extends Document {
  childRecordId: string;
  memberId: Types.ObjectId;
  householdId: Types.ObjectId;
  assignedWorkerId: Types.ObjectId;
  dateOfBirth: Date;
  vaccineName: string;
  doseNumber: string;
  vaccinationDate?: Date;
  nextDueDate?: Date;
  status: "completed" | "upcoming" | "overdue" | "missed";
  administeredBy?: string;
  batchNumber?: string;
  facility?: string;
  missedReason?: string;
  remarks?: string;
  createdAt: Date;
  updatedAt: Date;
}

const immunizationRecordSchema = new Schema<IImmunizationRecord>(
  {
    childRecordId: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    memberId: { type: Schema.Types.ObjectId, ref: "FamilyMember", required: true, index: true },
    householdId: { type: Schema.Types.ObjectId, ref: "Household", required: true, index: true },
    assignedWorkerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    dateOfBirth: { type: Date, required: true },
    vaccineName: { type: String, required: true, trim: true },
    doseNumber: { type: String, default: "Dose 1", trim: true },
    vaccinationDate: { type: Date },
    nextDueDate: { type: Date, index: true },
    status: { type: String, enum: ["completed", "upcoming", "overdue", "missed"], default: "upcoming", index: true },
    administeredBy: { type: String, trim: true },
    batchNumber: { type: String, trim: true },
    facility: { type: String, trim: true },
    missedReason: { type: String, trim: true },
    remarks: { type: String, trim: true },
  },
  { timestamps: true },
);

export const ImmunizationRecordModel =
  (mongoose.models.ImmunizationRecord as mongoose.Model<IImmunizationRecord>) ||
  mongoose.model<IImmunizationRecord>("ImmunizationRecord", immunizationRecordSchema);
