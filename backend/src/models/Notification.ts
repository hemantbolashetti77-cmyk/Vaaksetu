import mongoose, { Schema, type Document, type Types } from "mongoose";

export type NotificationType =
  | "followup_upcoming"
  | "vaccination_due"
  | "polio_dose"
  | "pregnancy_checkup"
  | "td_vaccination"
  | "ifa_followup"
  | "calcium_followup"
  | "postnatal_visit"
  | "referral_pending"
  | "visit_overdue"
  | "missed_appointment";

export interface INotification extends Document {
  recipientId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  dueDate?: Date;
  relatedEntityType: string;
  relatedEntityId: string;
  dedupeKey: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: [
        "followup_upcoming",
        "vaccination_due",
        "polio_dose",
        "pregnancy_checkup",
        "td_vaccination",
        "ifa_followup",
        "calcium_followup",
        "postnatal_visit",
        "referral_pending",
        "visit_overdue",
        "missed_appointment",
      ],
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    dueDate: { type: Date },
    relatedEntityType: { type: String, required: true },
    relatedEntityId: { type: String, required: true },
    dedupeKey: { type: String, required: true, unique: true, index: true },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

export const NotificationModel =
  (mongoose.models.Notification as mongoose.Model<INotification>) ||
  mongoose.model<INotification>("Notification", notificationSchema);
