import { Router, type IRouter } from "express";
import { hashPassword, type UserRole } from "../lib/auth";
import { generateRecordCode, logActivity } from "../lib/automation";
import { requireAuth, requireRole } from "../middleware/auth";
import { FollowUpModel } from "../models/FollowUp";
import { HouseholdModel } from "../models/Household";
import { HomeVisitModel } from "../models/HomeVisit";
import { UserModel } from "../models/User";
import { toPublicUser } from "./auth";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  try {
    const current = req.currentUser!;
    const query: Record<string, unknown> = {};

    if (current.role === "supervisor") {
      // Show ASHA workers assigned to this supervisor (and never show legacy admin accounts)
      query.role = "asha";
      query.assignedSupervisorId = current._id;
    } else if (current.role === "asha") {
      query._id = current._id;
    } else if (req.query.role) {
      query.role = String(req.query.role);
    }

    if (req.query.active === "true") query.isActive = true;
    if (req.query.active === "false") query.isActive = false;

    const users = await UserModel.find(query).sort({ userCode: 1, fullName: 1 });

    const [hhCounts, visitCounts, followUpCounts] = await Promise.all([
      HouseholdModel.aggregate([{ $group: { _id: "$assignedWorkerId", count: { $sum: 1 } } }]),
      HomeVisitModel.aggregate([
        {
          $group: {
            _id: "$ashaWorkerId",
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
            pending: { $sum: { $cond: [{ $ne: ["$status", "completed"] }, 1, 0] } },
          },
        },
      ]),
      FollowUpModel.aggregate([
        { $match: { status: { $in: ["pending", "overdue"] } } },
        { $group: { _id: "$assignedWorkerId", count: { $sum: 1 } } },
      ]),
    ]);

    const hhMap = new Map(hhCounts.map((x) => [String(x._id), x.count as number]));
    const visitMap = new Map(
      visitCounts.map((x) => [String(x._id), { total: x.total as number, completed: x.completed as number, pending: x.pending as number }]),
    );
    const fuMap = new Map(followUpCounts.map((x) => [String(x._id), x.count as number]));

    res.json({
      users: users.map((u) => ({
        ...toPublicUser(u),
        householdCount: hhMap.get(String(u._id)) ?? 0,
        visitCount: visitMap.get(String(u._id))?.total ?? 0,
        completedVisitCount: visitMap.get(String(u._id))?.completed ?? 0,
        pendingVisitCount: visitMap.get(String(u._id))?.pending ?? 0,
        pendingFollowUpCount: fuMap.get(String(u._id)) ?? 0,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load users" });
  }
});

router.post("/", requireRole("supervisor", "admin"), async (req, res) => {
  try {
    const fullName = String(req.body?.fullName ?? "").trim();
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const phone = String(req.body?.phone ?? "").trim();
    const password = String(req.body?.password ?? "");
    const requestedRole = String(req.body?.role ?? "asha") as UserRole;
    const role: UserRole = req.currentUser!.role === "supervisor" ? "asha" : requestedRole;
    const assignedVillages = Array.isArray(req.body?.assignedVillages)
      ? req.body.assignedVillages.map((v: unknown) => String(v).trim()).filter(Boolean)
      : String(req.body?.assignedVillages ?? "").split(",").map((v) => v.trim()).filter(Boolean);
    const assignedSupervisorId =
      req.currentUser!.role === "supervisor"
        ? String(req.currentUser!._id)
        : req.body?.assignedSupervisorId
          ? String(req.body.assignedSupervisorId)
          : undefined;
    const linkedMemberId = req.body?.linkedMemberId ? String(req.body.linkedMemberId) : undefined;
    const prefix = role === "supervisor" ? "SUP" : role === "patient" ? "PAT" : "ASH";
    const userCode = String(req.body?.userCode || generateRecordCode(prefix)).trim().toUpperCase();

    if (!fullName || !email || password.length < 6 || !["admin", "asha", "supervisor", "patient"].includes(role)) {
      res.status(400).json({ error: "Full name, valid email, and 6+ char password are required." });
      return;
    }

    const exists = await UserModel.findOne({ $or: [{ email }, { userCode }] });
    if (exists) {
      res.status(409).json({ error: "An account with this email or user code already exists." });
      return;
    }

    const created = await UserModel.create({
      userCode,
      fullName,
      email,
      phone,
      passwordHash: await hashPassword(password),
      role,
      assignedVillages,
      assignedSupervisorId: role === "asha" && assignedSupervisorId ? assignedSupervisorId : undefined,
      linkedMemberId: role === "patient" && linkedMemberId ? linkedMemberId : undefined,
      isActive: true,
    });

    await logActivity(req.currentUser!, "USER_CREATED", "User", created.userCode, `Added ${role} account for ${fullName}.`);
    res.status(201).json({ user: toPublicUser(created) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to create user" });
  }
});

router.patch("/:id", requireRole("supervisor", "admin"), async (req, res) => {
  try {
    const update: Record<string, unknown> = {};
    if (req.body?.fullName) update.fullName = String(req.body.fullName).trim();
    if (req.body?.phone !== undefined) update.phone = String(req.body.phone).trim();
    if (req.body?.assignedVillages !== undefined) {
      update.assignedVillages = Array.isArray(req.body.assignedVillages)
        ? req.body.assignedVillages.map((v: unknown) => String(v).trim()).filter(Boolean)
        : String(req.body.assignedVillages).split(",").map((v) => v.trim()).filter(Boolean);
    }
    if (req.currentUser!.role === "admin" && req.body?.assignedSupervisorId !== undefined) {
      update.assignedSupervisorId = req.body.assignedSupervisorId || null;
    }
    if (req.body?.password && String(req.body.password).length >= 6) {
      update.passwordHash = await hashPassword(String(req.body.password));
    }

    const filter: Record<string, unknown> =
      req.currentUser!.role === "supervisor"
        ? { _id: String(req.params.id), role: "asha", assignedSupervisorId: req.currentUser!._id }
        : { _id: String(req.params.id) };

    const updated = await UserModel.findOneAndUpdate(filter, { $set: update }, { returnDocument: "after" });
    if (!updated) {
      res.status(404).json({ error: "ASHA worker not found under your supervision." });
      return;
    }

    await logActivity(req.currentUser!, "USER_UPDATED", "User", updated.userCode, `Updated ${updated.fullName}.`);
    res.json({ user: toPublicUser(updated) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update user" });
  }
});

router.patch("/:id/status", requireRole("supervisor", "admin"), async (req, res) => {
  try {
    const isActive = Boolean(req.body?.isActive);
    if (String(req.params.id) === String(req.currentUser!._id) && !isActive) {
      res.status(400).json({ error: "You cannot deactivate your own logged-in account." });
      return;
    }

    const filter: Record<string, unknown> =
      req.currentUser!.role === "supervisor"
        ? { _id: String(req.params.id), role: "asha", assignedSupervisorId: req.currentUser!._id }
        : { _id: String(req.params.id) };

    const updated = await UserModel.findOneAndUpdate(filter, { $set: { isActive } }, { returnDocument: "after" });
    if (!updated) {
      res.status(404).json({ error: "ASHA worker not found under your supervision." });
      return;
    }

    await logActivity(
      req.currentUser!,
      isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
      "User",
      updated.userCode,
      `${isActive ? "Activated" : "Deactivated"} ${updated.fullName} (${updated.role}).`,
    );
    res.json({ user: toPublicUser(updated) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update status" });
  }
});

router.delete("/:id", requireRole("supervisor", "admin"), async (req, res) => {
  try {
    if (String(req.params.id) === String(req.currentUser!._id)) {
      res.status(400).json({ error: "You cannot delete your own logged-in account." });
      return;
    }

    const filter: Record<string, unknown> =
      req.currentUser!.role === "supervisor"
        ? { _id: String(req.params.id), role: "asha", assignedSupervisorId: req.currentUser!._id }
        : { _id: String(req.params.id), role: "asha" };

    const deleted = await UserModel.findOneAndDelete(filter);
    if (!deleted) {
      res.status(404).json({ error: "ASHA worker not found under your supervision." });
      return;
    }

    await logActivity(
      req.currentUser!,
      "USER_DELETED",
      "User",
      deleted.userCode,
      `Deleted ASHA worker ${deleted.fullName} (${deleted.userCode}).`,
    );
    res.json({ message: `Deleted ${deleted.fullName} (${deleted.userCode}).` });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete ASHA worker" });
  }
});

export default router;
