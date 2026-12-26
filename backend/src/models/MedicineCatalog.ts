import mongoose, { Schema, type Document } from "mongoose";

export interface IMedicineCatalog extends Document {
  medicineCode: string;
  name: string;
  nameKn?: string;
  category: "Supplement" | "Essential Medicine" | "ORS / Zinc" | "Vitamin" | "Hygiene Kit" | "Other";
  unit: string;
  approvedGuidance: string;
  requiresPrescriptionRef: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const medicineCatalogSchema = new Schema<IMedicineCatalog>(
  {
    medicineCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    nameKn: { type: String, trim: true },
    category: {
      type: String,
      enum: ["Supplement", "Essential Medicine", "ORS / Zinc", "Vitamin", "Hygiene Kit", "Other"],
      required: true,
      index: true,
    },
    unit: { type: String, default: "tablets", trim: true },
    approvedGuidance: { type: String, default: "Distribute only per authorised PHC/doctor schedule.", trim: true },
    requiresPrescriptionRef: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const MedicineCatalogModel =
  (mongoose.models.MedicineCatalog as mongoose.Model<IMedicineCatalog>) ||
  mongoose.model<IMedicineCatalog>("MedicineCatalog", medicineCatalogSchema);
