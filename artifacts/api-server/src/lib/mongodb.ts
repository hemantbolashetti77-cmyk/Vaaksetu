import dns from "node:dns";
import mongoose from "mongoose";
import { logger } from "./logger";
import { hashPin } from "./crypto";
import { AdminModel } from "../models/Admin";
import { PatientRecordModel } from "../models/PatientRecord";

// Fallback local MongoDB address used only when MONGODB_URI is not provided
const DEFAULT_MONGODB_URI = "mongodb://127.0.0.1:27017/vaaksetu";

/** Safely URL-encodes username/password characters (like @, #, :) without double-encoding. */
function safeEncodeCredential(value: string): string {
  try {
    return encodeURIComponent(decodeURIComponent(value));
  } catch {
    return encodeURIComponent(value);
  }
}

/**
 * Cleans up a MongoDB URI string:
 * - Encodes special characters in the username and password
 * - Removes accidental port numbers from mongodb+srv:// hostnames
 * - Adds the "/vaaksetu" database name if the URI ends with just "/"
 */
function normalizeMongoUri(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(mongodb(?:\+srv)?:\/\/)(.+)$/);
  if (!match) return trimmed;

  const [, scheme, rest] = match;
  const qIndex = rest.indexOf("?");
  const beforeQuery = qIndex >= 0 ? rest.slice(0, qIndex) : rest;
  const query = qIndex >= 0 ? rest.slice(qIndex) : "";

  const lastAt = beforeQuery.lastIndexOf("@");
  if (lastAt < 0) return trimmed;

  const creds = beforeQuery.slice(0, lastAt);
  let hostAndDb = beforeQuery.slice(lastAt + 1);

  const firstColon = creds.indexOf(":");
  const encodedCreds =
    firstColon >= 0
      ? `${safeEncodeCredential(creds.slice(0, firstColon))}:${safeEncodeCredential(creds.slice(firstColon + 1))}`
      : safeEncodeCredential(creds);

  // mongodb+srv URIs cannot include an explicit port on the host
  if (scheme === "mongodb+srv://") {
    const slashIdx = hostAndDb.indexOf("/");
    const hostPart = slashIdx >= 0 ? hostAndDb.slice(0, slashIdx) : hostAndDb;
    const dbPart = slashIdx >= 0 ? hostAndDb.slice(slashIdx) : "/vaaksetu";
    const cleanedHost = hostPart.replace(/:\d+$/, "");
    // Default to the "vaaksetu" database when no database name is specified in the path
    hostAndDb = `${cleanedHost}${dbPart === "/" ? "/vaaksetu" : dbPart}`;
  }

  return `${scheme}${encodedCreds}@${hostAndDb}${query}`;
}

/** Returns the active MongoDB connection string from .env or falls back to local MongoDB. */
export function getMongoUri(): string {
  return normalizeMongoUri(process.env.MONGODB_URI || DEFAULT_MONGODB_URI);
}

/** Inserts a default Admin user and 3 sample PatientRecords the very first time the database is empty. */
async function seedInitialData(): Promise<void> {
  const adminCount = await AdminModel.countDocuments();
  if (adminCount === 0) {
    await AdminModel.create({
      adminId: "ADM-1024",
      fullName: "Dr. Sunita Sharma",
      email: "admin@vaaksetu.health",
      phone: "9876543210",
      department: "Primary Triage & Telehealth",
      location: "Central Health Hub",
      preferredLanguage: "en-IN",
      pinHash: hashPin("1234"),
    });
    logger.info("Seeded default Admin account (ADM-1024 / PIN: 1234)");
  }

  const recordCount = await PatientRecordModel.countDocuments();
  if (recordCount === 0) {
    await PatientRecordModel.insertMany([
      {
        recordId: "1",
        date: "2026-11-24T10:30:00Z",
        duration: 180,
        patientName: "Ramesh Kumar",
        patientAge: "42",
        patientGender: "Male",
        village: "Central Ward",
        urgency: "low",
        language: "en-IN",
        source: "voice",
        adminId: "ADM-1024",
        adminName: "Dr. Sunita Sharma",
        transcript:
          "I have been experiencing a persistent headache for the past two days, mostly on the left side of my head.",
        response:
          "Based on your symptoms, this sounds like tension headaches. These are commonly caused by stress, dehydration, or poor posture.",
        symptoms: "Headache, left-sided pain",
      },
      {
        recordId: "2",
        date: "2026-11-21T14:15:00Z",
        duration: 240,
        patientName: "Kamla Devi",
        patientAge: "36",
        patientGender: "Female",
        village: "North Sector",
        urgency: "moderate",
        language: "hi-IN",
        source: "voice",
        adminId: "ADM-1024",
        adminName: "Dr. Sunita Sharma",
        transcript: "I feel a burning sensation in my chest after eating, especially spicy or fatty foods.",
        response:
          "The symptoms you describe are consistent with acid reflux (GERD). Consider dietary modifications and consult your physician.",
        symptoms: "Chest burning, after meals",
      },
      {
        recordId: "3",
        date: "2026-11-15T09:00:00Z",
        duration: 120,
        patientName: "Anita Sharma",
        patientAge: "28",
        patientGender: "Female",
        village: "East Block",
        urgency: "high",
        language: "hi-IN",
        source: "chat",
        adminId: "ADM-1024",
        adminName: "Dr. Sunita Sharma",
        transcript: "My right knee has been swollen and painful for about a week.",
        response:
          "Knee swelling combined with pain could indicate a sprain, bursitis, or other joint issue. Rest and elevation may help.",
        symptoms: "Knee swelling, joint pain",
      },
    ]);
    logger.info("Seeded initial sample patient records into MongoDB");
  }
}

/** Connects Mongoose to MongoDB (Atlas or local) and seeds initial sample records if needed. */
export async function connectMongoDB(): Promise<void> {
  const rawUri = process.env.MONGODB_URI || "";
  if (rawUri.includes("<db_password>")) {
    throw new Error(
      "MONGODB_URI still contains the <db_password> placeholder. Replace it with your MongoDB Atlas password in artifacts/api-server/.env.",
    );
  }
  const uri = getMongoUri();
  // Some local/sandboxed DNS resolvers fail SRV lookups; switch to public DNS when needed
  if (uri.startsWith("mongodb+srv://")) {
    const servers = dns.getServers();
    if (servers.length === 0 || servers.every((s) => s === "127.0.0.1" || s === "::1")) {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
    }
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  logger.info({ db: mongoose.connection.name, host: mongoose.connection.host }, "Connected to MongoDB");
  await seedInitialData();
}

/** Returns true only when MongoDB is actively connected (readyState === 1). */
export function isMongoConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

/** Cleanly closes the MongoDB connection on server shutdown. */
export async function disconnectMongoDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
