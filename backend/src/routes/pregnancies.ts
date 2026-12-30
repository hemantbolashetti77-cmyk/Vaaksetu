import { Router, type IRouter } from "express";
import {
  buildPregnancyMilestones,
  calculateEddFromLmp,
  calculatePregnancyWeeks,
  evaluatePregnancyRiskFlags,
  generateRecordCode,
  logActivity,
  parseIndianDate,
} from "../lib/automation";
import { canAccessWorkerOrHousehold, deleteMemberAndRelatedRecords } from "../lib/memberCascade";
import { getAllowedWorkerIds, requireAuth, requireRole } from "../middleware/auth";
import { FamilyMemberModel } from "../models/FamilyMember";
import { HouseholdModel } from "../models/Household";
import { PregnancyRecordModel } from "../models/PregnancyRecord";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  try {
    const allowed = await getAllowedWorkerIds(req.currentUser!);
    const query: Record<string, unknown> = {};
    if (allowed) query.assignedWorkerId = { $in: allowed };
    if (req.query.status && req.query.status !== "all") query.status = String(req.query.status);
    if (req.query.memberId) query.memberId = String(req.query.memberId);

    const docs = await PregnancyRecordModel.find(query)
      .sort({ registrationDate: -1 })
      .populate("memberId", "memberId fullName dateOfBirth contactNumber")
      .populate("householdId", "householdId headOfFamily village wardNumber")
      .populate("assignedWorkerId", "fullName userCode");

    const pregnancies = await Promise.all(
      docs.map(async (p) => {
        const mother = p.memberId as unknown as { dateOfBirth?: Date } | null;
        return {
          ...p.toObject(),
          gestationalAge: calculatePregnancyWeeks(p.lmpDate),
          milestones: buildPregnancyMilestones(p.lmpDate),
          riskFlags: p.status === "active" ? await evaluatePregnancyRiskFlags(p, mother?.dateOfBirth) : [],
        };
      }),
    );

    res.json({ pregnancies });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load pregnancy records" });
  }
});

router.post("/", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const b = req.body ?? {};
    const member = await FamilyMemberModel.findById(b.memberId);
    if (!member) {
      res.status(404).json({ error: "Selected family member not found." });
      return;
    }

    const hh = await HouseholdModel.findById(member.householdId).select("assignedWorkerId");
    const lmpDate = parseIndianDate(b.lmpDate);
    const expectedDeliveryDate = parseIndianDate(b.expectedDeliveryDate) ?? (lmpDate ? calculateEddFromLmp(lmpDate) : undefined);

    const created = await PregnancyRecordModel.create({
      pregnancyId: String(b.pregnancyId || generateRecordCode("PRG")).trim().toUpperCase(),
      memberId: member._id,
      householdId: member.householdId,
      assignedWorkerId: req.currentUser!.role === "asha" ? req.currentUser!._id : b.assignedWorkerId || hh?.assignedWorkerId || req.currentUser!._id,
      registrationDate: parseIndianDate(b.registrationDate) ?? new Date(),
      pregnancyNumber: b.pregnancyNumber ? Number(b.pregnancyNumber) : 1,
      previousPregnancyHistory: b.previousPregnancyHistory ? String(b.previousPregnancyHistory).trim() : undefined,
      bloodGroup: b.bloodGroup ? String(b.bloodGroup).trim() : member.bloodGroup || undefined,
      lmpDate,
      expectedDeliveryDate,
      hospitalRegistration: {
        hospitalName: b.hospitalName ? String(b.hospitalName).trim() : undefined,
        registrationNumber: b.registrationNumber ? String(b.registrationNumber).trim() : undefined,
        registeredDate: parseIndianDate(b.hospitalRegisteredDate),
      },
      status: b.status || "active",
    });

    member.specialCareRequirement = "Pregnant";
    await member.save();

    await logActivity(req.currentUser!, "PREGNANCY_REGISTERED", "PregnancyRecord", created.pregnancyId, `Registered pregnancy ${created.pregnancyId} for ${member.fullName}.`);
    res.status(201).json({ pregnancy: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to register pregnancy" });
  }
});

router.patch("/:id", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const patch = { ...req.body };
    delete patch.pregnancyId;
    if (patch.lmpDate) patch.lmpDate = parseIndianDate(patch.lmpDate) ?? patch.lmpDate;
    if (patch.expectedDeliveryDate) patch.expectedDeliveryDate = parseIndianDate(patch.expectedDeliveryDate) ?? patch.expectedDeliveryDate;
    if (patch.deliveryDate) patch.deliveryDate = parseIndianDate(patch.deliveryDate) ?? patch.deliveryDate;
    if (patch.lmpDate && !patch.expectedDeliveryDate) {
      patch.expectedDeliveryDate = calculateEddFromLmp(new Date(patch.lmpDate));
    }
    const updated = await PregnancyRecordModel.findByIdAndUpdate(
      req.params.id,
      { $set: patch },
      { returnDocument: "after", runValidators: true },
    )
      .populate("memberId", "memberId fullName dateOfBirth")
      .populate("householdId", "householdId headOfFamily village");
    if (!updated) {
      res.status(404).json({ error: "Pregnancy record not found" });
      return;
    }
    await logActivity(req.currentUser!, "PREGNANCY_UPDATED", "PregnancyRecord", updated.pregnancyId, `Updated pregnancy record ${updated.pregnancyId}.`);
    res.json({ pregnancy: updated });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update pregnancy record" });
  }
});

router.post("/:id/anc", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const record = await PregnancyRecordModel.findById(req.params.id);
    if (!record) {
      res.status(404).json({ error: "Pregnancy record not found" });
      return;
    }
    record.ancCheckups.push({
      visitDate: parseIndianDate(req.body?.visitDate) ?? new Date(),
      bpRecorded: req.body?.bpRecorded ? String(req.body.bpRecorded).trim() : undefined,
      weightKg: req.body?.weightKg !== undefined && req.body.weightKg !== "" ? Number(req.body.weightKg) : undefined,
      hemoglobin: req.body?.hemoglobin ? String(req.body.hemoglobin).trim() : undefined,
      notes: req.body?.notes ? String(req.body.notes).trim() : undefined,
      nextCheckupDate: parseIndianDate(req.body?.nextCheckupDate),
    });
    await record.save();
    await logActivity(req.currentUser!, "ANC_CHECKUP_LOGGED", "PregnancyRecord", record.pregnancyId, `Logged ANC checkup for ${record.pregnancyId}.`);
    res.json({ pregnancy: record });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to add ANC checkup" });
  }
});

router.post("/:id/td", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const record = await PregnancyRecordModel.findById(req.params.id);
    if (!record) {
      res.status(404).json({ error: "Pregnancy record not found" });
      return;
    }
    const b = req.body ?? {};
    if (!b.doseName) {
      res.status(400).json({ error: "Td dose name is required." });
      return;
    }
    const tdGivenDate = parseIndianDate(b.givenDate);
    record.tdVaccinations.push({
      doseName: String(b.doseName).trim(),
      dueDate: parseIndianDate(b.dueDate),
      givenDate: tdGivenDate,
      status: tdGivenDate ? "completed" : b.status || "upcoming",
      notes: b.notes ? String(b.notes).trim() : undefined,
    });
    await record.save();
    await logActivity(req.currentUser!, "TD_VACCINE_LOGGED", "PregnancyRecord", record.pregnancyId, `Logged ${b.doseName} for ${record.pregnancyId}.`);
    res.json({ pregnancy: record });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to log Td vaccination" });
  }
});

router.post("/:id/supplements", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const record = await PregnancyRecordModel.findById(req.params.id);
    if (!record) {
      res.status(404).json({ error: "Pregnancy record not found" });
      return;
    }
    const b = req.body ?? {};
    const quantityGiven = Number(b.quantityGiven);
    if (!b.supplementType || Number.isNaN(quantityGiven) || quantityGiven <= 0) {
      res.status(400).json({ error: "Supplement type and positive quantity are required." });
      return;
    }
    record.supplementationRecords.push({
      supplementType: b.supplementType,
      quantityGiven,
      givenDate: parseIndianDate(b.givenDate) ?? new Date(),
      nextFollowUpDate: parseIndianDate(b.nextFollowUpDate),
      prescribedByRef: b.prescribedByRef ? String(b.prescribedByRef).trim() : undefined,
      notes: b.notes ? String(b.notes).trim() : undefined,
    });
    await record.save();
    await logActivity(req.currentUser!, "SUPPLEMENT_LOGGED", "PregnancyRecord", record.pregnancyId, `Recorded ${quantityGiven} ${b.supplementType} for ${record.pregnancyId}.`);
    res.json({ pregnancy: record });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to log supplement" });
  }
});

router.post("/:id/postnatal", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const record = await PregnancyRecordModel.findById(req.params.id);
    if (!record) {
      res.status(404).json({ error: "Pregnancy record not found" });
      return;
    }
    record.postnatalFollowUps.push({
      visitDate: req.body?.visitDate ? new Date(req.body.visitDate) : new Date(),
      motherStatus: String(req.body?.motherStatus || "Checked").trim(),
      infantStatus: String(req.body?.infantStatus || "Checked").trim(),
      notes: req.body?.notes ? String(req.body.notes).trim() : undefined,
    });
    await record.save();
    await logActivity(req.currentUser!, "POSTNATAL_LOGGED", "PregnancyRecord", record.pregnancyId, `Logged postnatal follow-up for ${record.pregnancyId}.`);
    res.json({ pregnancy: record });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to add postnatal follow-up" });
  }
});

router.delete("/:id", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const existing = await PregnancyRecordModel.findById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Pregnancy record not found" });
      return;
    }
    const hasAccess = await canAccessWorkerOrHousehold(req.currentUser!, existing.assignedWorkerId, existing.householdId);
    if (!hasAccess) {
      res.status(403).json({ error: "You are not assigned to delete this pregnancy record." });
      return;
    }
    const shouldDeleteMember = req.query.deleteMember !== "false";
    await PregnancyRecordModel.findByIdAndDelete(existing._id);

    if (shouldDeleteMember && existing.memberId) {
      await deleteMemberAndRelatedRecords(existing.memberId);
      await logActivity(req.currentUser!, "PREGNANCY_AND_PATIENT_DELETED", "PregnancyRecord", existing.pregnancyId, `Deleted pregnancy ${existing.pregnancyId} and associated patient record.`);
      res.json({ message: `Deleted pregnancy ${existing.pregnancyId} and removed patient record.`, memberDeleted: true });
      return;
    }

    await FamilyMemberModel.updateOne(
      { _id: existing.memberId, specialCareRequirement: "Pregnant" },
      { $set: { specialCareRequirement: "None" } },
    );
    await logActivity(req.currentUser!, "PREGNANCY_DELETED", "PregnancyRecord", existing.pregnancyId, `Deleted pregnancy record ${existing.pregnancyId}.`);
    res.json({ message: `Deleted pregnancy record ${existing.pregnancyId}.`, memberDeleted: false });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete pregnancy record" });
  }
});

export default router;
