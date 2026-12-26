import mongoose, { Schema, type Document } from "mongoose";

export interface IVaccineSchedule extends Document {
  vaccineName: string;
  doseLabel: string;
  recommendedAgeDays: number;
  ageLabel: string;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const vaccineScheduleSchema = new Schema<IVaccineSchedule>(
  {
    vaccineName: { type: String, required: true, trim: true },
    doseLabel: { type: String, required: true, trim: true },
    recommendedAgeDays: { type: Number, required: true, min: 0 },
    ageLabel: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const VaccineScheduleModel =
  (mongoose.models.VaccineSchedule as mongoose.Model<IVaccineSchedule>) ||
  mongoose.model<IVaccineSchedule>("VaccineSchedule", vaccineScheduleSchema);
