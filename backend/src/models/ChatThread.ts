import mongoose, { Schema, type Document } from "mongoose";

/** One single message (from either the patient/user or the AI assistant) inside a chat thread. */
export interface IChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  urgency?: "low" | "moderate" | "high" | "emergency";
}

/** Full conversation thread stored in MongoDB ("chatthreads" collection). */
export interface IChatThread extends Document {
  threadId: string;
  title: string;
  language: string;
  updatedAtIso: string;
  messages: IChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

// Sub-schema for messages stored inside a chat thread (_id: false avoids extra subdocument IDs)
const chatMessageSchema = new Schema<IChatMessage>(
  {
    id: { type: String, required: true },
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    timestamp: { type: String, required: true },
    urgency: { type: String, enum: ["low", "moderate", "high", "emergency"] },
  },
  { _id: false },
);

const chatThreadSchema = new Schema<IChatThread>(
  {
    threadId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    language: { type: String, default: "en-IN" },
    updatedAtIso: { type: String, required: true },
    messages: { type: [chatMessageSchema], default: [] },
  },
  { timestamps: true },
);

export const ChatThreadModel =
  (mongoose.models.ChatThread as mongoose.Model<IChatThread>) ||
  mongoose.model<IChatThread>("ChatThread", chatThreadSchema);
