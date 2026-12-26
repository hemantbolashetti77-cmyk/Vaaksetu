import { Router, type IRouter } from "express";
import { generateRecordCode, logActivity } from "../lib/automation";
import { requireAuth, requireRole } from "../middleware/auth";
import { ActivityLogModel } from "../models/ActivityLog";
import { ConsentRecordModel } from "../models/ConsentRecord";
import { FamilyMemberModel } from "../models/FamilyMember";
import { FollowUpModel } from "../models/FollowUp";
import { GeneralHealthRecordModel } from "../models/GeneralHealthRecord";
import { GrowthRecordModel } from "../models/GrowthRecord";
import { HealthComplaintModel } from "../models/HealthComplaint";
import { HealthRuleModel } from "../models/HealthRule";
import { HomeVisitModel } from "../models/HomeVisit";
import { HospitalReferralModel } from "../models/HospitalReferral";
import { HouseholdModel } from "../models/Household";
import { ImmunizationRecordModel } from "../models/ImmunizationRecord";
import { MedicineCatalogModel } from "../models/MedicineCatalog";
import { MedicineDistributionModel } from "../models/MedicineDistribution";
import { PostnatalRecordModel } from "../models/PostnatalRecord";
import { PregnancyRecordModel } from "../models/PregnancyRecord";
import { UserModel } from "../models/User";
import { VaccineScheduleModel } from "../models/VaccineSchedule";
import { VillageModel } from "../models/Village";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/consents", async (req, res) => {
  try {
    const query: Record<string, unknown> = {};
    if (req.query.memberId) query.memberId = String(req.query.memberId);
    const consents = await ConsentRecordModel.find(query)
      .sort({ consentDate: -1 })
      .populate("memberId", "memberId fullName")
      .populate("recordedBy", "fullName userCode");
    res.json({ consents });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load consent records" });
  }
});

router.post("/consents", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const b = req.body ?? {};
    const member = await FamilyMemberModel.findById(b.memberId);
    if (!member) {
      res.status(404).json({ error: "Family member not found." });
      return;
    }
    const created = await ConsentRecordModel.create({
      consentId: generateRecordCode("CNS"),
      memberId: member._id,
      householdId: member.householdId,
      consentType: b.consentType || "Data Collection",
      status: b.status === "revoked" ? "revoked" : "granted",
      consentDate: b.consentDate ? new Date(b.consentDate) : new Date(),
      recordedBy: req.currentUser!._id,
      notes: b.notes ? String(b.notes).trim() : undefined,
    });
    if (created.consentType === "Data Collection") {
      member.consentGiven = created.status === "granted";
      member.consentDate = created.consentDate;
      await member.save();
    }
    await logActivity(req.currentUser!, "CONSENT_RECORDED", "ConsentRecord", created.consentId, `${created.status} ${created.consentType} consent for ${member.fullName}.`);
    res.status(201).json({ consent: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to record consent" });
  }
});

router.get("/audit-logs", requireRole("admin", "supervisor"), async (req, res) => {
  try {
    const query: Record<string, unknown> = {};
    if (req.query.entityType && req.query.entityType !== "all") query.entityType = String(req.query.entityType);
    if (req.query.action) query.action = new RegExp(String(req.query.action).trim(), "i");
    const limit = Math.min(250, Math.max(20, Number(req.query.limit || 100)));
    const logs = await ActivityLogModel.find(query).sort({ createdAt: -1 }).limit(limit);
    res.json({ logs });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load audit logs" });
  }
});

/** Admin-only structured JSON data backup (excludes password hashes). */
router.get("/backup", requireRole("supervisor", "admin"), async (req, res) => {
  try {
    const [
      users,
      villages,
      households,
      patients,
      pregnancies,
      vaccineSchedules,
      immunizations,
      medicines,
      medicineDistributions,
      postnatalRecords,
      growthRecords,
      complaints,
      healthRecords,
      homeVisits,
      referrals,
      followUps,
      healthRules,
      consents,
      auditLogs,
    ] = await Promise.all([
      UserModel.find().select("-passwordHash"),
      VillageModel.find(),
      HouseholdModel.find(),
      FamilyMemberModel.find(),
      PregnancyRecordModel.find(),
      VaccineScheduleModel.find(),
      ImmunizationRecordModel.find(),
      MedicineCatalogModel.find(),
      MedicineDistributionModel.find(),
      PostnatalRecordModel.find(),
      GrowthRecordModel.find(),
      HealthComplaintModel.find(),
      GeneralHealthRecordModel.find(),
      HomeVisitModel.find(),
      HospitalReferralModel.find(),
      FollowUpModel.find(),
      HealthRuleModel.find(),
      ConsentRecordModel.find(),
      ActivityLogModel.find().sort({ createdAt: -1 }).limit(500),
    ]);

    await logActivity(req.currentUser!, "DATA_BACKUP_EXPORTED", "System", "BACKUP", "Exported full JSON database backup (excluding password hashes).");

    res.json({
      exportedAt: new Date().toISOString(),
      system: "Vaaksetu – Community Healthcare Management System",
      collections: {
        users,
        villages,
        households,
        patients,
        pregnancies,
        vaccineSchedules,
        immunizations,
        medicines,
        medicineDistributions,
        postnatalRecords,
        growthRecords,
        complaints,
        healthRecords,
        homeVisits,
        referrals,
        followUps,
        healthRules,
        consents,
        auditLogs,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to generate backup" });
  }
});

export default router;
