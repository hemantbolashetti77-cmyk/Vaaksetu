import { Router, type IRouter } from "express";
import { generateRecordCode, logActivity } from "../lib/automation";
import { getAllowedWorkerIds, requireAuth, requireRole } from "../middleware/auth";
import { FamilyMemberModel } from "../models/FamilyMember";
import { FollowUpModel } from "../models/FollowUp";
import { HospitalReferralModel } from "../models/HospitalReferral";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  try {
    const allowed = await getAllowedWorkerIds(req.currentUser!);
    const query: Record<string, unknown> = {};
    if (allowed) query.assignedWorkerId = { $in: allowed };
    if (req.query.status && req.query.status !== "all") query.status = String(req.query.status);

    const referrals = await HospitalReferralModel.find(query)
      .sort({ referralDate: -1 })
      .populate("memberId", "memberId fullName gender contactNumber")
      .populate("householdId", "householdId headOfFamily village")
      .populate("assignedWorkerId", "fullName userCode");

    res.json({ referrals });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load referrals" });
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
    if (!b.referralReason || !b.referredFacility) {
      res.status(400).json({ error: "Referral reason and referred hospital/PHC are required." });
      return;
    }

    const assignedWorkerId = req.currentUser!.role === "asha" ? req.currentUser!._id : b.assignedWorkerId || req.currentUser!._id;
    const created = await HospitalReferralModel.create({
      referralId: String(b.referralId || generateRecordCode("REF")).trim().toUpperCase(),
      memberId: member._id,
      householdId: member.householdId,
      assignedWorkerId,
      referralReason: String(b.referralReason).trim(),
      referredFacility: String(b.referredFacility).trim(),
      referralDate: b.referralDate ? new Date(b.referralDate) : new Date(),
      status: b.status || "pending",
      followUpResult: b.followUpResult ? String(b.followUpResult).trim() : undefined,
      remarks: b.remarks ? String(b.remarks).trim() : undefined,
    });

    if (b.followUpDueDate) {
      await FollowUpModel.create({
        followUpId: generateRecordCode("FUP"),
        householdId: member.householdId,
        memberId: member._id,
        assignedWorkerId,
        category: "Hospital referral",
        dueDate: new Date(b.followUpDueDate),
        status: "pending",
        notes: `Referral follow-up for ${created.referralId}: ${created.referredFacility}`,
      });
    }

    await logActivity(req.currentUser!, "REFERRAL_CREATED", "HospitalReferral", created.referralId, `Referred ${member.fullName} to ${created.referredFacility}.`);
    res.status(201).json({ referral: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to create referral" });
  }
});

router.patch("/:id", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const patch = { ...req.body };
    delete patch.referralId;
    const updated = await HospitalReferralModel.findByIdAndUpdate(
      req.params.id,
      { $set: patch },
      { returnDocument: "after", runValidators: true },
    );
    if (!updated) {
      res.status(404).json({ error: "Referral record not found" });
      return;
    }
    await logActivity(req.currentUser!, "REFERRAL_UPDATED", "HospitalReferral", updated.referralId, `Updated referral ${updated.referralId} (${updated.status}).`);
    res.json({ referral: updated });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update referral" });
  }
});

export default router;
