import { Router, type IRouter } from "express";
import { generateRecordCode, logActivity, parseIndianDate } from "../lib/automation";
import { getAllowedWorkerIds, requireAuth, requireRole } from "../middleware/auth";
import { ConsentRecordModel } from "../models/ConsentRecord";
import { FamilyMemberModel } from "../models/FamilyMember";
import { FollowUpModel } from "../models/FollowUp";
import { GeneralHealthRecordModel } from "../models/GeneralHealthRecord";
import { GrowthRecordModel } from "../models/GrowthRecord";
import { HealthComplaintModel } from "../models/HealthComplaint";
import { HomeVisitModel } from "../models/HomeVisit";
import { HospitalReferralModel } from "../models/HospitalReferral";
import { HouseholdModel } from "../models/Household";
import { ImmunizationRecordModel } from "../models/ImmunizationRecord";
import { MedicineDistributionModel } from "../models/MedicineDistribution";
import { PostnatalRecordModel } from "../models/PostnatalRecord";
import { PregnancyRecordModel } from "../models/PregnancyRecord";
import { UserModel } from "../models/User";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  try {
    const allowedWorkerIds = await getAllowedWorkerIds(req.currentUser!);
    const query: Record<string, unknown> = {};

    if (allowedWorkerIds) query.assignedWorkerId = { $in: allowedWorkerIds };
    else if (req.query.workerId) query.assignedWorkerId = String(req.query.workerId);

    if (req.query.status && req.query.status !== "all") query.status = String(req.query.status);
    if (req.query.search) {
      const regex = new RegExp(String(req.query.search).trim(), "i");
      query.$or = [{ householdId: regex }, { headOfFamily: regex }, { village: regex }];
    }

    const households = await HouseholdModel.find(query)
      .sort({ registrationDate: -1, createdAt: -1 })
      .populate("assignedWorkerId", "fullName userCode role");

    res.json({ households });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load households" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const household = await HouseholdModel.findById(req.params.id).populate("assignedWorkerId", "fullName userCode phone");
    if (!household) {
      res.status(404).json({ error: "Household not found" });
      return;
    }
    const allowed = await getAllowedWorkerIds(req.currentUser!);
    if (allowed && !allowed.some((w) => String(w) === String(household.assignedWorkerId?._id ?? household.assignedWorkerId))) {
      res.status(403).json({ error: "You are not assigned to view this household." });
      return;
    }
    const [members, visits, followUps] = await Promise.all([
      FamilyMemberModel.find({ householdId: household._id }).sort({ createdAt: 1 }),
      HomeVisitModel.find({ householdId: household._id }).sort({ visitDate: -1 }).populate("ashaWorkerId", "fullName userCode"),
      FollowUpModel.find({ householdId: household._id }).sort({ dueDate: 1 }).populate("assignedWorkerId", "fullName userCode"),
    ]);
    res.json({ household, members, visits, followUps });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load household details" });
  }
});

router.post("/", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const b = req.body ?? {};
    const headOfFamily = String(b.headOfFamily ?? "").trim();
    const address = String(b.address ?? "").trim();
    const village = String(b.village ?? "").trim();
    const wardNumber = String(b.wardNumber ?? "").trim();
    const contactNumber = String(b.contactNumber ?? "").trim();

    if (!headOfFamily || !address || !village || !wardNumber || !contactNumber) {
      res.status(400).json({ error: "Head of family, address, village, ward number, and contact number are required." });
      return;
    }

    const householdId = String(b.householdId || generateRecordCode("HH")).trim().toUpperCase();
    let assignedWorkerId = req.currentUser!._id;

    if (req.currentUser!.role === "supervisor" || req.currentUser!.role === "admin") {
      if (b.assignedWorkerId) {
        assignedWorkerId = b.assignedWorkerId;
      } else {
        // Match the family's village/ward area to an active ASHA worker under this supervisor
        const workers = await UserModel.find({
          role: "asha",
          isActive: true,
          ...(req.currentUser!.role === "supervisor" ? { assignedSupervisorId: req.currentUser!._id } : {}),
        }).select("_id assignedVillages");

        const fullArea = `${village} - ${wardNumber}`.toLowerCase();
        const villageLower = village.toLowerCase();
        const matched =
          workers.find((w) => w.assignedVillages.some((a) => a.trim().toLowerCase() === fullArea)) ||
          workers.find((w) => w.assignedVillages.some((a) => a.trim().toLowerCase().startsWith(villageLower)));

        if (matched) assignedWorkerId = matched._id;
      }
    }

    const created = await HouseholdModel.create({
      householdId,
      headOfFamily,
      address,
      village,
      wardNumber,
      contactNumber,
      familyMemberCount: Math.max(0, Number(b.familyMemberCount ?? 1)),
      assignedWorkerId,
      registrationDate: parseIndianDate(b.registrationDate) ?? new Date(),
      status: b.status || "active",
      notes: b.notes ? String(b.notes).trim() : undefined,
    });

    await logActivity(req.currentUser!, "HOUSEHOLD_REGISTERED", "Household", created.householdId, `Registered household ${created.householdId} (${headOfFamily}, ${village}).`);
    const populated = await created.populate("assignedWorkerId", "fullName userCode role");
    res.status(201).json({ household: populated });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to register household" });
  }
});

router.patch("/:id", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const existing = await HouseholdModel.findById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Household not found" });
      return;
    }
    if (req.currentUser!.role === "asha" && String(existing.assignedWorkerId) !== String(req.currentUser!._id)) {
      res.status(403).json({ error: "ASHA workers can only edit their assigned households." });
      return;
    }
    const patch = { ...req.body };
    delete patch.householdId;
    const updated = await HouseholdModel.findByIdAndUpdate(
      req.params.id,
      { $set: patch },
      { returnDocument: "after", runValidators: true },
    ).populate("assignedWorkerId", "fullName userCode role");

    await logActivity(req.currentUser!, "HOUSEHOLD_UPDATED", "Household", existing.householdId, `Updated household ${existing.householdId}.`);
    res.json({ household: updated });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update household" });
  }
});

router.delete("/:id", requireRole("admin", "asha", "supervisor"), async (req, res) => {
  try {
    const existing = await HouseholdModel.findById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Household not found" });
      return;
    }
    const allowed = await getAllowedWorkerIds(req.currentUser!);
    if (allowed && !allowed.some((w) => String(w) === String(existing.assignedWorkerId))) {
      res.status(403).json({ error: "You are not assigned to delete this household." });
      return;
    }

    const members = await FamilyMemberModel.find({ householdId: existing._id }).select("_id");
    const memberIds = members.map((m) => m._id);

    await Promise.all([
      ImmunizationRecordModel.deleteMany({ householdId: existing._id }),
      PregnancyRecordModel.deleteMany({ householdId: existing._id }),
      HomeVisitModel.deleteMany({ householdId: existing._id }),
      FollowUpModel.deleteMany({ householdId: existing._id }),
      GeneralHealthRecordModel.deleteMany({ $or: [{ householdId: existing._id }, ...(memberIds.length ? [{ memberId: { $in: memberIds } }] : [])] }),
      GrowthRecordModel.deleteMany({ $or: [{ householdId: existing._id }, ...(memberIds.length ? [{ memberId: { $in: memberIds } }] : [])] }),
      HealthComplaintModel.deleteMany({ $or: [{ householdId: existing._id }, ...(memberIds.length ? [{ memberId: { $in: memberIds } }] : [])] }),
      HospitalReferralModel.deleteMany({ $or: [{ householdId: existing._id }, ...(memberIds.length ? [{ memberId: { $in: memberIds } }] : [])] }),
      MedicineDistributionModel.deleteMany({ $or: [{ householdId: existing._id }, ...(memberIds.length ? [{ memberId: { $in: memberIds } }] : [])] }),
      ConsentRecordModel.deleteMany({ $or: [{ householdId: existing._id }, ...(memberIds.length ? [{ memberId: { $in: memberIds } }] : [])] }),
      PostnatalRecordModel.deleteMany({ householdId: existing._id }),
      ...(memberIds.length ? [UserModel.updateMany({ linkedMemberId: { $in: memberIds } }, { $unset: { linkedMemberId: "" } })] : []),
      FamilyMemberModel.deleteMany({ householdId: existing._id }),
      HouseholdModel.findByIdAndDelete(existing._id),
    ]);

    await logActivity(req.currentUser!, "HOUSEHOLD_DELETED", "Household", existing.householdId, `Deleted household ${existing.householdId} (${existing.headOfFamily}).`);
    res.json({ message: `Deleted family ${existing.headOfFamily} (${existing.householdId}).` });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete household" });
  }
});

export default router;
