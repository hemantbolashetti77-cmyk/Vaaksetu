import mongoose, { Schema, type Document, type Types } from "mongoose";

export type FollowUpCategory =
  | "Pregnancy checkup"
  | "Child immunization"
  | "Postnatal visit"
  | "Hospital referral"
  | "General health visit"
  | "Other household inquiry";

export interface IFollowUp extends Document {
  followUpId: string;
  householdId: Types.ObjectId;
  memberId?: Types.ObjectId;
  assignedWorkerId: Types.ObjectId;
  category: FollowUpCategory;
  dueDate: Date;
  completedDate?: Date;
  status: "pending" | "completed" | "overdue" | "cancelled";
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const followUpSchema = new Schema<IFollowUp>(
  {
    followUpId: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    householdId: { type: Schema.Types.ObjectId, ref: "Household", required: true, index: true },
    memberId: { type: Schema.Types.ObjectId, ref: "FamilyMember", index: true },
    assignedWorkerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    category: {
      type: String,
      enum: [
        "Pregnancy checkup",
        "Child immunization",
        "Postnatal visit",
        "Hospital referral",
        "General health visit",
        "Other household inquiry",
      ],
      required: true,
      index: true,
    },
    dueDate: { type: Date, required: true, index: true },
    completedDate: { type: Date },
    status: { type: String, enum: ["pending", "completed", "overdue", "cancelled"], default: "pending", index: true },
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

export const FollowUpModel =
  (mongoose.models.FollowUp as mongoose.Model<IFollowUp>) ||
  mongoose.model<IFollowUp>("FollowUp", followUpSchema);
