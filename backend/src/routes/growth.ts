import { Router, type IRouter } from "express";
import { generateRecordCode, logActivity } from "../lib/automation";
import { getAllowedWorkerIds, requireAuth, requireRole } from "../middleware/auth";
import { FamilyMemberModel } from "../models/FamilyMember";
import { GrowthRecordModel } from "../models/GrowthRecord";
import { HouseholdModel } from "../models/Household";

const router: IRouter = Router();
router.use(requireAuth);

/** Non-diagnostic rule-based measurement note from predefined approved thresholds. */
function buildRuleAdvisory(subjectType: "child" | "pregnant_woman", hb?: number, muac?: number): string | undefined {
  const notes: string[] = [];
  if (subjectType === "pregnant_woman" && typeof hb === "number" && !Number.isNaN(hb)) {
    if (hb < 7) notes.push("Hb < 7 g/dL: Flagged per MoHFW rule for urgent PHC/FRU doctor evaluation (not a diagnosis).");
    else if (hb < 11) notes.push("Hb < 11 g/dL: Flagged for routine doctor review & nutrition counselling.");
  }
  if (subjectType === "child" && typeof muac === "number" && !Number.isNaN(muac)) {
    if (muac < 11.5) notes.push("MUAC < 11.5 cm: Refer to PHC/NRC for clinical nutrition assessment (not a diagnosis).");
    else if (muac < 12.5) notes.push("MUAC 11.5–12.4 cm: Monitor closely & arrange nutrition counselling at Anganwadi/PHC.");
  }
  return notes.length > 0 ? notes.join(" ") : undefined;
}

router.get("/", async (req, res) => {
  try {
    const user = req.currentUser!;
    const query: Record<string, unknown> = {};
    if (user.role === "patient") {
      if (!user.linkedMemberId) {
        res.json({ records: [] });
        return;
      }
      query.memberId = user.linkedMemberId;
    } else {
      const allowed = await getAllowedWorkerIds(user);
      if (allowed) {
        const hhs = await HouseholdModel.find({ assignedWorkerId: { $in: allowed } }).select("_id");
        query.householdId = { $in: hhs.map((h) => h._id) };
      }
    }
    if (req.query.subjectType && req.query.subjectType !== "all") query.subjectType = String(req.query.subjectType);
    if (req.query.memberId) query.memberId = String(req.query.memberId);

    const records = await GrowthRecordModel.find(query)
      .sort({ recordedDate: 1 })
      .populate("memberId", "memberId fullName dateOfBirth gender")
      .populate("householdId", "householdId headOfFamily village")
      .populate("recordedBy", "fullName userCode");

    res.json({ records });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load growth records" });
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
    const subjectType = b.subjectType === "pregnant_woman" ? "pregnant_woman" : "child";
    const weightKg = b.weightKg !== undefined && b.weightKg !== "" ? Number(b.weightKg) : undefined;
    const heightCm = b.heightCm !== undefined && b.heightCm !== "" ? Number(b.heightCm) : undefined;
    const hemoglobinGdL = b.hemoglobinGdL !== undefined && b.hemoglobinGdL !== "" ? Number(b.hemoglobinGdL) : undefined;
    const muacCm = b.muacCm !== undefined && b.muacCm !== "" ? Number(b.muacCm) : undefined;

    const created = await GrowthRecordModel.create({
      growthId: String(b.growthId || generateRecordCode("GRW")).trim().toUpperCase(),
      memberId: member._id,
      householdId: member.householdId,
      subjectType,
      recordedDate: b.recordedDate ? new Date(b.recordedDate) : new Date(),
      weightKg,
      heightCm,
      hemoglobinGdL,
      muacCm,
      feedingInfo: b.feedingInfo ? String(b.feedingInfo).trim() : undefined,
      nutritionCounselling: b.nutritionCounselling ? String(b.nutritionCounselling).trim() : undefined,
      supplementationNotes: b.supplementationNotes ? String(b.supplementationNotes).trim() : undefined,
      ruleAdvisory: buildRuleAdvisory(subjectType, hemoglobinGdL, muacCm),
      recordedBy: req.currentUser!._id,
    });

    await logActivity(req.currentUser!, "GROWTH_RECORDED", "GrowthRecord", created.growthId, `Logged nutrition/growth entry for ${member.fullName}.`);
    res.status(201).json({ record: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save growth record" });
  }
});

export default router;
