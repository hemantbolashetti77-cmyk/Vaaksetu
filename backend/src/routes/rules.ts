import { Router, type IRouter } from "express";
import { generateRecordCode, logActivity } from "../lib/automation";
import { requireAuth, requireRole } from "../middleware/auth";
import { HealthRuleModel } from "../models/HealthRule";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  try {
    const query: Record<string, unknown> = {};
    if (req.query.category && req.query.category !== "all") query.category = String(req.query.category);
    if (req.query.active === "true") query.isActive = true;
    const rules = await HealthRuleModel.find(query).sort({ category: 1, ruleCode: 1 });
    res.json({ rules });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load healthcare rules" });
  }
});

router.post("/", requireRole("supervisor", "admin"), async (req, res) => {
  try {
    const b = req.body ?? {};
    if (!b.category || !b.title || !b.description) {
      res.status(400).json({ error: "Category, title, and description are required." });
      return;
    }
    const created = await HealthRuleModel.create({
      ruleCode: String(b.ruleCode || generateRecordCode("RUL")).trim().toUpperCase(),
      category: b.category,
      title: String(b.title).trim(),
      titleKn: b.titleKn ? String(b.titleKn).trim() : undefined,
      description: String(b.description).trim(),
      descriptionKn: b.descriptionKn ? String(b.descriptionKn).trim() : undefined,
      conditionField: b.conditionField ? String(b.conditionField).trim() : undefined,
      operator: b.operator || undefined,
      thresholdValue: b.thresholdValue !== undefined ? String(b.thresholdValue).trim() : undefined,
      severity: b.severity || "info",
      approvedSource: String(b.approvedSource || "MoHFW / NHM Approved Guideline").trim(),
      approvedBy: req.currentUser!._id,
      isActive: b.isActive !== undefined ? Boolean(b.isActive) : true,
    });
    await logActivity(req.currentUser!, "RULE_CREATED", "HealthRule", created.ruleCode, `Added approved healthcare rule: ${created.title}.`);
    res.status(201).json({ rule: created });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to create healthcare rule" });
  }
});

router.patch("/:id", requireRole("supervisor", "admin"), async (req, res) => {
  try {
    const patch = { ...req.body, approvedBy: req.currentUser!._id };
    delete patch.ruleCode;
    const updated = await HealthRuleModel.findByIdAndUpdate(req.params.id, { $set: patch }, { returnDocument: "after", runValidators: true });
    if (!updated) {
      res.status(404).json({ error: "Healthcare rule not found" });
      return;
    }
    await logActivity(req.currentUser!, "RULE_UPDATED", "HealthRule", updated.ruleCode, `Updated healthcare rule ${updated.ruleCode}.`);
    res.json({ rule: updated });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update healthcare rule" });
  }
});

export default router;
