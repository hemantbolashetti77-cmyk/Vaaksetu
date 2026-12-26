import { Router, type IRouter } from "express";
import { generateRecordCode, logActivity } from "../lib/automation";
import { getAllowedWorkerIds, requireAuth, requireRole } from "../middleware/auth";
import { FamilyMemberModel } from "../models/FamilyMember";
import { HouseholdModel } from "../models/Household";
import { MedicineCatalogModel } from "../models/MedicineCatalog";
import { MedicineDistributionModel } from "../models/MedicineDistribution";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/catalog", async (_req, res) => {
  try {
    const catalog = await MedicineCatalogModel.find({ isActive: true }).sort({ category: 1, name: 1 });
    res.json({ catalog });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load medicine catalog" });
  }
});

router.post("/catalog", requireRole("supervisor", "admin"), async (req, res) => {
  try {
    const b = req.body ?? {};
    if (!b.name || !b.category) {
      res.status(400).json({ error: "Medicine name and category are required." });
      return;
    }
    const created = await MedicineCatalogModel.create({
      medicineCode: String(b.medicineCode || generateRecordCode("MED")).trim().toUpperCase(),
      name: String(b.name).trim(),
      nameKn: b.nameKn ? String(b.nameKn).trim() : undefined,
      category: b.category,
      unit: String(b.unit || "tablets").trim(),
      approvedGuidance: String(b.approvedGuidance || "Distribute only per authorised PHC/doctor schedule.").trim(),
      requiresPrescriptionRef: Boolean(b.requiresPrescriptionRef),
      isActive: true,
    });
    await logActivity(req.currentUser!, "MEDICINE_CATALOG_ADDED", "MedicineCatalog", created.medicineCode, `Added ${created.name} to approved catalog.`);
    res.status(201).json({ medicine: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to add medicine" });
  }
});

router.get("/distributions", async (req, res) => {
  try {
    const user = req.currentUser!;
    const query: Record<string, unknown> = {};
    if (user.role === "patient") {
      if (!user.linkedMemberId) {
        res.json({ distributions: [] });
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
    if (req.query.memberId) query.memberId = String(req.query.memberId);

    const distributions = await MedicineDistributionModel.find(query)
      .sort({ distributedDate: -1 })
      .populate("memberId", "memberId fullName")
      .populate("householdId", "householdId headOfFamily village")
      .populate("distributedBy", "fullName userCode");

    res.json({ distributions });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load distribution records" });
  }
});

/** Manual distribution recording ONLY — never auto-prescribes or computes dosages. */
router.post("/distributions", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const b = req.body ?? {};
    const [member, medicine] = await Promise.all([
      FamilyMemberModel.findById(b.memberId),
      MedicineCatalogModel.findById(b.medicineId),
    ]);
    if (!member) {
      res.status(404).json({ error: "Patient / family member not found." });
      return;
    }
    if (!medicine) {
      res.status(404).json({ error: "Selected medicine/supplement not found in approved catalog." });
      return;
    }
    const quantityGiven = Number(b.quantityGiven);
    if (Number.isNaN(quantityGiven) || quantityGiven <= 0) {
      res.status(400).json({ error: "Quantity given must be a positive number." });
      return;
    }
    if (medicine.requiresPrescriptionRef && !String(b.prescribedByRef ?? "").trim()) {
      res.status(400).json({ error: "This item requires an authorised PHC/doctor prescription reference." });
      return;
    }

    const created = await MedicineDistributionModel.create({
      distributionId: String(b.distributionId || generateRecordCode("DIS")).trim().toUpperCase(),
      memberId: member._id,
      householdId: member.householdId,
      pregnancyId: b.pregnancyId || undefined,
      medicineId: medicine._id,
      medicineName: medicine.name,
      quantityGiven,
      unit: medicine.unit,
      distributedDate: b.distributedDate ? new Date(b.distributedDate) : new Date(),
      nextFollowUpDate: b.nextFollowUpDate ? new Date(b.nextFollowUpDate) : undefined,
      prescribedByRef: b.prescribedByRef ? String(b.prescribedByRef).trim() : undefined,
      notes: b.notes ? String(b.notes).trim() : undefined,
      distributedBy: req.currentUser!._id,
    });

    await logActivity(
      req.currentUser!,
      "MEDICINE_DISTRIBUTED",
      "MedicineDistribution",
      created.distributionId,
      `Recorded manual handout of ${quantityGiven} ${medicine.unit} ${medicine.name} to ${member.fullName}.`,
    );
    res.status(201).json({ distribution: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to record medicine distribution" });
  }
});

export default router;
