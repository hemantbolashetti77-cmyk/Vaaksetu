import { Router, type IRouter } from "express";
import { generateRecordCode, getStartOfToday, logActivity, parseIndianDate, syncOverdueStatuses } from "../lib/automation";
import { canAccessWorkerOrHousehold, deleteMemberAndRelatedRecords } from "../lib/memberCascade";
import { getAllowedWorkerIds, requireAuth, requireRole } from "../middleware/auth";
import { FamilyMemberModel } from "../models/FamilyMember";
import { HouseholdModel } from "../models/Household";
import { ImmunizationRecordModel } from "../models/ImmunizationRecord";
import { VaccineScheduleModel } from "../models/VaccineSchedule";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  try {
    await syncOverdueStatuses();
    const allowed = await getAllowedWorkerIds(req.currentUser!);
    const query: Record<string, unknown> = {};
    if (allowed) query.assignedWorkerId = { $in: allowed };
    if (req.query.status && req.query.status !== "all") query.status = String(req.query.status);
    if (req.query.memberId) query.memberId = String(req.query.memberId);

    const hhScopeQuery: Record<string, unknown> = allowed ? { assignedWorkerId: { $in: allowed } } : {};
    const scopedHouseholds = await HouseholdModel.find(hhScopeQuery).select("_id");
    const scopedHhIds = scopedHouseholds.map((h) => h._id);

    const [immunizations, schedules] = await Promise.all([
      ImmunizationRecordModel.find(query)
        .sort({ nextDueDate: 1, vaccinationDate: -1 })
        .populate("memberId", "memberId fullName dateOfBirth gender")
        .populate("householdId", "householdId headOfFamily village")
        .populate("assignedWorkerId", "fullName userCode"),
      VaccineScheduleModel.find({ isActive: true }).sort({ recommendedAgeDays: 1 }),
    ]);

    const immMemberIds = immunizations
      .map((i) => {
        const ref = i.memberId as unknown as { _id?: string } | string | null;
        if (!ref) return null;
        return typeof ref === "string" ? ref : ref._id ? String(ref._id) : null;
      })
      .filter((id): id is string => Boolean(id));

    const childOr: Array<Record<string, unknown>> = [
      { specialCareRequirement: "Child Under 5" },
      { relationshipWithHead: /^Child$/i },
    ];
    if (immMemberIds.length > 0) childOr.push({ _id: { $in: immMemberIds } });

    const children = await FamilyMemberModel.find({
      householdId: { $in: scopedHhIds },
      $or: childOr,
    } as Record<string, unknown>)
      .sort({ createdAt: -1 })
      .populate("householdId", "householdId headOfFamily village");

    res.json({ immunizations, schedules, children });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load immunization records" });
  }
});

router.post("/", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const b = req.body ?? {};
    const member = await FamilyMemberModel.findById(b.memberId);
    if (!member) {
      res.status(404).json({ error: "Child family member not found." });
      return;
    }
    if (!b.vaccineName) {
      res.status(400).json({ error: "Vaccine name is required." });
      return;
    }

    const vaccinationDate = parseIndianDate(b.vaccinationDate);
    const nextDueDate = parseIndianDate(b.nextDueDate);
    const today = getStartOfToday();
    const hh = await HouseholdModel.findById(member.householdId).select("assignedWorkerId");

    let status: "completed" | "upcoming" | "overdue" = b.status || (vaccinationDate ? "completed" : "upcoming");
    if (status === "upcoming" && nextDueDate && nextDueDate < today) status = "overdue";

    const created = await ImmunizationRecordModel.create({
      childRecordId: String(b.childRecordId || generateRecordCode("IMM")).trim().toUpperCase(),
      memberId: member._id,
      householdId: member.householdId,
      assignedWorkerId: req.currentUser!.role === "asha" ? req.currentUser!._id : b.assignedWorkerId || hh?.assignedWorkerId || req.currentUser!._id,
      dateOfBirth: member.dateOfBirth,
      vaccineName: String(b.vaccineName).trim(),
      doseNumber: String(b.doseNumber || "Dose 1").trim(),
      vaccinationDate,
      nextDueDate,
      status,
      remarks: b.remarks ? String(b.remarks).trim() : undefined,
    });

    await logActivity(req.currentUser!, "IMMUNIZATION_RECORDED", "ImmunizationRecord", created.childRecordId, `Recorded ${created.vaccineName} (${status}) for ${member.fullName}.`);
    res.status(201).json({ immunization: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save immunization record" });
  }
});

router.patch("/:id", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const patch = { ...req.body };
    delete patch.childRecordId;
    if (patch.vaccinationDate) patch.vaccinationDate = parseIndianDate(patch.vaccinationDate) ?? patch.vaccinationDate;
    if (patch.nextDueDate) patch.nextDueDate = parseIndianDate(patch.nextDueDate) ?? patch.nextDueDate;
    const updated = await ImmunizationRecordModel.findByIdAndUpdate(
      req.params.id,
      { $set: patch },
      { returnDocument: "after", runValidators: true },
    );
    if (!updated) {
      res.status(404).json({ error: "Immunization record not found" });
      return;
    }
    await logActivity(req.currentUser!, "IMMUNIZATION_UPDATED", "ImmunizationRecord", updated.childRecordId, `Updated immunization ${updated.childRecordId} (${updated.status}).`);
    res.json({ immunization: updated });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update immunization record" });
  }
});

router.post("/schedules", requireRole("supervisor", "admin"), async (req, res) => {
  try {
    const b = req.body ?? {};
    if (!b.vaccineName || !b.doseLabel || !b.ageLabel) {
      res.status(400).json({ error: "Vaccine name, dose label, and age label are required." });
      return;
    }
    const created = await VaccineScheduleModel.create({
      vaccineName: String(b.vaccineName).trim(),
      doseLabel: String(b.doseLabel).trim(),
      recommendedAgeDays: Math.max(0, Number(b.recommendedAgeDays ?? 0)),
      ageLabel: String(b.ageLabel).trim(),
      description: b.description ? String(b.description).trim() : undefined,
      isActive: true,
    });
    res.status(201).json({ schedule: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to create schedule item" });
  }
});

/**
 * Generates upcoming/overdue vaccine due dates from a child's DOB using the active NIS schedule.
 * SAFETY RULE: NEVER marks any vaccine as completed automatically. Manual worker confirmation required.
 */
router.post("/generate-schedule", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const member = await FamilyMemberModel.findById(req.body?.memberId);
    if (!member) {
      res.status(404).json({ error: "Child family member not found." });
      return;
    }
    const hh = await HouseholdModel.findById(member.householdId).select("assignedWorkerId");
    const [schedules, existing] = await Promise.all([
      VaccineScheduleModel.find({ isActive: true }).sort({ recommendedAgeDays: 1 }),
      ImmunizationRecordModel.find({ memberId: member._id }).select("vaccineName doseNumber"),
    ]);

    const existingKeys = new Set(existing.map((e) => `${e.vaccineName.toLowerCase()}::${e.doseNumber.toLowerCase()}`));
    const today = getStartOfToday();
    const toInsert = [];

    for (const s of schedules) {
      const key = `${s.vaccineName.toLowerCase()}::${s.doseLabel.toLowerCase()}`;
      if (existingKeys.has(key)) continue;
      // Only auto-generate doses up to 5 years by default unless includeOlder=true
      if (!req.body?.includeOlder && s.recommendedAgeDays > 1850) continue;

      const dueDate = new Date(member.dateOfBirth);
      dueDate.setDate(dueDate.getDate() + s.recommendedAgeDays);
      toInsert.push({
        childRecordId: generateRecordCode("IMM"),
        memberId: member._id,
        householdId: member.householdId,
        assignedWorkerId: req.currentUser!.role === "asha" ? req.currentUser!._id : req.body?.assignedWorkerId || hh?.assignedWorkerId || req.currentUser!._id,
        dateOfBirth: member.dateOfBirth,
        vaccineName: s.vaccineName,
        doseNumber: s.doseLabel,
        nextDueDate: dueDate,
        status: dueDate < today ? "overdue" : "upcoming",
        remarks: `Calculated from DOB (${s.ageLabel}) — awaiting manual worker confirmation`,
      });
    }

    if (toInsert.length > 0) {
      await ImmunizationRecordModel.insertMany(toInsert);
      await logActivity(
        req.currentUser!,
        "VACCINE_SCHEDULE_GENERATED",
        "FamilyMember",
        member.memberId,
        `Generated ${toInsert.length} upcoming/overdue vaccine due dates for ${member.fullName} (none auto-completed).`,
      );
    }

    res.status(201).json({ generatedCount: toInsert.length });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to generate vaccination schedule" });
  }
});

router.patch("/schedules/:id", requireRole("supervisor", "admin"), async (req, res) => {
  try {
    const updated = await VaccineScheduleModel.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { returnDocument: "after", runValidators: true },
    );
    if (!updated) {
      res.status(404).json({ error: "Schedule entry not found" });
      return;
    }
    await logActivity(req.currentUser!, "VACCINE_SCHEDULE_UPDATED", "VaccineSchedule", String(updated._id), `Updated schedule item ${updated.vaccineName}.`);
    res.json({ schedule: updated });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update schedule item" });
  }
});

router.delete("/child/:memberId", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const member = await FamilyMemberModel.findById(String(req.params.memberId));
    if (!member) {
      res.status(404).json({ error: "Child record not found." });
      return;
    }
    const hasAccess = await canAccessWorkerOrHousehold(req.currentUser!, undefined, member.householdId);
    if (!hasAccess) {
      res.status(403).json({ error: "You are not assigned to delete this child record." });
      return;
    }

    const shouldDeleteMember = req.query.deleteMember !== "false";
    if (shouldDeleteMember) {
      await deleteMemberAndRelatedRecords(member._id);
    } else {
      await ImmunizationRecordModel.deleteMany({ memberId: member._id });
    }

    await logActivity(req.currentUser!, "CHILD_DELETED", "FamilyMember", member.memberId, `Deleted child ${member.fullName} (${member.memberId}) and vaccination records.`);
    res.json({ message: `Deleted child ${member.fullName} (${member.memberId}) and removed patient record.`, memberDeleted: shouldDeleteMember });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete child record" });
  }
});

router.delete("/:id", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const existing = await ImmunizationRecordModel.findById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Immunization record not found" });
      return;
    }
    const hasAccess = await canAccessWorkerOrHousehold(req.currentUser!, existing.assignedWorkerId, existing.householdId);
    if (!hasAccess) {
      res.status(403).json({ error: "You are not assigned to delete this vaccination record." });
      return;
    }
    await ImmunizationRecordModel.findByIdAndDelete(existing._id);
    await logActivity(req.currentUser!, "IMMUNIZATION_DELETED", "ImmunizationRecord", existing.childRecordId, `Deleted vaccination ${existing.vaccineName} (${existing.childRecordId}).`);
    res.json({ message: `Deleted ${existing.vaccineName}.` });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete vaccination record" });
  }
});

export default router;
