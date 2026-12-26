import { Router, type IRouter } from "express";
import {
  buildPregnancyMilestones,
  calculateEddFromLmp,
  calculatePregnancyWeeks,
  evaluatePregnancyRiskFlags,
  generateRecordCode,
  logActivity,
} from "../lib/automation";
import { getAllowedWorkerIds, requireAuth, requireRole } from "../middleware/auth";
import { FamilyMemberModel } from "../models/FamilyMember";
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

    const lmpDate = b.lmpDate ? new Date(b.lmpDate) : undefined;
    const expectedDeliveryDate = b.expectedDeliveryDate
      ? new Date(b.expectedDeliveryDate)
      : lmpDate
        ? calculateEddFromLmp(lmpDate)
        : undefined;

    const created = await PregnancyRecordModel.create({
      pregnancyId: String(b.pregnancyId || generateRecordCode("PRG")).trim().toUpperCase(),
      memberId: member._id,
      householdId: member.householdId,
      assignedWorkerId: req.currentUser!.role === "asha" ? req.currentUser!._id : b.assignedWorkerId || req.currentUser!._id,
      registrationDate: b.registrationDate ? new Date(b.registrationDate) : new Date(),
      pregnancyNumber: b.pregnancyNumber ? Number(b.pregnancyNumber) : 1,
      previousPregnancyHistory: b.previousPregnancyHistory ? String(b.previousPregnancyHistory).trim() : undefined,
      bloodGroup: b.bloodGroup ? String(b.bloodGroup).trim() : member.bloodGroup || undefined,
      lmpDate,
      expectedDeliveryDate,
      hospitalRegistration: {
        hospitalName: b.hospitalName ? String(b.hospitalName).trim() : undefined,
        registrationNumber: b.registrationNumber ? String(b.registrationNumber).trim() : undefined,
        registeredDate: b.hospitalRegisteredDate ? new Date(b.hospitalRegisteredDate) : undefined,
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
      visitDate: req.body?.visitDate ? new Date(req.body.visitDate) : new Date(),
      bpRecorded: req.body?.bpRecorded ? String(req.body.bpRecorded).trim() : undefined,
      weightKg: req.body?.weightKg !== undefined && req.body.weightKg !== "" ? Number(req.body.weightKg) : undefined,
      hemoglobin: req.body?.hemoglobin ? String(req.body.hemoglobin).trim() : undefined,
      notes: req.body?.notes ? String(req.body.notes).trim() : undefined,
      nextCheckupDate: req.body?.nextCheckupDate ? new Date(req.body.nextCheckupDate) : undefined,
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
    record.tdVaccinations.push({
      doseName: String(b.doseName).trim(),
      dueDate: b.dueDate ? new Date(b.dueDate) : undefined,
      givenDate: b.givenDate ? new Date(b.givenDate) : undefined,
      status: b.givenDate ? "completed" : b.status || "upcoming",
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
      givenDate: b.givenDate ? new Date(b.givenDate) : new Date(),
      nextFollowUpDate: b.nextFollowUpDate ? new Date(b.nextFollowUpDate) : undefined,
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
    const allowed = await getAllowedWorkerIds(req.currentUser!);
    if (allowed && !allowed.some((w) => String(w) === String(existing.assignedWorkerId))) {
      res.status(403).json({ error: "You are not assigned to delete this pregnancy record." });
      return;
    }
    await PregnancyRecordModel.findByIdAndDelete(existing._id);
    await FamilyMemberModel.updateOne(
      { _id: existing.memberId, specialCareRequirement: "Pregnant" },
      { $set: { specialCareRequirement: "None" } },
    );
    await logActivity(req.currentUser!, "PREGNANCY_DELETED", "PregnancyRecord", existing.pregnancyId, `Deleted pregnancy record ${existing.pregnancyId}.`);
    res.json({ message: `Deleted pregnancy record ${existing.pregnancyId}.` });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete pregnancy record" });
  }
});

export default router;
