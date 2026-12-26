import { Router, type IRouter } from "express";
import { generateRecordCode, logActivity } from "../lib/automation";
import { getAllowedWorkerIds, requireAuth, requireRole } from "../middleware/auth";
import { FamilyMemberModel } from "../models/FamilyMember";
import { GeneralHealthRecordModel } from "../models/GeneralHealthRecord";
import { HouseholdModel } from "../models/Household";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  try {
    const allowed = await getAllowedWorkerIds(req.currentUser!);
    const query: Record<string, unknown> = {};
    if (allowed) {
      const hhs = await HouseholdModel.find({ assignedWorkerId: { $in: allowed } }).select("_id");
      query.householdId = { $in: hhs.map((h) => h._id) };
    }
    if (req.query.memberId) query.memberId = String(req.query.memberId);

    const records = await GeneralHealthRecordModel.find(query)
      .sort({ recordedDate: -1 })
      .populate("memberId", "memberId fullName gender dateOfBirth")
      .populate("householdId", "householdId headOfFamily village")
      .populate("recordedBy", "fullName userCode");

    res.json({ records });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load health records" });
  }
});

router.post("/", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const b = req.body ?? {};
    const member = await FamilyMemberModel.findById(b.memberId);
    if (!member) {
      res.status(404).json({ error: "Family member not found." });
      return;
    }
    if (!b.reportedCondition) {
      res.status(400).json({ error: "Reported health condition is required." });
      return;
    }

    const created = await GeneralHealthRecordModel.create({
      recordId: String(b.recordId || generateRecordCode("HLT")).trim().toUpperCase(),
      memberId: member._id,
      householdId: member.householdId,
      reportedCondition: String(b.reportedCondition).trim(),
      recordedDate: b.recordedDate ? new Date(b.recordedDate) : new Date(),
      screeningDetails: b.screeningDetails ? String(b.screeningDetails).trim() : undefined,
      bloodPressure: b.bloodPressure ? String(b.bloodPressure).trim() : undefined,
      temperature: b.temperature ? String(b.temperature).trim() : undefined,
      weightKg: b.weightKg !== undefined && b.weightKg !== "" ? Number(b.weightKg) : undefined,
      bloodSugar: b.bloodSugar ? String(b.bloodSugar).trim() : undefined,
      followUpInfo: b.followUpInfo ? String(b.followUpInfo).trim() : undefined,
      remarks: b.remarks ? String(b.remarks).trim() : undefined,
      recordedBy: req.currentUser!._id,
    });

    await logActivity(req.currentUser!, "HEALTH_RECORD_ADDED", "GeneralHealthRecord", created.recordId, `Recorded health observation for ${member.fullName}.`);
    res.status(201).json({ record: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save health record" });
  }
});

export default router;
