import mongoose, { Schema, type Document, type Types } from "mongoose";

export type ComplaintCategory =
  | "Fever"
  | "Cough"
  | "Diarrhoea"
  | "Weakness"
  | "Pregnancy Warning Sign"
  | "Child Health Complaint"
  | "Other";

export interface IHealthComplaint extends Document {
  complaintId: string;
  memberId: Types.ObjectId;
  householdId: Types.ObjectId;
  assignedWorkerId: Types.ObjectId;
  category: ComplaintCategory;
  reportedSymptoms: string;
  reportedDate: Date;
  warningSignsChecked: string[];
  urgentGuidanceTriggered: boolean;
  actionTaken: string;
  referralHospital?: string;
  referralDate?: Date;
  referralId?: Types.ObjectId;
  followUpStatus: "open" | "referred" | "follow_up_pending" | "resolved";
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const healthComplaintSchema = new Schema<IHealthComplaint>(
  {
    complaintId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    memberId: { type: Schema.Types.ObjectId, ref: "FamilyMember", required: true, index: true },
    householdId: { type: Schema.Types.ObjectId, ref: "Household", required: true, index: true },
    assignedWorkerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    category: {
      type: String,
      enum: [
        "Fever",
        "Cough",
        "Diarrhoea",
        "Weakness",
        "Pregnancy Warning Sign",
        "Child Health Complaint",
        "Other",
      ],
      required: true,
      index: true,
    },
    reportedSymptoms: { type: String, required: true, trim: true },
    reportedDate: { type: Date, default: () => new Date(), index: true },
    warningSignsChecked: { type: [String], default: [] },
    urgentGuidanceTriggered: { type: Boolean, default: false, index: true },
    actionTaken: { type: String, default: "", trim: true },
    referralHospital: { type: String, trim: true },
    referralDate: { type: Date },
    referralId: { type: Schema.Types.ObjectId, ref: "HospitalReferral" },
    followUpStatus: {
      type: String,
      enum: ["open", "referred", "follow_up_pending", "resolved"],
      default: "open",
      index: true,
    },
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

export const HealthComplaintModel =
  (mongoose.models.HealthComplaint as mongoose.Model<IHealthComplaint>) ||
  mongoose.model<IHealthComplaint>("HealthComplaint", healthComplaintSchema);
