import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IVillage extends Document {
  villageCode: string;
  name: string;
  nameKn?: string;
  block: string;
  district: string;
  state: string;
  phcName: string;
  wards: string[];
  population?: number;
  assignedWorkerIds: Types.ObjectId[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const villageSchema = new Schema<IVillage>(
  {
    villageCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, unique: true, trim: true },
    nameKn: { type: String, trim: true },
    block: { type: String, default: "", trim: true },
    district: { type: String, default: "", trim: true },
    state: { type: String, default: "Karnataka", trim: true },
    phcName: { type: String, default: "", trim: true },
    wards: { type: [String], default: [] },
    population: { type: Number, min: 0 },
    assignedWorkerIds: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const VillageModel =
  (mongoose.models.Village as mongoose.Model<IVillage>) ||
  mongoose.model<IVillage>("Village", villageSchema);
