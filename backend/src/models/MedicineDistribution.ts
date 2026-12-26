import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IMedicineDistribution extends Document {
  distributionId: string;
  memberId: Types.ObjectId;
  householdId: Types.ObjectId;
  pregnancyId?: Types.ObjectId;
  medicineId: Types.ObjectId;
  medicineName: string;
  quantityGiven: number;
  unit: string;
  distributedDate: Date;
  nextFollowUpDate?: Date;
  prescribedByRef?: string;
  notes?: string;
  distributedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const medicineDistributionSchema = new Schema<IMedicineDistribution>(
  {
    distributionId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    memberId: { type: Schema.Types.ObjectId, ref: "FamilyMember", required: true, index: true },
    householdId: { type: Schema.Types.ObjectId, ref: "Household", required: true, index: true },
    pregnancyId: { type: Schema.Types.ObjectId, ref: "PregnancyRecord", index: true },
    medicineId: { type: Schema.Types.ObjectId, ref: "MedicineCatalog", required: true, index: true },
    medicineName: { type: String, required: true, trim: true },
    quantityGiven: { type: Number, required: true, min: 1 },
    unit: { type: String, default: "units", trim: true },
    distributedDate: { type: Date, default: () => new Date(), index: true },
    nextFollowUpDate: { type: Date },
    prescribedByRef: { type: String, trim: true },
    notes: { type: String, trim: true },
    distributedBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: true },
);

export const MedicineDistributionModel =
  (mongoose.models.MedicineDistribution as mongoose.Model<IMedicineDistribution>) ||
  mongoose.model<IMedicineDistribution>("MedicineDistribution", medicineDistributionSchema);
