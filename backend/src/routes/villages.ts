import { Router, type IRouter } from "express";
import { generateRecordCode, logActivity } from "../lib/automation";
import { requireAuth, requireRole } from "../middleware/auth";
import { HouseholdModel } from "../models/Household";
import { VillageModel } from "../models/Village";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/", async (_req, res) => {
  try {
    const villages = await VillageModel.find().sort({ name: 1 }).populate("assignedWorkerIds", "fullName userCode role");
    const counts = await HouseholdModel.aggregate([
      { $group: { _id: "$village", householdCount: { $sum: 1 }, memberCount: { $sum: "$familyMemberCount" } } },
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id).toLowerCase(), c]));

    res.json({
      villages: villages.map((v) => {
        const stats = countMap.get(v.name.toLowerCase());
        return {
          ...v.toObject(),
          id: String(v._id),
          householdCount: stats?.householdCount ?? 0,
          registeredMembersCount: stats?.memberCount ?? 0,
        };
      }),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load villages" });
  }
});

router.post("/", requireRole("supervisor", "admin"), async (req, res) => {
  try {
    const b = req.body ?? {};
    const name = String(b.name ?? "").trim();
    if (!name) {
      res.status(400).json({ error: "Village name is required." });
      return;
    }
    const wards = Array.isArray(b.wards)
      ? b.wards.map((w: unknown) => String(w).trim()).filter(Boolean)
      : String(b.wards ?? "").split(",").map((w) => w.trim()).filter(Boolean);

    const created = await VillageModel.create({
      villageCode: String(b.villageCode || generateRecordCode("VIL")).trim().toUpperCase(),
      name,
      nameKn: b.nameKn ? String(b.nameKn).trim() : undefined,
      block: String(b.block ?? "").trim(),
      district: String(b.district ?? "").trim(),
      state: String(b.state ?? "Karnataka").trim(),
      phcName: String(b.phcName ?? "").trim(),
      wards,
      population: b.population !== undefined && b.population !== "" ? Number(b.population) : undefined,
      assignedWorkerIds: Array.isArray(b.assignedWorkerIds) ? b.assignedWorkerIds : [],
      isActive: true,
    });
    await logActivity(req.currentUser!, "VILLAGE_CREATED", "Village", created.villageCode, `Added village ${created.name}.`);
    res.status(201).json({ village: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to create village" });
  }
});

router.patch("/:id", requireRole("supervisor", "admin"), async (req, res) => {
  try {
    const patch = { ...req.body };
    delete patch.villageCode;
    if (typeof patch.wards === "string") {
      patch.wards = patch.wards.split(",").map((w: string) => w.trim()).filter(Boolean);
    }
    const updated = await VillageModel.findByIdAndUpdate(req.params.id, { $set: patch }, { returnDocument: "after", runValidators: true });
    if (!updated) {
      res.status(404).json({ error: "Village not found" });
      return;
    }
    await logActivity(req.currentUser!, "VILLAGE_UPDATED", "Village", updated.villageCode, `Updated village ${updated.name}.`);
    res.json({ village: updated });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update village" });
  }
});

export default router;
