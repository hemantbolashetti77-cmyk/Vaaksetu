import { Router, type IRouter } from "express";
import { generateRecordCode, logActivity, parseIndianDate } from "../lib/automation";
import { canAccessWorkerOrHousehold, deleteMemberAndRelatedRecords } from "../lib/memberCascade";
import { getAllowedWorkerIds, requireAuth, requireRole } from "../middleware/auth";
import { FamilyMemberModel } from "../models/FamilyMember";
import { FollowUpModel } from "../models/FollowUp";
import { GeneralHealthRecordModel } from "../models/GeneralHealthRecord";
import { HomeVisitModel } from "../models/HomeVisit";
import { HospitalReferralModel } from "../models/HospitalReferral";
import { HouseholdModel } from "../models/Household";
import { ImmunizationRecordModel } from "../models/ImmunizationRecord";
import { MedicineDistributionModel } from "../models/MedicineDistribution";
import { PregnancyRecordModel } from "../models/PregnancyRecord";

const router: IRouter = Router();
router.use(requireAuth);

function calculateAgeYears(dob: Date): number {
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return Math.max(0, age);
}

router.get("/", async (req, res) => {
  try {
    const allowed = await getAllowedWorkerIds(req.currentUser!);
    const query: Record<string, unknown> = {};
    if (allowed) {
      const hhs = await HouseholdModel.find({ assignedWorkerId: { $in: allowed } }).select("_id");
      query.householdId = { $in: hhs.map((h) => h._id) };
    }
    if (req.query.householdId) query.householdId = String(req.query.householdId);
    if (req.query.gender && req.query.gender !== "all") query.gender = String(req.query.gender);
    if (req.query.specialCare && req.query.specialCare !== "all") query.specialCareRequirement = String(req.query.specialCare);
    if (req.query.active === "true") query.isActive = true;
    if (req.query.search) {
      const regex = new RegExp(String(req.query.search).trim(), "i");
      query.$or = [{ fullName: regex }, { memberId: regex }, { contactNumber: regex }];
    }

    const docs = await FamilyMemberModel.find(query)
      .sort({ createdAt: -1 })
      .populate("householdId", "householdId headOfFamily village wardNumber");

    res.json({
      members: docs.map((m) => ({
        ...m.toObject(),
        id: String(m._id),
        calculatedAge: calculateAgeYears(m.dateOfBirth),
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load family members" });
  }
});

router.get("/:id/history", async (req, res) => {
  try {
    const member = await FamilyMemberModel.findById(req.params.id).populate({
      path: "householdId",
      populate: { path: "assignedWorkerId", select: "fullName userCode phone" },
    });
    if (!member) {
      res.status(404).json({ error: "Family member not found" });
      return;
    }

    const [pregnancies, immunizations, healthRecords, medicineDistributions, referrals, followUps, homeVisits] = await Promise.all([
      PregnancyRecordModel.find({ memberId: member._id }).sort({ registrationDate: -1 }),
      ImmunizationRecordModel.find({ memberId: member._id }).sort({ nextDueDate: 1, vaccinationDate: -1 }),
      GeneralHealthRecordModel.find({ memberId: member._id }).sort({ recordedDate: -1 }).populate("recordedBy", "fullName userCode"),
      MedicineDistributionModel.find({ memberId: member._id }).sort({ distributedDate: -1 }).populate("distributedBy", "fullName userCode"),
      HospitalReferralModel.find({ memberId: member._id }).sort({ referralDate: -1 }),
      FollowUpModel.find({ memberId: member._id }).sort({ dueDate: 1 }).populate("assignedWorkerId", "fullName userCode"),
      HomeVisitModel.find({ householdId: member.householdId?._id ?? member.householdId })
        .sort({ visitDate: -1 })
        .limit(15)
        .populate("ashaWorkerId", "fullName userCode"),
    ]);

    res.json({
      member: { ...member.toObject(), id: String(member._id), calculatedAge: calculateAgeYears(member.dateOfBirth) },
      household: member.householdId,
      pregnancies,
      immunizations,
      healthRecords,
      medicineDistributions,
      referrals,
      followUps,
      homeVisits,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load member health history" });
  }
});

router.post("/check-duplicate", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const fullName = String(req.body?.fullName ?? "").trim();
    const dobRaw = parseIndianDate(req.body?.dateOfBirth) ?? null;
    const contactNumber = String(req.body?.contactNumber ?? "").trim();

    const orClauses: Array<Record<string, unknown>> = [];
    if (fullName && dobRaw && !Number.isNaN(dobRaw.getTime())) {
      const start = new Date(dobRaw);
      start.setHours(0, 0, 0, 0);
      const end = new Date(dobRaw);
      end.setHours(23, 59, 59, 999);
      orClauses.push({
        fullName: new RegExp(`^${fullName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
        dateOfBirth: { $gte: start, $lte: end },
      });
    }
    if (contactNumber.length >= 8 && dobRaw && !Number.isNaN(dobRaw.getTime())) {
      const start = new Date(dobRaw);
      start.setHours(0, 0, 0, 0);
      const end = new Date(dobRaw);
      end.setHours(23, 59, 59, 999);
      orClauses.push({ contactNumber, dateOfBirth: { $gte: start, $lte: end } });
    }

    if (orClauses.length === 0) {
      res.json({ duplicates: [] });
      return;
    }

    const duplicates = await FamilyMemberModel.find({ $or: orClauses })
      .limit(5)
      .populate("householdId", "householdId headOfFamily village");
    res.json({ duplicates });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Duplicate check failed" });
  }
});

router.post("/", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const b = req.body ?? {};
    const household = await HouseholdModel.findById(b.householdId);
    if (!household) {
      res.status(404).json({ error: "Selected household not found." });
      return;
    }
    if (!b.fullName || !b.dateOfBirth || !b.gender || !b.relationshipWithHead) {
      res.status(400).json({ error: "Full name, date of birth, gender, and relationship are required." });
      return;
    }
    const dob = parseIndianDate(b.dateOfBirth);
    if (!dob || Number.isNaN(dob.getTime()) || dob > new Date()) {
      res.status(400).json({ error: "Date of birth must be a valid past or today date." });
      return;
    }

    const created = await FamilyMemberModel.create({
      memberId: String(b.memberId || generateRecordCode("MEM")).trim().toUpperCase(),
      householdId: household._id,
      fullName: String(b.fullName).trim(),
      dateOfBirth: dob,
      gender: b.gender,
      relationshipWithHead: String(b.relationshipWithHead).trim(),
      occupation: String(b.occupation || "Not specified").trim(),
      contactNumber: String(b.contactNumber || "").trim(),
      bloodGroup: String(b.bloodGroup || "").trim(),
      healthHistory: String(b.healthHistory || "").trim(),
      birthWeightKg: b.birthWeightKg !== undefined && b.birthWeightKg !== "" ? Number(b.birthWeightKg) : undefined,
      birthPlace: b.birthPlace ? String(b.birthPlace).trim() : undefined,
      parentNames: b.parentNames ? String(b.parentNames).trim() : undefined,
      consentGiven: b.consentGiven !== undefined ? Boolean(b.consentGiven) : true,
      consentDate: b.consentGiven !== false ? new Date() : undefined,
      specialCareRequirement: b.specialCareRequirement || "None",
      isActive: b.isActive !== undefined ? Boolean(b.isActive) : true,
    });

    household.familyMemberCount = await FamilyMemberModel.countDocuments({ householdId: household._id, isActive: true });
    await household.save();

    await logActivity(req.currentUser!, "MEMBER_ADDED", "FamilyMember", created.memberId, `Added ${created.fullName} to household ${household.householdId}.`);
    const populated = await created.populate("householdId", "householdId headOfFamily village wardNumber");
    res.status(201).json({
      member: { ...populated.toObject(), id: String(populated._id), calculatedAge: calculateAgeYears(populated.dateOfBirth) },
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to add family member" });
  }
});

router.patch("/:id", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const patch = { ...req.body };
    delete patch.memberId;
    if (patch.dateOfBirth) {
      const dob = parseIndianDate(patch.dateOfBirth);
      if (!dob || Number.isNaN(dob.getTime()) || dob > new Date()) {
        res.status(400).json({ error: "Date of birth cannot be in the future." });
        return;
      }
      patch.dateOfBirth = dob;
    }
    const updated = await FamilyMemberModel.findByIdAndUpdate(
      req.params.id,
      { $set: patch },
      { returnDocument: "after", runValidators: true },
    ).populate("householdId", "householdId headOfFamily village wardNumber");
    if (!updated) {
      res.status(404).json({ error: "Family member not found" });
      return;
    }
    await logActivity(req.currentUser!, "MEMBER_UPDATED", "FamilyMember", updated.memberId, `Updated profile for ${updated.fullName}.`);
    res.json({ member: { ...updated.toObject(), id: String(updated._id), calculatedAge: calculateAgeYears(updated.dateOfBirth) } });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update family member" });
  }
});

router.delete("/:id", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const member = await FamilyMemberModel.findById(req.params.id);
    if (!member) {
      res.status(404).json({ error: "Family member not found" });
      return;
    }
    const hasAccess = await canAccessWorkerOrHousehold(req.currentUser!, undefined, member.householdId);
    if (!hasAccess) {
      res.status(403).json({ error: "You are not assigned to delete this patient record." });
      return;
    }
    await deleteMemberAndRelatedRecords(member._id);
    await logActivity(req.currentUser!, "MEMBER_DELETED", "FamilyMember", member.memberId, `Deleted patient ${member.fullName} (${member.memberId}) and all linked records.`);
    res.json({ message: `Deleted ${member.fullName} (${member.memberId}).` });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete family member" });
  }
});

export default router;
