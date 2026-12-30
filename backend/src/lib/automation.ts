import type { Types } from "mongoose";
import { ActivityLogModel } from "../models/ActivityLog";
import { FollowUpModel } from "../models/FollowUp";
import { HealthRuleModel } from "../models/HealthRule";
import { HomeVisitModel } from "../models/HomeVisit";
import { HospitalReferralModel } from "../models/HospitalReferral";
import { ImmunizationRecordModel } from "../models/ImmunizationRecord";
import { NotificationModel, type NotificationType } from "../models/Notification";
import { PostnatalRecordModel } from "../models/PostnatalRecord";
import { PregnancyRecordModel, type IPregnancyRecord } from "../models/PregnancyRecord";
import type { IUser } from "../models/User";

export function generateRecordCode(prefix: string): string {
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `${prefix.toUpperCase()}-${rand}`;
}

export async function logActivity(
  actor: IUser,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
): Promise<void> {
  try {
    await ActivityLogModel.create({
      actorId: actor._id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action,
      entityType,
      entityId,
      summary,
    });
  } catch {
    // Do not fail primary writes if logging fails
  }
}

export function getStartOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Parses Indian DD/MM/YYYY or DD-MM-YYYY strings as well as ISO YYYY-MM-DD / Date values.
 * Prevents month/day swaps when Indian date strings are sent to the API.
 */
export function parseIndianDate(raw: unknown): Date | undefined {
  if (!raw) return undefined;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? undefined : raw;
  const s = String(raw).trim();
  if (!s) return undefined;
  const inMatch = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (inMatch) {
    const day = Number(inMatch[1]);
    const month = Number(inMatch[2]);
    const year = Number(inMatch[3]);
    const d = new Date(Date.UTC(year, month - 1, day));
    if (d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day) {
      return d;
    }
    return undefined;
  }
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

/** Deterministic LMP -> EDD calculation (Naegele's rule: +280 days). */
export function calculateEddFromLmp(lmpDate: Date): Date {
  const edd = new Date(lmpDate);
  edd.setDate(edd.getDate() + 280);
  return edd;
}

/** Deterministic gestational age calculation in weeks and days. */
export function calculatePregnancyWeeks(lmpDate?: Date | null): {
  weeks: number;
  days: number;
  trimester: 1 | 2 | 3 | null;
} {
  if (!lmpDate) return { weeks: 0, days: 0, trimester: null };
  const ms = Date.now() - new Date(lmpDate).getTime();
  if (ms < 0) return { weeks: 0, days: 0, trimester: 1 };
  const totalDays = Math.floor(ms / (1000 * 60 * 60 * 24));
  const weeks = Math.floor(totalDays / 7);
  const days = totalDays % 7;
  const trimester: 1 | 2 | 3 = weeks < 13 ? 1 : weeks < 28 ? 2 : 3;
  return { weeks, days, trimester };
}

/** Rule-based ANC milestone calendar derived strictly from LMP date. */
export function buildPregnancyMilestones(lmpDate?: Date | null) {
  if (!lmpDate) return [];
  const base = new Date(lmpDate);
  const atWeek = (w: number) => {
    const d = new Date(base);
    d.setDate(d.getDate() + w * 7);
    return d.toISOString();
  };
  return [
    { label: "ANC-1 (Early Registration)", targetWeek: 12, targetDate: atWeek(12), guidance: "Confirm pregnancy, baseline Hb, BP, weight & Td-1 check per PHC protocol." },
    { label: "ANC-2 (Mid-Pregnancy)", targetWeek: 20, targetDate: atWeek(20), guidance: "Routine ANC check, Td-2 check, IFA & Calcium counselling per doctor plan." },
    { label: "ANC-3 (Third Trimester Start)", targetWeek: 28, targetDate: atWeek(28), guidance: "Hb, BP, weight monitoring, birth preparedness discussion." },
    { label: "ANC-4 (Pre-Delivery Review)", targetWeek: 36, targetDate: atWeek(36), guidance: "Confirm delivery hospital plan, transport readiness & warning sign briefing." },
    { label: "Expected Delivery Window", targetWeek: 40, targetDate: atWeek(40), guidance: "Estimated Delivery Date (LMP + 280 days). Refer to hospital per clinician plan." },
  ];
}

function parseNumericValue(raw?: string): number | null {
  if (!raw) return null;
  const m = raw.match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : null;
}

function parseSystolicBp(raw?: string): { systolic: number; diastolic: number } | null {
  if (!raw) return null;
  const m = raw.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  if (!m) return null;
  return { systolic: Number(m[1]), diastolic: Number(m[2]) };
}

function compareThreshold(value: number, op: string | undefined, threshold: number): boolean {
  switch (op) {
    case "lt":
      return value < threshold;
    case "lte":
      return value <= threshold;
    case "gt":
      return value > threshold;
    case "gte":
      return value >= threshold;
    case "eq":
      return value === threshold;
    default:
      return false;
  }
}

/**
 * Evaluates predefined, Admin-configured high-risk pregnancy referral flags.
 * Strictly rule-based (non-diagnostic) — only flags for qualified doctor review.
 */
export async function evaluatePregnancyRiskFlags(
  pregnancy: IPregnancyRecord,
  motherDob?: Date | null,
): Promise<Array<{ ruleCode: string; title: string; severity: string; source: string; detail: string }>> {
  const rules = await HealthRuleModel.find({
    category: "pregnancy_high_risk",
    isActive: true,
  });

  const latestAnc = pregnancy.ancCheckups.length > 0
    ? pregnancy.ancCheckups[pregnancy.ancCheckups.length - 1]
    : undefined;

  const latestHb = parseNumericValue(latestAnc?.hemoglobin);
  const latestBp = parseSystolicBp(latestAnc?.bpRecorded);

  let motherAge: number | null = null;
  if (motherDob) {
    const today = new Date();
    motherAge = today.getFullYear() - motherDob.getFullYear();
    const m = today.getMonth() - motherDob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < motherDob.getDate())) motherAge--;
  }

  const flags: Array<{ ruleCode: string; title: string; severity: string; source: string; detail: string }> = [];

  for (const r of rules) {
    const thresholdNum = r.thresholdValue !== undefined ? Number(r.thresholdValue) : NaN;
    if (r.conditionField === "hemoglobin" && latestHb !== null && !Number.isNaN(thresholdNum)) {
      if (compareThreshold(latestHb, r.operator, thresholdNum)) {
        flags.push({
          ruleCode: r.ruleCode,
          title: r.title,
          severity: r.severity,
          source: r.approvedSource,
          detail: `Recorded Hb: ${latestHb} g/dL (Rule threshold: ${r.operator} ${thresholdNum})`,
        });
      }
    } else if (r.conditionField === "bp_systolic" && latestBp && !Number.isNaN(thresholdNum)) {
      if (compareThreshold(latestBp.systolic, r.operator, thresholdNum)) {
        flags.push({
          ruleCode: r.ruleCode,
          title: r.title,
          severity: r.severity,
          source: r.approvedSource,
          detail: `Recorded BP: ${latestBp.systolic}/${latestBp.diastolic} mmHg (Rule threshold: systolic ${r.operator} ${thresholdNum})`,
        });
      }
    } else if (r.conditionField === "bp_diastolic" && latestBp && !Number.isNaN(thresholdNum)) {
      if (compareThreshold(latestBp.diastolic, r.operator, thresholdNum)) {
        flags.push({
          ruleCode: r.ruleCode,
          title: r.title,
          severity: r.severity,
          source: r.approvedSource,
          detail: `Recorded BP: ${latestBp.systolic}/${latestBp.diastolic} mmHg (Rule threshold: diastolic ${r.operator} ${thresholdNum})`,
        });
      }
    } else if (r.conditionField === "mother_age_low" && motherAge !== null && !Number.isNaN(thresholdNum)) {
      if (compareThreshold(motherAge, r.operator, thresholdNum)) {
        flags.push({
          ruleCode: r.ruleCode,
          title: r.title,
          severity: r.severity,
          source: r.approvedSource,
          detail: `Recorded Age: ${motherAge} yrs (Rule threshold: ${r.operator} ${thresholdNum})`,
        });
      }
    } else if (r.conditionField === "mother_age_high" && motherAge !== null && !Number.isNaN(thresholdNum)) {
      if (compareThreshold(motherAge, r.operator, thresholdNum)) {
        flags.push({
          ruleCode: r.ruleCode,
          title: r.title,
          severity: r.severity,
          source: r.approvedSource,
          detail: `Recorded Age: ${motherAge} yrs (Rule threshold: ${r.operator} ${thresholdNum})`,
        });
      }
    }
  }

  return flags;
}

export async function syncOverdueStatuses(): Promise<void> {
  const today = getStartOfToday();

  await FollowUpModel.updateMany(
    { status: "pending", dueDate: { $lt: today } },
    { $set: { status: "overdue" } },
  );

  await ImmunizationRecordModel.updateMany(
    { status: "upcoming", nextDueDate: { $lt: today } },
    { $set: { status: "overdue" } },
  );

  await HomeVisitModel.updateMany(
    { status: "pending", visitDate: { $lt: today } },
    { $set: { status: "missed" } },
  );
}

/** Rule-based notification generator based purely on dates and MongoDB conditions. */
export async function syncDateNotifications(recipient: IUser): Promise<void> {
  await syncOverdueStatuses();

  const today = getStartOfToday();
  const in7Days = new Date(today);
  in7Days.setDate(in7Days.getDate() + 7);
  in7Days.setHours(23, 59, 59, 999);

  const isPatient = recipient.role === "patient";
  if (isPatient && !recipient.linkedMemberId) return;

  const workerScope: Record<string, unknown> = isPatient
    ? { memberId: recipient.linkedMemberId }
    : recipient.role === "asha"
      ? { assignedWorkerId: recipient._id }
      : {};

  const visitScope: Record<string, unknown> = isPatient
    ? { _id: { $in: [] } }
    : recipient.role === "asha"
      ? { ashaWorkerId: recipient._id }
      : {};

  const postnatalScope: Record<string, unknown> = isPatient
    ? { motherMemberId: recipient.linkedMemberId }
    : recipient.role === "asha"
      ? { assignedWorkerId: recipient._id }
      : {};

  const candidates: Array<{
    type: NotificationType;
    title: string;
    message: string;
    dueDate?: Date;
    relatedEntityType: string;
    relatedEntityId: string;
    dedupeKey: string;
  }> = [];

  // 1. Follow-up reminders
  const followUps = await FollowUpModel.find({
    ...workerScope,
    status: { $in: ["pending", "overdue"] },
    dueDate: { $lte: in7Days },
  })
    .populate("householdId", "householdId headOfFamily village")
    .limit(20);

  for (const f of followUps) {
    const hh = f.householdId as unknown as { householdId?: string; headOfFamily?: string } | null;
    const isOverdue = f.status === "overdue" || f.dueDate < today;
    candidates.push({
      type: isOverdue ? "missed_appointment" : "followup_upcoming",
      title: isOverdue ? `Overdue Follow-up (${f.category})` : `Upcoming Follow-up (${f.category})`,
      message: `${hh?.headOfFamily || "Household"} (${hh?.householdId || ""}) — due ${f.dueDate.toISOString().slice(0, 10)}.`,
      dueDate: f.dueDate,
      relatedEntityType: "FollowUp",
      relatedEntityId: f.followUpId,
      dedupeKey: `${String(recipient._id)}:followup:${f.followUpId}:${f.status}`,
    });
  }

  // 2. Child vaccinations & Polio dose reminders
  const vaccines = await ImmunizationRecordModel.find({
    ...workerScope,
    status: { $in: ["upcoming", "overdue", "missed"] },
    nextDueDate: { $lte: in7Days },
  })
    .populate("memberId", "fullName memberId")
    .limit(25);

  for (const v of vaccines) {
    const m = v.memberId as unknown as { fullName?: string; memberId?: string } | null;
    const isPolio = /opv|polio|ipv/i.test(v.vaccineName);
    const isOverdue = v.status === "overdue" || v.status === "missed" || (v.nextDueDate ? v.nextDueDate < today : false);
    candidates.push({
      type: isPolio ? "polio_dose" : "vaccination_due",
      title: isOverdue ? `Overdue ${isPolio ? "Polio Dose" : "Vaccine"}: ${v.vaccineName}` : `${isPolio ? "Polio Dose" : "Vaccine"} Due: ${v.vaccineName}`,
      message: `${m?.fullName || "Child"} (${m?.memberId || ""}) — ${v.doseNumber} due ${v.nextDueDate?.toISOString().slice(0, 10) ?? "soon"}.`,
      dueDate: v.nextDueDate,
      relatedEntityType: "ImmunizationRecord",
      relatedEntityId: v.childRecordId,
      dedupeKey: `${String(recipient._id)}:vaccine:${v.childRecordId}:${v.status}`,
    });
  }

  // 3. Pregnancy ANC, Td Vaccination, IFA & Calcium follow-up reminders
  const pregnancies = await PregnancyRecordModel.find({
    ...workerScope,
    status: "active",
  })
    .populate("memberId", "fullName memberId")
    .limit(20);

  for (const p of pregnancies) {
    const m = p.memberId as unknown as { fullName?: string; memberId?: string } | null;
    const withDate = p.ancCheckups.filter((c) => c.nextCheckupDate);
    const latestNext = withDate.length > 0 ? withDate[withDate.length - 1].nextCheckupDate : undefined;
    if (latestNext && latestNext <= in7Days) {
      candidates.push({
        type: latestNext < today ? "missed_appointment" : "pregnancy_checkup",
        title: latestNext < today ? "Overdue ANC Checkup" : "Upcoming ANC Checkup",
        message: `${m?.fullName || "Expectant Mother"} (${p.pregnancyId}) — ANC checkup scheduled for ${latestNext.toISOString().slice(0, 10)}.`,
        dueDate: latestNext,
        relatedEntityType: "PregnancyRecord",
        relatedEntityId: p.pregnancyId,
        dedupeKey: `${String(recipient._id)}:anc:${p.pregnancyId}:${latestNext.toISOString().slice(0, 10)}`,
      });
    }

    for (const td of p.tdVaccinations || []) {
      if (td.status !== "completed" && td.dueDate && td.dueDate <= in7Days) {
        candidates.push({
          type: "td_vaccination",
          title: td.dueDate < today ? `Overdue ${td.doseName}` : `Upcoming ${td.doseName}`,
          message: `${m?.fullName || "Expectant Mother"} (${p.pregnancyId}) — ${td.doseName} due ${td.dueDate.toISOString().slice(0, 10)}.`,
          dueDate: td.dueDate,
          relatedEntityType: "PregnancyRecord",
          relatedEntityId: p.pregnancyId,
          dedupeKey: `${String(recipient._id)}:td:${p.pregnancyId}:${td.doseName}:${td.dueDate.toISOString().slice(0, 10)}`,
        });
      }
    }

    for (const sup of p.supplementationRecords || []) {
      if (sup.nextFollowUpDate && sup.nextFollowUpDate <= in7Days && (sup.supplementType === "IFA" || sup.supplementType === "Calcium")) {
        candidates.push({
          type: sup.supplementType === "IFA" ? "ifa_followup" : "calcium_followup",
          title: `${sup.supplementType} Follow-up Reminder`,
          message: `${m?.fullName || "Expectant Mother"} (${p.pregnancyId}) — ${sup.supplementType} follow-up scheduled for ${sup.nextFollowUpDate.toISOString().slice(0, 10)}.`,
          dueDate: sup.nextFollowUpDate,
          relatedEntityType: "PregnancyRecord",
          relatedEntityId: p.pregnancyId,
          dedupeKey: `${String(recipient._id)}:sup:${p.pregnancyId}:${sup.supplementType}:${sup.nextFollowUpDate.toISOString().slice(0, 10)}`,
        });
      }
    }
  }

  // 4. Postnatal visit reminders
  const postnatal = await PostnatalRecordModel.find({
    ...postnatalScope,
    status: "active",
    nextFollowUpDate: { $lte: in7Days },
  })
    .populate("motherMemberId", "fullName memberId")
    .limit(15);

  for (const pn of postnatal) {
    const m = pn.motherMemberId as unknown as { fullName?: string } | null;
    candidates.push({
      type: "postnatal_visit",
      title: pn.nextFollowUpDate && pn.nextFollowUpDate < today ? `Overdue Postnatal Visit (${pn.postnatalId})` : `Upcoming Postnatal Visit (${pn.postnatalId})`,
      message: `${m?.fullName || "Mother"} & newborn — postnatal check due ${pn.nextFollowUpDate?.toISOString().slice(0, 10)}.`,
      dueDate: pn.nextFollowUpDate,
      relatedEntityType: "PostnatalRecord",
      relatedEntityId: pn.postnatalId,
      dedupeKey: `${String(recipient._id)}:postnatal:${pn.postnatalId}:${pn.nextFollowUpDate?.toISOString().slice(0, 10)}`,
    });
  }

  // 5. Pending hospital referrals
  const referrals = await HospitalReferralModel.find({
    ...workerScope,
    status: "pending",
  })
    .populate("memberId", "fullName memberId")
    .limit(15);

  for (const r of referrals) {
    const m = r.memberId as unknown as { fullName?: string } | null;
    candidates.push({
      type: "referral_pending",
      title: `Pending Hospital Referral (${r.referralId})`,
      message: `${m?.fullName || "Member"} referred to ${r.referredFacility} — follow-up status pending.`,
      dueDate: r.referralDate,
      relatedEntityType: "HospitalReferral",
      relatedEntityId: r.referralId,
      dedupeKey: `${String(recipient._id)}:referral:${r.referralId}`,
    });
  }

  // 6. Missed / overdue home visits (staff only)
  if (!isPatient) {
    const overdueVisits = await HomeVisitModel.find({
      ...visitScope,
      status: { $in: ["pending", "rescheduled", "missed"] },
      visitDate: { $lt: today },
    })
      .populate("householdId", "householdId headOfFamily")
      .limit(15);

    for (const hv of overdueVisits) {
      const hh = hv.householdId as unknown as { householdId?: string; headOfFamily?: string } | null;
      candidates.push({
        type: "visit_overdue",
        title: `Missed/Overdue Home Visit (${hv.visitId})`,
        message: `${hh?.headOfFamily || "Household"} (${hh?.householdId || ""}) visit planned for ${hv.visitDate.toISOString().slice(0, 10)} requires attention.`,
        dueDate: hv.visitDate,
        relatedEntityType: "HomeVisit",
        relatedEntityId: hv.visitId,
        dedupeKey: `${String(recipient._id)}:visit:${hv.visitId}`,
      });
    }
  }

  for (const item of candidates) {
    await NotificationModel.updateOne(
      { dedupeKey: item.dedupeKey },
      {
        $setOnInsert: {
          recipientId: recipient._id as Types.ObjectId,
          ...item,
          isRead: false,
        },
      },
      { upsert: true },
    );
  }
}
