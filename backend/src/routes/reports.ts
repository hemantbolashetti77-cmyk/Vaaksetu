import { Router, type IRouter } from "express";
import { getAllowedWorkerIds, requireAuth, requireRole } from "../middleware/auth";
import { ActivityLogModel } from "../models/ActivityLog";
import { FollowUpModel } from "../models/FollowUp";
import { HomeVisitModel } from "../models/HomeVisit";
import { HospitalReferralModel } from "../models/HospitalReferral";
import { HouseholdModel } from "../models/Household";
import { ImmunizationRecordModel } from "../models/ImmunizationRecord";
import { PregnancyRecordModel } from "../models/PregnancyRecord";
import { UserModel } from "../models/User";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/summary", requireRole("admin", "supervisor", "asha"), async (req, res) => {
  try {
    const allowed = await getAllowedWorkerIds(req.currentUser!);
    const workerQuery: Record<string, unknown> = { role: "asha" };
    if (allowed) workerQuery._id = { $in: allowed };
    const workers = await UserModel.find(workerQuery).select("userCode fullName assignedVillages isActive");

    const hhQuery = allowed ? { assignedWorkerId: { $in: allowed } } : {};
    const visitQuery = allowed ? { ashaWorkerId: { $in: allowed } } : {};
    const scopedQuery = allowed ? { assignedWorkerId: { $in: allowed } } : {};

    const [households, visits, pregnancies, immunizations, referrals, followUps] = await Promise.all([
      HouseholdModel.find(hhQuery).populate("assignedWorkerId", "fullName userCode"),
      HomeVisitModel.find(visitQuery).populate("householdId", "householdId headOfFamily village").populate("ashaWorkerId", "fullName userCode"),
      PregnancyRecordModel.find(scopedQuery).populate("memberId", "fullName memberId").populate("householdId", "householdId village"),
      ImmunizationRecordModel.find(scopedQuery).populate("memberId", "fullName memberId").populate("householdId", "householdId village"),
      HospitalReferralModel.find(scopedQuery).populate("memberId", "fullName memberId").populate("householdId", "householdId village"),
      FollowUpModel.find(scopedQuery).populate("householdId", "householdId headOfFamily village").populate("assignedWorkerId", "fullName userCode"),
    ]);

    const workerActivity = workers.map((w) => {
      const wId = String(w._id);
      const wVisits = visits.filter((v) => String((v.ashaWorkerId as unknown as { _id?: unknown })?._id ?? v.ashaWorkerId) === wId);
      const wHouseholds = households.filter((h) => String((h.assignedWorkerId as unknown as { _id?: unknown })?._id ?? h.assignedWorkerId) === wId);
      const wFollowUps = followUps.filter((f) => String((f.assignedWorkerId as unknown as { _id?: unknown })?._id ?? f.assignedWorkerId) === wId);
      return {
        userCode: w.userCode,
        fullName: w.fullName,
        villages: w.assignedVillages.join(", "),
        isActive: w.isActive,
        householdsCount: wHouseholds.length,
        totalVisits: wVisits.length,
        completedVisits: wVisits.filter((v) => v.status === "completed").length,
        pendingVisits: wVisits.filter((v) => v.status !== "completed").length,
        pendingFollowUps: wFollowUps.filter((f) => f.status === "pending" || f.status === "overdue").length,
        completedFollowUps: wFollowUps.filter((f) => f.status === "completed").length,
      };
    });

    res.json({ workerActivity, households, visits, pregnancies, immunizations, referrals, followUps });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to generate report summary" });
  }
});

router.get("/activity-logs", requireRole("admin", "supervisor"), async (_req, res) => {
  try {
    const logs = await ActivityLogModel.find().sort({ createdAt: -1 }).limit(100);
    res.json({ logs });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load activity logs" });
  }
});

export default router;
