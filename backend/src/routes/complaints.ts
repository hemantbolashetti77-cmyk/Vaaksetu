import { Router, type IRouter } from "express";
import { generateRecordCode, logActivity } from "../lib/automation";
import { getAllowedWorkerIds, requireAuth, requireRole } from "../middleware/auth";
import { FamilyMemberModel } from "../models/FamilyMember";
import { HealthComplaintModel } from "../models/HealthComplaint";
import { HealthRuleModel } from "../models/HealthRule";
import { HospitalReferralModel } from "../models/HospitalReferral";

const router: IRouter = Router();
router.use(requireAuth);

const URGENT_WARNING_SIGNS = [
  "Vaginal bleeding",
  "Severe headache / blurred vision",
  "Convulsions / fits",
  "Severe abdominal pain",
  "High fever (>102°F)",
  "Difficulty breathing / fast breathing",
  "Child unable to drink or breastfeed",
  "Persistent vomiting",
  "Lethargy / unconsciousness",
  "Reduced fetal movement",
];

router.get("/warning-signs", async (_req, res) => {
  const rules = await HealthRuleModel.find({ category: "urgent_warning_sign", isActive: true });
  res.json({ warningSigns: URGENT_WARNING_SIGNS, guidanceRules: rules });
});

router.get("/", async (req, res) => {
  try {
    const allowed = await getAllowedWorkerIds(req.currentUser!);
    const query: Record<string, unknown> = {};
    if (allowed) query.assignedWorkerId = { $in: allowed };
    if (req.query.status && req.query.status !== "all") query.followUpStatus = String(req.query.status);
    if (req.query.category && req.query.category !== "all") query.category = String(req.query.category);

    const complaints = await HealthComplaintModel.find(query)
      .sort({ reportedDate: -1 })
      .populate("memberId", "memberId fullName gender dateOfBirth")
      .populate("householdId", "householdId headOfFamily village")
      .populate("assignedWorkerId", "fullName userCode");

    res.json({ complaints });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load health complaints" });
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
    if (!b.category || !String(b.reportedSymptoms ?? "").trim()) {
      res.status(400).json({ error: "Complaint category and reported symptoms are required." });
      return;
    }

    const warningSignsChecked: string[] = Array.isArray(b.warningSignsChecked)
      ? b.warningSignsChecked.map((x: unknown) => String(x).trim()).filter(Boolean)
      : [];
    const urgentGuidanceTriggered = warningSignsChecked.length > 0 || b.category === "Pregnancy Warning Sign";
    const assignedWorkerId = req.currentUser!.role === "asha" ? req.currentUser!._id : b.assignedWorkerId || req.currentUser!._id;

    let linkedReferralId = undefined;
    if (String(b.referralHospital ?? "").trim()) {
      const refDoc = await HospitalReferralModel.create({
        referralId: generateRecordCode("REF"),
        memberId: member._id,
        householdId: member.householdId,
        assignedWorkerId,
        referralReason: `${b.category}: ${String(b.reportedSymptoms).trim()}`.slice(0, 200),
        referredFacility: String(b.referralHospital).trim(),
        referralDate: b.referralDate ? new Date(b.referralDate) : new Date(),
        status: "pending",
        remarks: urgentGuidanceTriggered ? "Predefined urgent warning sign checklist triggered." : undefined,
      });
      linkedReferralId = refDoc._id;
    }

    const created = await HealthComplaintModel.create({
      complaintId: String(b.complaintId || generateRecordCode("CMP")).trim().toUpperCase(),
      memberId: member._id,
      householdId: member.householdId,
      assignedWorkerId,
      category: b.category,
      reportedSymptoms: String(b.reportedSymptoms).trim(),
      reportedDate: b.reportedDate ? new Date(b.reportedDate) : new Date(),
      warningSignsChecked,
      urgentGuidanceTriggered,
      actionTaken: String(b.actionTaken ?? "").trim(),
      referralHospital: b.referralHospital ? String(b.referralHospital).trim() : undefined,
      referralDate: b.referralDate ? new Date(b.referralDate) : undefined,
      referralId: linkedReferralId,
      followUpStatus: linkedReferralId ? "referred" : b.followUpStatus || "open",
      notes: b.notes ? String(b.notes).trim() : undefined,
    });

    await logActivity(
      req.currentUser!,
      "COMPLAINT_RECORDED",
      "HealthComplaint",
      created.complaintId,
      `Logged ${created.category} complaint for ${member.fullName}${urgentGuidanceTriggered ? " (urgent referral guidance shown)" : ""}.`,
    );
    res.status(201).json({ complaint: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save health complaint" });
  }
});

router.patch("/:id", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const patch = { ...req.body };
    delete patch.complaintId;
    const updated = await HealthComplaintModel.findByIdAndUpdate(
      req.params.id,
      { $set: patch },
      { returnDocument: "after", runValidators: true },
    );
    if (!updated) {
      res.status(404).json({ error: "Health complaint not found" });
      return;
    }
    await logActivity(req.currentUser!, "COMPLAINT_UPDATED", "HealthComplaint", updated.complaintId, `Updated complaint ${updated.complaintId} (${updated.followUpStatus}).`);
    res.json({ complaint: updated });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update complaint" });
  }
});

export default router;
