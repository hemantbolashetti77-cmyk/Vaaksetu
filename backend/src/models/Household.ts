import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IHousehold extends Document {
  householdId: string;
  headOfFamily: string;
  address: string;
  village: string;
  wardNumber: string;
  contactNumber: string;
  familyMemberCount: number;
  assignedWorkerId: Types.ObjectId;
  registrationDate: Date;
  status: "active" | "inactive" | "migrated";
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const householdSchema = new Schema<IHousehold>(
  {
    householdId: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    headOfFamily: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    village: { type: String, required: true, trim: true, index: true },
    wardNumber: { type: String, required: true, trim: true },
    contactNumber: { type: String, required: true, trim: true },
    familyMemberCount: { type: Number, default: 1, min: 0 },
    assignedWorkerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    registrationDate: { type: Date, default: () => new Date() },
    status: { type: String, enum: ["active", "inactive", "migrated"], default: "active", index: true },
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

export const HouseholdModel =
  (mongoose.models.Household as mongoose.Model<IHousehold>) ||
  mongoose.model<IHousehold>("Household", householdSchema);
