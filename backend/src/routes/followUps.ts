import { Router, type IRouter } from "express";
import { generateRecordCode, getStartOfToday, logActivity, syncOverdueStatuses } from "../lib/automation";
import { getAllowedWorkerIds, requireAuth, requireRole } from "../middleware/auth";
import { FollowUpModel } from "../models/FollowUp";
import { HouseholdModel } from "../models/Household";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  try {
    await syncOverdueStatuses();
    const allowed = await getAllowedWorkerIds(req.currentUser!);
    const query: Record<string, unknown> = {};

    if (allowed) query.assignedWorkerId = { $in: allowed };
    else if (req.query.workerId) query.assignedWorkerId = String(req.query.workerId);

    if (req.query.status && req.query.status !== "all") query.status = String(req.query.status);
    if (req.query.category && req.query.category !== "all") query.category = String(req.query.category);

    const followUps = await FollowUpModel.find(query)
      .sort({ dueDate: 1 })
      .populate("householdId", "householdId headOfFamily village wardNumber")
      .populate("memberId", "memberId fullName")
      .populate("assignedWorkerId", "fullName userCode");

    res.json({ followUps });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load follow-ups" });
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
    if (!b.dueDate || !b.category) {
      res.status(400).json({ error: "Due date and category are required." });
      return;
    }

    const dueDate = new Date(b.dueDate);
    let status: "pending" | "completed" | "overdue" | "cancelled" = b.status || "pending";
    if (status === "pending" && dueDate < getStartOfToday()) status = "overdue";

    const created = await FollowUpModel.create({
      followUpId: String(b.followUpId || generateRecordCode("FUP")).trim().toUpperCase(),
      householdId: household._id,
      memberId: b.memberId || undefined,
      assignedWorkerId: req.currentUser!.role === "asha" ? req.currentUser!._id : b.assignedWorkerId || household.assignedWorkerId,
      category: b.category,
      dueDate,
      status,
      notes: b.notes ? String(b.notes).trim() : undefined,
    });

    await logActivity(req.currentUser!, "FOLLOWUP_SCHEDULED", "FollowUp", created.followUpId, `Scheduled ${created.category} follow-up for ${household.householdId}.`);
    res.status(201).json({ followUp: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to schedule follow-up" });
  }
});

router.patch("/:id", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const existing = await FollowUpModel.findById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Follow-up record not found" });
      return;
    }
    const patch = { ...req.body };
    delete patch.followUpId;
    if (patch.status === "completed") patch.completedDate = new Date();
    else if (patch.status === "pending" && (patch.dueDate ? new Date(patch.dueDate) : existing.dueDate) < getStartOfToday()) {
      patch.status = "overdue";
    }

    const updated = await FollowUpModel.findByIdAndUpdate(
      req.params.id,
      { $set: patch },
      { returnDocument: "after", runValidators: true },
    )
      .populate("householdId", "householdId headOfFamily village")
      .populate("memberId", "memberId fullName")
      .populate("assignedWorkerId", "fullName userCode");

    await logActivity(req.currentUser!, "FOLLOWUP_UPDATED", "FollowUp", existing.followUpId, `Updated follow-up ${existing.followUpId} to ${updated?.status}.`);
    res.json({ followUp: updated });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update follow-up" });
  }
});

export default router;
