import { Router, type IRouter } from "express";
import { buildPregnancyMilestones, calculatePregnancyWeeks, evaluatePregnancyRiskFlags, syncDateNotifications } from "../lib/automation";
import { requireAuth } from "../middleware/auth";
import { ConsentRecordModel } from "../models/ConsentRecord";
import { FamilyMemberModel } from "../models/FamilyMember";
import { FollowUpModel } from "../models/FollowUp";
import { GeneralHealthRecordModel } from "../models/GeneralHealthRecord";
import { HospitalReferralModel } from "../models/HospitalReferral";
import { ImmunizationRecordModel } from "../models/ImmunizationRecord";
import { MedicineDistributionModel } from "../models/MedicineDistribution";
import { NotificationModel } from "../models/Notification";
import { PostnatalRecordModel } from "../models/PostnatalRecord";
import { PregnancyRecordModel } from "../models/PregnancyRecord";

const router: IRouter = Router();
router.use(requireAuth);

/** Dedicated endpoint for Patient / Family Member role (and quick self-view). */
router.get("/me", async (req, res) => {
  try {
    const user = req.currentUser!;
    let targetMemberId = user.linkedMemberId;

    if (req.query.memberId) {
      if (user.role !== "patient") {
        targetMemberId = req.query.memberId as unknown as typeof targetMemberId;
      } else if (user.linkedMemberId) {
        // Allow switching between members of the SAME household when sharing a family phone
        const [baseMember, requestedMember] = await Promise.all([
          FamilyMemberModel.findById(user.linkedMemberId).select("householdId"),
          FamilyMemberModel.findById(String(req.query.memberId)).select("householdId isActive"),
        ]);
        if (
          !baseMember ||
          !requestedMember ||
          !requestedMember.isActive ||
          String(baseMember.householdId) !== String(requestedMember.householdId)
        ) {
          res.status(403).json({ error: "You can only view members within your own registered household." });
          return;
        }
        targetMemberId = requestedMember._id as typeof targetMemberId;
      }
    }

    if (!targetMemberId) {
      res.status(404).json({ error: "No patient health profile is linked to this account yet." });
      return;
    }

    await syncDateNotifications(user);

    const member = await FamilyMemberModel.findById(targetMemberId).populate({
      path: "householdId",
      populate: { path: "assignedWorkerId", select: "fullName userCode phone" },
    });
    if (!member) {
      res.status(404).json({ error: "Linked family member record not found." });
      return;
    }

    const hhId = member.householdId?._id ?? member.householdId;
    const [pregnancies, childMembers, healthRecords, referrals, followUps, medicines, postnatal, notifications, consents] =
      await Promise.all([
        PregnancyRecordModel.find({ memberId: member._id }).sort({ registrationDate: -1 }),
        FamilyMemberModel.find({ householdId: hhId, isActive: true }).select("_id fullName dateOfBirth gender memberId"),
        GeneralHealthRecordModel.find({ memberId: member._id }).sort({ recordedDate: -1 }),
        HospitalReferralModel.find({ memberId: member._id }).sort({ referralDate: -1 }),
        FollowUpModel.find({ $or: [{ memberId: member._id }, { householdId: hhId }] }).sort({ dueDate: 1 }).limit(15),
        MedicineDistributionModel.find({ memberId: member._id }).sort({ distributedDate: -1 }),
        PostnatalRecordModel.find({ motherMemberId: member._id }).sort({ deliveryDate: -1 }),
        NotificationModel.find({ recipientId: user._id }).sort({ isRead: 1, createdAt: -1 }).limit(20),
        ConsentRecordModel.find({ memberId: member._id }).sort({ consentDate: -1 }),
      ]);

    // Include household children's vaccination records so mothers can view child vaccines too
    const householdMemberIds = childMembers.map((c) => c._id);
    const immunizations = await ImmunizationRecordModel.find({ memberId: { $in: householdMemberIds } })
      .sort({ nextDueDate: 1, vaccinationDate: -1 })
      .populate("memberId", "fullName memberId dateOfBirth gender");

    const enrichedPregnancies = await Promise.all(
      pregnancies.map(async (p) => ({
        ...p.toObject(),
        gestationalAge: calculatePregnancyWeeks(p.lmpDate),
        milestones: buildPregnancyMilestones(p.lmpDate),
        riskFlags: await evaluatePregnancyRiskFlags(p, member.dateOfBirth),
      })),
    );

    res.json({
      member,
      household: member.householdId,
      householdMembers: childMembers,
      pregnancies: enrichedPregnancies,
      immunizations,
      healthRecords,
      referrals,
      followUps,
      medicines,
      postnatal,
      notifications,
      consents,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load patient portal" });
  }
});

export default router;
