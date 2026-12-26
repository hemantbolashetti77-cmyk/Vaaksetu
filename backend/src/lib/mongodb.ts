import dns from "node:dns";
import mongoose from "mongoose";
import { logger } from "./logger";
import { hashPassword } from "./auth";
import { UserModel } from "../models/User";
import { HouseholdModel } from "../models/Household";
import { FamilyMemberModel } from "../models/FamilyMember";
import { PregnancyRecordModel } from "../models/PregnancyRecord";
import { ImmunizationRecordModel } from "../models/ImmunizationRecord";
import { VaccineScheduleModel } from "../models/VaccineSchedule";
import { GeneralHealthRecordModel } from "../models/GeneralHealthRecord";
import { HomeVisitModel } from "../models/HomeVisit";
import { HospitalReferralModel } from "../models/HospitalReferral";
import { FollowUpModel } from "../models/FollowUp";
import { ActivityLogModel } from "../models/ActivityLog";
import { ensureVaaksetuSeedData } from "./seedExtra";

const DEFAULT_MONGODB_URI = "mongodb://127.0.0.1:27017/asha_healthtrack";

function safeEncodeCredential(value: string): string {
  try {
    return encodeURIComponent(decodeURIComponent(value));
  } catch {
    return encodeURIComponent(value);
  }
}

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

  if (scheme === "mongodb+srv://") {
    const slashIdx = hostAndDb.indexOf("/");
    const hostPart = slashIdx >= 0 ? hostAndDb.slice(0, slashIdx) : hostAndDb;
    const dbPart = slashIdx >= 0 ? hostAndDb.slice(slashIdx) : "/asha_healthtrack";
    const cleanedHost = hostPart.replace(/:\d+$/, "");
    hostAndDb = `${cleanedHost}${dbPart === "/" ? "/asha_healthtrack" : dbPart}`;
  }

  return `${scheme}${encodedCreds}@${hostAndDb}${query}`;
}

export function getMongoUri(): string {
  return normalizeMongoUri(process.env.MONGODB_URI || DEFAULT_MONGODB_URI);
}

function daysFromToday(offsetDays: number): Date {
  const d = new Date();
  d.setHours(10, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return d;
}

async function seedInitialData(): Promise<void> {
  const scheduleCount = await VaccineScheduleModel.countDocuments();
  if (scheduleCount === 0) {
    await VaccineScheduleModel.insertMany([
      { vaccineName: "BCG", doseLabel: "Birth Dose", recommendedAgeDays: 0, ageLabel: "At Birth", description: "Configurable baseline newborn schedule item" },
      { vaccineName: "OPV-0", doseLabel: "Birth Dose", recommendedAgeDays: 0, ageLabel: "At Birth", description: "Oral Polio birth dose" },
      { vaccineName: "Pentavalent-1", doseLabel: "Dose 1", recommendedAgeDays: 42, ageLabel: "6 Weeks", description: "First primary dose" },
      { vaccineName: "Pentavalent-2", doseLabel: "Dose 2", recommendedAgeDays: 70, ageLabel: "10 Weeks", description: "Second primary dose" },
      { vaccineName: "Pentavalent-3", doseLabel: "Dose 3", recommendedAgeDays: 98, ageLabel: "14 Weeks", description: "Third primary dose" },
      { vaccineName: "MR-1", doseLabel: "Dose 1", recommendedAgeDays: 270, ageLabel: "9 Months", description: "Measles-Rubella first dose" },
    ]);
  }

  const userCount = await UserModel.countDocuments();
  if (userCount > 0) return;

  const adminPass = await hashPassword("Admin@123");
  const supervisorPass = await hashPassword("Super@123");
  const ashaPass = await hashPassword("Asha@123");

  const admin = await UserModel.create({
    userCode: "ADM-001",
    fullName: "Dr. Arvind Kulkarni",
    email: "admin@ashahealthtrack.org",
    phone: "9800000001",
    passwordHash: adminPass,
    role: "admin",
    assignedVillages: ["All Blocks"],
    isActive: true,
  });

  const supervisor = await UserModel.create({
    userCode: "SUP-101",
    fullName: "Meena Deshmukh",
    email: "supervisor@ashahealthtrack.org",
    phone: "9800000002",
    passwordHash: supervisorPass,
    role: "supervisor",
    assignedVillages: ["Rampur", "Shanti Nagar", "Kalyanpur"],
    isActive: true,
  });

  const asha1 = await UserModel.create({
    userCode: "ASH-201",
    fullName: "Sunita Devi",
    email: "sunita.asha@ashahealthtrack.org",
    phone: "9800000003",
    passwordHash: ashaPass,
    role: "asha",
    assignedVillages: ["Rampur", "Shanti Nagar"],
    assignedSupervisorId: supervisor._id,
    isActive: true,
  });

  const asha2 = await UserModel.create({
    userCode: "ASH-202",
    fullName: "Kavita Patil",
    email: "kavita.asha@ashahealthtrack.org",
    phone: "9800000004",
    passwordHash: ashaPass,
    role: "asha",
    assignedVillages: ["Kalyanpur"],
    assignedSupervisorId: supervisor._id,
    isActive: true,
  });

  const hh1 = await HouseholdModel.create({
    householdId: "HH-1001",
    headOfFamily: "Ramesh Verma",
    address: "House 14, Near Primary School",
    village: "Rampur",
    wardNumber: "Ward 2",
    contactNumber: "9811112233",
    familyMemberCount: 4,
    assignedWorkerId: asha1._id,
    registrationDate: daysFromToday(-45),
    status: "active",
  });

  const hh2 = await HouseholdModel.create({
    householdId: "HH-1002",
    headOfFamily: "Mahesh Yadav",
    address: "Plot 8, Canal Road",
    village: "Shanti Nagar",
    wardNumber: "Ward 4",
    contactNumber: "9822223344",
    familyMemberCount: 3,
    assignedWorkerId: asha1._id,
    registrationDate: daysFromToday(-22),
    status: "active",
  });

  const hh3 = await HouseholdModel.create({
    householdId: "HH-1003",
    headOfFamily: "Prakash Solanki",
    address: "Lane 3, Temple Chowk",
    village: "Kalyanpur",
    wardNumber: "Ward 1",
    contactNumber: "9833334455",
    familyMemberCount: 3,
    assignedWorkerId: asha2._id,
    registrationDate: daysFromToday(-10),
    status: "active",
  });

  const m1 = await FamilyMemberModel.create({
    memberId: "MEM-1001",
    householdId: hh1._id,
    fullName: "Ramesh Verma",
    dateOfBirth: new Date("1986-04-12"),
    gender: "Male",
    relationshipWithHead: "Self",
    occupation: "Farmer",
    contactNumber: "9811112233",
    specialCareRequirement: "Chronic Condition",
  });

  const m2 = await FamilyMemberModel.create({
    memberId: "MEM-1002",
    householdId: hh1._id,
    fullName: "Pooja Verma",
    dateOfBirth: new Date("1995-08-20"),
    gender: "Female",
    relationshipWithHead: "Spouse",
    occupation: "Homemaker",
    contactNumber: "9811112234",
    specialCareRequirement: "Pregnant",
  });

  const m3 = await FamilyMemberModel.create({
    memberId: "MEM-1003",
    householdId: hh1._id,
    fullName: "Aarav Verma",
    dateOfBirth: daysFromToday(-110),
    gender: "Male",
    relationshipWithHead: "Son",
    occupation: "Infant",
    specialCareRequirement: "Child Under 5",
  });

  const m4 = await FamilyMemberModel.create({
    memberId: "MEM-1004",
    householdId: hh1._id,
    fullName: "Savitri Verma",
    dateOfBirth: new Date("1958-01-15"),
    gender: "Female",
    relationshipWithHead: "Mother",
    occupation: "Retired",
    specialCareRequirement: "Elderly Care",
  });

  const m5 = await FamilyMemberModel.create({
    memberId: "MEM-1005",
    householdId: hh2._id,
    fullName: "Anjali Yadav",
    dateOfBirth: new Date("1998-06-05"),
    gender: "Female",
    relationshipWithHead: "Spouse",
    occupation: "Tailor",
    contactNumber: "9822223345",
    specialCareRequirement: "Pregnant",
  });

  const m6 = await FamilyMemberModel.create({
    memberId: "MEM-1006",
    householdId: hh3._id,
    fullName: "Diya Solanki",
    dateOfBirth: daysFromToday(-280),
    gender: "Female",
    relationshipWithHead: "Daughter",
    occupation: "Infant",
    specialCareRequirement: "Child Under 5",
  });

  await PregnancyRecordModel.create({
    pregnancyId: "PRG-1001",
    memberId: m2._id,
    householdId: hh1._id,
    assignedWorkerId: asha1._id,
    registrationDate: daysFromToday(-90),
    lmpDate: daysFromToday(-160),
    expectedDeliveryDate: daysFromToday(120),
    ancCheckups: [
      {
        visitDate: daysFromToday(-30),
        bpRecorded: "118/76",
        weightKg: 54,
        hemoglobin: "11.2 g/dL",
        notes: "ANC visit recorded at Rampur Sub-Center",
        nextCheckupDate: daysFromToday(3),
      },
    ],
    hospitalRegistration: {
      hospitalName: "Rampur PHC",
      registrationNumber: "PHC-ANC-2026-44",
      registeredDate: daysFromToday(-85),
    },
    status: "active",
  });

  await PregnancyRecordModel.create({
    pregnancyId: "PRG-1002",
    memberId: m5._id,
    householdId: hh2._id,
    assignedWorkerId: asha1._id,
    registrationDate: daysFromToday(-60),
    lmpDate: daysFromToday(-115),
    expectedDeliveryDate: daysFromToday(165),
    ancCheckups: [
      {
        visitDate: daysFromToday(-15),
        bpRecorded: "120/80",
        weightKg: 52,
        hemoglobin: "10.8 g/dL",
        notes: "Routine registration & checkup logged",
        nextCheckupDate: daysFromToday(15),
      },
    ],
    hospitalRegistration: {
      hospitalName: "District Hospital",
      registrationNumber: "DH-ANC-2026-89",
      registeredDate: daysFromToday(-55),
    },
    status: "active",
  });

  await ImmunizationRecordModel.insertMany([
    {
      childRecordId: "IMM-1001",
      memberId: m3._id,
      householdId: hh1._id,
      assignedWorkerId: asha1._id,
      dateOfBirth: m3.dateOfBirth,
      vaccineName: "BCG",
      doseNumber: "Birth Dose",
      vaccinationDate: daysFromToday(-108),
      status: "completed",
      remarks: "Administered at PHC",
    },
    {
      childRecordId: "IMM-1002",
      memberId: m3._id,
      householdId: hh1._id,
      assignedWorkerId: asha1._id,
      dateOfBirth: m3.dateOfBirth,
      vaccineName: "Pentavalent-3",
      doseNumber: "Dose 3",
      nextDueDate: daysFromToday(4),
      status: "upcoming",
      remarks: "Scheduled at Rampur Anganwadi",
    },
    {
      childRecordId: "IMM-1003",
      memberId: m6._id,
      householdId: hh3._id,
      assignedWorkerId: asha2._id,
      dateOfBirth: m6.dateOfBirth,
      vaccineName: "MR-1",
      doseNumber: "Dose 1",
      nextDueDate: daysFromToday(-3),
      status: "overdue",
      remarks: "Family notified for catch-up session",
    },
  ]);

  await GeneralHealthRecordModel.insertMany([
    {
      recordId: "HLT-1001",
      memberId: m1._id,
      householdId: hh1._id,
      reportedCondition: "Hypertension monitoring",
      recordedDate: daysFromToday(-14),
      screeningDetails: "Routine community BP screening",
      bloodPressure: "136/86 mmHg",
      temperature: "98.4 F",
      weightKg: 71,
      followUpInfo: "Scheduled re-check in 2 weeks",
      remarks: "Advised to attend PHC follow-up",
      recordedBy: asha1._id,
    },
    {
      recordId: "HLT-1002",
      memberId: m4._id,
      householdId: hh1._id,
      reportedCondition: "Joint stiffness & mobility check",
      recordedDate: daysFromToday(-5),
      screeningDetails: "Elderly home survey vitals",
      bloodPressure: "128/82 mmHg",
      bloodSugar: "112 mg/dL",
      followUpInfo: "Referred for PHC physiotherapy check",
      recordedBy: asha1._id,
    },
  ]);

  await HomeVisitModel.insertMany([
    {
      visitId: "VST-1001",
      householdId: hh1._id,
      ashaWorkerId: asha1._id,
      visitDate: daysFromToday(-7),
      visitPurpose: "Routine Maternal & Infant Follow-up",
      familyMembersContacted: ["Ramesh Verma", "Pooja Verma", "Savitri Verma"],
      healthInfoCollected: "ANC card verified, infant feeding status updated",
      pregnancyInquiry: { checked: true, notes: "Pooja Verma ANC book updated" },
      childImmunizationInquiry: { checked: true, notes: "Pentavalent-3 due soon" },
      elderlyCareRequired: { checked: true, notes: "BP measurement logged for Savitri Verma" },
      healthAwarenessProvided: "Clean drinking water & handwashing awareness",
      referralRequired: false,
      nextVisitDate: daysFromToday(7),
      status: "completed",
    },
    {
      visitId: "VST-1002",
      householdId: hh2._id,
      ashaWorkerId: asha1._id,
      visitDate: daysFromToday(-2),
      visitPurpose: "ANC Registration Follow-up",
      familyMembersContacted: ["Anjali Yadav"],
      healthInfoCollected: "Checked PHC registration slip",
      pregnancyInquiry: { checked: true, notes: "Confirmed next PHC checkup date" },
      childImmunizationInquiry: { checked: false },
      elderlyCareRequired: { checked: false },
      healthAwarenessProvided: "Nutrition & iron-rich diet awareness",
      referralRequired: true,
      nextVisitDate: daysFromToday(5),
      status: "pending",
    },
    {
      visitId: "VST-1003",
      householdId: hh3._id,
      ashaWorkerId: asha2._id,
      visitDate: daysFromToday(-4),
      visitPurpose: "Child Immunization Outreach",
      familyMembersContacted: ["Prakash Solanki"],
      healthInfoCollected: "Reminded family about MR-1 immunization session",
      pregnancyInquiry: { checked: false },
      childImmunizationInquiry: { checked: true, notes: "MR-1 catch-up needed" },
      elderlyCareRequired: { checked: false },
      healthAwarenessProvided: "Immunization schedule briefing",
      referralRequired: false,
      status: "completed",
    },
  ]);

  await HospitalReferralModel.insertMany([
    {
      referralId: "REF-1001",
      memberId: m1._id,
      householdId: hh1._id,
      assignedWorkerId: asha1._id,
      referralReason: "Routine PHC blood pressure evaluation",
      referredFacility: "Rampur Primary Health Center (PHC)",
      referralDate: daysFromToday(-10),
      status: "completed",
      followUpResult: "Attended PHC; follow-up scheduled after 30 days",
      remarks: "OPD slip verified",
    },
    {
      referralId: "REF-1002",
      memberId: m5._id,
      householdId: hh2._id,
      assignedWorkerId: asha1._id,
      referralReason: "Routine ANC ultrasound & lab work",
      referredFacility: "District Civil Hospital",
      referralDate: daysFromToday(-2),
      status: "pending",
      remarks: "Scheduled for this week",
    },
  ]);

  await FollowUpModel.insertMany([
    {
      followUpId: "FUP-1001",
      householdId: hh1._id,
      memberId: m2._id,
      assignedWorkerId: asha1._id,
      category: "Pregnancy checkup",
      dueDate: daysFromToday(3),
      status: "pending",
      notes: "Accompany for ANC checkup at Rampur PHC",
    },
    {
      followUpId: "FUP-1002",
      householdId: hh1._id,
      memberId: m3._id,
      assignedWorkerId: asha1._id,
      category: "Child immunization",
      dueDate: daysFromToday(4),
      status: "pending",
      notes: "Pentavalent-3 session reminder",
    },
    {
      followUpId: "FUP-1003",
      householdId: hh3._id,
      memberId: m6._id,
      assignedWorkerId: asha2._id,
      category: "Child immunization",
      dueDate: daysFromToday(-3),
      status: "overdue",
      notes: "MR-1 catch-up visit",
    },
    {
      followUpId: "FUP-1004",
      householdId: hh1._id,
      memberId: m1._id,
      assignedWorkerId: asha1._id,
      category: "General health visit",
      dueDate: daysFromToday(-6),
      completedDate: daysFromToday(-5),
      status: "completed",
      notes: "BP reading recorded and logged",
    },
  ]);

  await ActivityLogModel.create({
    actorId: admin._id,
    actorName: admin.fullName,
    actorRole: admin.role,
    action: "SYSTEM_SEED",
    entityType: "System",
    entityId: "INIT",
    summary: "Initialized ASHA HealthTrack accounts, households, visits, and configurable schedules.",
  });

  logger.info("Seeded initial ASHA HealthTrack data (ADM-001, SUP-101, ASH-201, ASH-202)");
}

export async function connectMongoDB(): Promise<void> {
  const rawUri = process.env.MONGODB_URI || "";
  if (rawUri.includes("<db_password>")) {
    throw new Error("MONGODB_URI still contains <db_password>. Replace it with your Atlas password in backend/.env.");
  }
  const uri = getMongoUri();
  if (uri.startsWith("mongodb+srv://")) {
    const servers = dns.getServers();
    if (servers.length === 0 || servers.every((s) => s === "127.0.0.1" || s === "::1")) {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
    }
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  logger.info({ db: mongoose.connection.name, host: mongoose.connection.host }, "Connected to MongoDB");
  await seedInitialData();
  await ensureVaaksetuSeedData();
}

export function isMongoConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function disconnectMongoDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
