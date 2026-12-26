import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IAncCheckup {
  visitDate: Date;
  bpRecorded?: string;
  weightKg?: number;
  hemoglobin?: string;
  notes?: string;
  nextCheckupDate?: Date;
}

export interface IPostnatalFollowUp {
  visitDate: Date;
  motherStatus: string;
  infantStatus: string;
  notes?: string;
}

export interface ITdVaccination {
  doseName: string;
  dueDate?: Date;
  givenDate?: Date;
  status: "upcoming" | "completed" | "overdue";
  notes?: string;
}

export interface ISupplementEntry {
  supplementType: "IFA" | "Calcium" | "Folic Acid" | "Other";
  quantityGiven: number;
  givenDate: Date;
  nextFollowUpDate?: Date;
  prescribedByRef?: string;
  notes?: string;
}

export interface IPregnancyRecord extends Document {
  pregnancyId: string;
  memberId: Types.ObjectId;
  householdId: Types.ObjectId;
  assignedWorkerId: Types.ObjectId;
  registrationDate: Date;
  pregnancyNumber?: number;
  previousPregnancyHistory?: string;
  bloodGroup?: string;
  lmpDate?: Date;
  expectedDeliveryDate?: Date;
  ancCheckups: IAncCheckup[];
  tdVaccinations: ITdVaccination[];
  supplementationRecords: ISupplementEntry[];
  hospitalRegistration: {
    hospitalName?: string;
    registrationNumber?: string;
    registeredDate?: Date;
  };
  deliveryDate?: Date;
  deliveryType?: "Normal" | "C-Section" | "Assisted" | "Other";
  deliveryLocation?: string;
  deliveryOutcome?: string;
  newbornWeightKg?: number;
  postnatalFollowUps: IPostnatalFollowUp[];
  status: "active" | "delivered" | "closed";
  createdAt: Date;
  updatedAt: Date;
}

const pregnancyRecordSchema = new Schema<IPregnancyRecord>(
  {
    pregnancyId: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    memberId: { type: Schema.Types.ObjectId, ref: "FamilyMember", required: true, index: true },
    householdId: { type: Schema.Types.ObjectId, ref: "Household", required: true, index: true },
    assignedWorkerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    registrationDate: { type: Date, default: () => new Date() },
    pregnancyNumber: { type: Number, default: 1, min: 1 },
    previousPregnancyHistory: { type: String, trim: true },
    bloodGroup: { type: String, trim: true },
    lmpDate: { type: Date },
    expectedDeliveryDate: { type: Date },
    ancCheckups: [
      {
        visitDate: { type: Date, required: true },
        bpRecorded: { type: String, trim: true },
        weightKg: { type: Number },
        hemoglobin: { type: String, trim: true },
        notes: { type: String, trim: true },
        nextCheckupDate: { type: Date },
      },
    ],
    tdVaccinations: [
      {
        doseName: { type: String, required: true, trim: true },
        dueDate: { type: Date },
        givenDate: { type: Date },
        status: { type: String, enum: ["upcoming", "completed", "overdue"], default: "upcoming" },
        notes: { type: String, trim: true },
      },
    ],
    supplementationRecords: [
      {
        supplementType: { type: String, enum: ["IFA", "Calcium", "Folic Acid", "Other"], required: true },
        quantityGiven: { type: Number, required: true, min: 1 },
        givenDate: { type: Date, required: true },
        nextFollowUpDate: { type: Date },
        prescribedByRef: { type: String, trim: true },
        notes: { type: String, trim: true },
      },
    ],
    hospitalRegistration: {
      hospitalName: { type: String, trim: true },
      registrationNumber: { type: String, trim: true },
      registeredDate: { type: Date },
    },
    deliveryDate: { type: Date },
    deliveryType: { type: String, enum: ["Normal", "C-Section", "Assisted", "Other"] },
    deliveryLocation: { type: String, trim: true },
    deliveryOutcome: { type: String, trim: true },
    newbornWeightKg: { type: Number, min: 0 },
    postnatalFollowUps: [
      {
        visitDate: { type: Date, required: true },
        motherStatus: { type: String, required: true, trim: true },
        infantStatus: { type: String, required: true, trim: true },
        notes: { type: String, trim: true },
      },
    ],
    status: { type: String, enum: ["active", "delivered", "closed"], default: "active", index: true },
  },
  { timestamps: true },
);

export const PregnancyRecordModel =
  (mongoose.models.PregnancyRecord as mongoose.Model<IPregnancyRecord>) ||
  mongoose.model<IPregnancyRecord>("PregnancyRecord", pregnancyRecordSchema);
