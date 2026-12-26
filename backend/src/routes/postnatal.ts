import { Router, type IRouter } from "express";
import { generateRecordCode, logActivity } from "../lib/automation";
import { getAllowedWorkerIds, requireAuth, requireRole } from "../middleware/auth";
import { FamilyMemberModel } from "../models/FamilyMember";
import { PostnatalRecordModel } from "../models/PostnatalRecord";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  try {
    const user = req.currentUser!;
    const query: Record<string, unknown> = {};
    if (user.role === "patient") {
      if (!user.linkedMemberId) {
        res.json({ records: [] });
        return;
      }
      query.motherMemberId = user.linkedMemberId;
    } else {
      const allowed = await getAllowedWorkerIds(user);
      if (allowed) query.assignedWorkerId = { $in: allowed };
    }
    if (req.query.status && req.query.status !== "all") query.status = String(req.query.status);

    const records = await PostnatalRecordModel.find(query)
      .sort({ deliveryDate: -1 })
      .populate("motherMemberId", "memberId fullName dateOfBirth contactNumber")
      .populate("newbornMemberId", "memberId fullName dateOfBirth gender")
      .populate("householdId", "householdId headOfFamily village")
      .populate("assignedWorkerId", "fullName userCode");

    res.json({ records });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load postnatal records" });
  }
});

router.post("/", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const b = req.body ?? {};
    const mother = await FamilyMemberModel.findById(b.motherMemberId);
    if (!mother) {
      res.status(404).json({ error: "Mother family member record not found." });
      return;
    }
    if (!b.deliveryDate || !b.deliveryLocation) {
      res.status(400).json({ error: "Delivery date and delivery location are required." });
      return;
    }
    const vaccines = Array.isArray(b.newbornVaccinationsGiven)
      ? b.newbornVaccinationsGiven.map((x: unknown) => String(x).trim()).filter(Boolean)
      : String(b.newbornVaccinationsGiven ?? "").split(",").map((x) => x.trim()).filter(Boolean);

    const created = await PostnatalRecordModel.create({
      postnatalId: String(b.postnatalId || generateRecordCode("PNC")).trim().toUpperCase(),
      motherMemberId: mother._id,
      newbornMemberId: b.newbornMemberId || undefined,
      pregnancyRecordId: b.pregnancyRecordId || undefined,
      householdId: mother.householdId,
      assignedWorkerId: req.currentUser!.role === "asha" ? req.currentUser!._id : b.assignedWorkerId || req.currentUser!._id,
      deliveryDate: new Date(b.deliveryDate),
      deliveryType: b.deliveryType || "Normal",
      deliveryLocation: String(b.deliveryLocation).trim(),
      motherHealthStatus: String(b.motherHealthStatus || "Stable").trim(),
      newbornName: b.newbornName ? String(b.newbornName).trim() : undefined,
      newbornGender: b.newbornGender || undefined,
      newbornBirthWeightKg: b.newbornBirthWeightKg !== undefined && b.newbornBirthWeightKg !== "" ? Number(b.newbornBirthWeightKg) : undefined,
      newbornHealthStatus: String(b.newbornHealthStatus || "Healthy").trim(),
      breastfeedingInfo: String(b.breastfeedingInfo ?? "").trim(),
      newbornVaccinationsGiven: vaccines,
      nextFollowUpDate: b.nextFollowUpDate ? new Date(b.nextFollowUpDate) : undefined,
      referralInfo: b.referralInfo ? String(b.referralInfo).trim() : undefined,
      status: b.status || "active",
    });

    await logActivity(req.currentUser!, "POSTNATAL_CREATED", "PostnatalRecord", created.postnatalId, `Created postnatal record ${created.postnatalId} for ${mother.fullName}.`);
    res.status(201).json({ record: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save postnatal record" });
  }
});

router.post("/:id/visits", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const record = await PostnatalRecordModel.findById(req.params.id);
    if (!record) {
      res.status(404).json({ error: "Postnatal record not found" });
      return;
    }
    const b = req.body ?? {};
    record.homeVisits.push({
      visitLabel: String(b.visitLabel || `Postnatal Visit ${record.homeVisits.length + 1}`).trim(),
      visitDate: b.visitDate ? new Date(b.visitDate) : new Date(),
      motherHealthStatus: String(b.motherHealthStatus || "Stable").trim(),
      newbornHealthStatus: String(b.newbornHealthStatus || "Healthy").trim(),
      breastfeedingStatus: b.breastfeedingStatus ? String(b.breastfeedingStatus).trim() : undefined,
      temperatureNote: b.temperatureNote ? String(b.temperatureNote).trim() : undefined,
      weightKg: b.weightKg !== undefined && b.weightKg !== "" ? Number(b.weightKg) : undefined,
      notes: b.notes ? String(b.notes).trim() : undefined,
    });
    if (b.nextFollowUpDate) record.nextFollowUpDate = new Date(b.nextFollowUpDate);
    await record.save();
    await logActivity(req.currentUser!, "POSTNATAL_VISIT_LOGGED", "PostnatalRecord", record.postnatalId, `Logged postnatal visit for ${record.postnatalId}.`);
    res.json({ record });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to add postnatal visit" });
  }
});

export default router;
