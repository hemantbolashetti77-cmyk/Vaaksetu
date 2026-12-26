import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IHomeVisit extends Document {
  visitId: string;
  householdId: Types.ObjectId;
  ashaWorkerId: Types.ObjectId;
  visitDate: Date;
  actualVisitDate?: Date;
  visitPurpose: string;
  familyMembersContacted: string[];
  questionsAsked?: string;
  answersEntered?: string;
  healthInfoCollected: string;
  actionTaken?: string;
  pregnancyInquiry: {
    checked: boolean;
    notes?: string;
  };
  childImmunizationInquiry: {
    checked: boolean;
    notes?: string;
  };
  elderlyCareRequired: {
    checked: boolean;
    notes?: string;
  };
  healthAwarenessProvided?: string;
  referralRequired: boolean;
  nextVisitDate?: Date;
  remarks?: string;
  status: "completed" | "pending" | "rescheduled" | "missed";
  createdAt: Date;
  updatedAt: Date;
}

const homeVisitSchema = new Schema<IHomeVisit>(
  {
    visitId: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    householdId: { type: Schema.Types.ObjectId, ref: "Household", required: true, index: true },
    ashaWorkerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    visitDate: { type: Date, required: true, index: true },
    actualVisitDate: { type: Date },
    visitPurpose: { type: String, required: true, trim: true },
    familyMembersContacted: { type: [String], default: [] },
    questionsAsked: { type: String, trim: true },
    answersEntered: { type: String, trim: true },
    healthInfoCollected: { type: String, default: "", trim: true },
    actionTaken: { type: String, trim: true },
    pregnancyInquiry: {
      checked: { type: Boolean, default: false },
      notes: { type: String, trim: true },
    },
    childImmunizationInquiry: {
      checked: { type: Boolean, default: false },
      notes: { type: String, trim: true },
    },
    elderlyCareRequired: {
      checked: { type: Boolean, default: false },
      notes: { type: String, trim: true },
    },
    healthAwarenessProvided: { type: String, trim: true },
    referralRequired: { type: Boolean, default: false },
    nextVisitDate: { type: Date, index: true },
    remarks: { type: String, trim: true },
    status: { type: String, enum: ["completed", "pending", "rescheduled", "missed"], default: "completed", index: true },
  },
  { timestamps: true },
);

export const HomeVisitModel =
  (mongoose.models.HomeVisit as mongoose.Model<IHomeVisit>) ||
  mongoose.model<IHomeVisit>("HomeVisit", homeVisitSchema);
