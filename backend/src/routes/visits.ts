import { Router, type IRouter } from "express";
import { generateRecordCode, logActivity } from "../lib/automation";
import { getAllowedWorkerIds, requireAuth, requireRole } from "../middleware/auth";
import { HomeVisitModel } from "../models/HomeVisit";
import { HouseholdModel } from "../models/Household";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  try {
    const allowed = await getAllowedWorkerIds(req.currentUser!);
    const query: Record<string, unknown> = {};

    if (allowed) query.ashaWorkerId = { $in: allowed };
    else if (req.query.workerId) query.ashaWorkerId = String(req.query.workerId);

    if (req.query.status && req.query.status !== "all") query.status = String(req.query.status);
    if (req.query.householdId) query.householdId = String(req.query.householdId);

    if (req.query.fromDate || req.query.toDate) {
      const dateFilter: Record<string, Date> = {};
      if (req.query.fromDate) dateFilter.$gte = new Date(String(req.query.fromDate));
      if (req.query.toDate) {
        const end = new Date(String(req.query.toDate));
        end.setHours(23, 59, 59, 999);
        dateFilter.$lte = end;
      }
      query.visitDate = dateFilter;
    }

    if (req.query.village) {
      const hhInVillage = await HouseholdModel.find({
        village: new RegExp(String(req.query.village).trim(), "i"),
      }).select("_id");
      query.householdId = { $in: hhInVillage.map((h) => h._id) };
    }

    const visits = await HomeVisitModel.find(query)
      .sort({ visitDate: -1, createdAt: -1 })
      .populate("householdId", "householdId headOfFamily village wardNumber contactNumber")
      .populate("ashaWorkerId", "fullName userCode");

    res.json({ visits });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load home visits" });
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
    if (!b.visitPurpose) {
      res.status(400).json({ error: "Visit purpose is required." });
      return;
    }

    const contacted = Array.isArray(b.familyMembersContacted)
      ? b.familyMembersContacted.map((x: unknown) => String(x).trim()).filter(Boolean)
      : String(b.familyMembersContacted ?? "").split(",").map((x) => x.trim()).filter(Boolean);

    const created = await HomeVisitModel.create({
      visitId: String(b.visitId || generateRecordCode("VST")).trim().toUpperCase(),
      householdId: household._id,
      ashaWorkerId: req.currentUser!.role === "asha" ? req.currentUser!._id : b.ashaWorkerId || household.assignedWorkerId,
      visitDate: b.visitDate ? new Date(b.visitDate) : new Date(),
      actualVisitDate: b.actualVisitDate ? new Date(b.actualVisitDate) : undefined,
      visitPurpose: String(b.visitPurpose).trim(),
      familyMembersContacted: contacted,
      questionsAsked: b.questionsAsked ? String(b.questionsAsked).trim() : undefined,
      answersEntered: b.answersEntered ? String(b.answersEntered).trim() : undefined,
      healthInfoCollected: String(b.healthInfoCollected ?? "").trim(),
      actionTaken: b.actionTaken ? String(b.actionTaken).trim() : undefined,
      pregnancyInquiry: {
        checked: Boolean(b.pregnancyInquiry?.checked),
        notes: b.pregnancyInquiry?.notes ? String(b.pregnancyInquiry.notes).trim() : undefined,
      },
      childImmunizationInquiry: {
        checked: Boolean(b.childImmunizationInquiry?.checked),
        notes: b.childImmunizationInquiry?.notes ? String(b.childImmunizationInquiry.notes).trim() : undefined,
      },
      elderlyCareRequired: {
        checked: Boolean(b.elderlyCareRequired?.checked),
        notes: b.elderlyCareRequired?.notes ? String(b.elderlyCareRequired.notes).trim() : undefined,
      },
      healthAwarenessProvided: b.healthAwarenessProvided ? String(b.healthAwarenessProvided).trim() : undefined,
      referralRequired: Boolean(b.referralRequired),
      nextVisitDate: b.nextVisitDate ? new Date(b.nextVisitDate) : undefined,
      remarks: b.remarks ? String(b.remarks).trim() : undefined,
      status: b.status || "completed",
    });

    await logActivity(req.currentUser!, "HOME_VISIT_LOGGED", "HomeVisit", created.visitId, `Logged visit ${created.visitId} for ${household.householdId} (${created.status}).`);
    res.status(201).json({ visit: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save home visit" });
  }
});

router.patch("/:id", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const patch = { ...req.body };
    delete patch.visitId;
    const updated = await HomeVisitModel.findByIdAndUpdate(
      req.params.id,
      { $set: patch },
      { returnDocument: "after", runValidators: true },
    )
      .populate("householdId", "householdId headOfFamily village wardNumber")
      .populate("ashaWorkerId", "fullName userCode");
    if (!updated) {
      res.status(404).json({ error: "Home visit not found" });
      return;
    }
    await logActivity(req.currentUser!, "HOME_VISIT_UPDATED", "HomeVisit", updated.visitId, `Updated visit ${updated.visitId} (${updated.status}).`);
    res.json({ visit: updated });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update home visit" });
  }
});

export default router;
