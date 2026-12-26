import { Router, type IRouter } from "express";
import { hashPassword, signAuthToken, verifyPassword } from "../lib/auth";
import { generateRecordCode, logActivity } from "../lib/automation";
import { requireAuth } from "../middleware/auth";
import { FamilyMemberModel } from "../models/FamilyMember";
import { HouseholdModel } from "../models/Household";
import { UserModel, type IUser } from "../models/User";

const router: IRouter = Router();

export function toPublicUser(user: IUser) {
  return {
    id: String(user._id),
    userCode: user.userCode,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    assignedVillages: user.assignedVillages,
    assignedSupervisorId: user.assignedSupervisorId ? String(user.assignedSupervisorId) : undefined,
    linkedMemberId: user.linkedMemberId ? String(user.linkedMemberId) : undefined,
    preferredLanguage: user.preferredLanguage || "en",
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

router.post("/login", async (req, res) => {
  try {
    const identifier = String(req.body?.identifier ?? "").trim();
    const password = String(req.body?.password ?? "");

    if (!identifier || !password) {
      res.status(400).json({ error: "User ID/Email and password are required." });
      return;
    }

    const user = await UserModel.findOne({
      $or: [{ userCode: identifier.toUpperCase() }, { email: identifier.toLowerCase() }],
    });

    if (!user) {
      res.status(401).json({ error: "Account not found." });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ error: "This account is deactivated. Please contact your Administrator." });
      return;
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Incorrect password. Please try again." });
      return;
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signAuthToken({
      sub: String(user._id),
      role: user.role,
      userCode: user.userCode,
      fullName: user.fullName,
    });

    await logActivity(user, "LOGIN", "User", user.userCode, `${user.fullName} (${user.role}) signed in.`);
    res.json({ token, user: toPublicUser(user) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Login failed" });
  }
});

/**
 * Passwordless Patient / Family Member sign-in using their registered mobile number.
 * Matches active FamilyMember.contactNumber or Household.contactNumber.
 */
router.post("/patient-phone", async (req, res) => {
  try {
    const rawPhone = String(req.body?.phone ?? "").trim();
    const digits = rawPhone.replace(/\D/g, "");
    if (digits.length < 8) {
      res.status(400).json({ error: "Please enter a valid registered mobile number (at least 8 digits)." });
      return;
    }

    const tail = digits.length >= 10 ? digits.slice(-10) : digits;
    const phoneRegex = new RegExp(`${tail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);

    // 1. Match directly by FamilyMember.contactNumber
    let members = await FamilyMemberModel.find({
      isActive: true,
      contactNumber: phoneRegex,
    }).sort({ createdAt: 1 });

    // 2. Fallback: match by Household.contactNumber and load its active members
    if (members.length === 0) {
      const households = await HouseholdModel.find({
        status: { $ne: "inactive" },
        contactNumber: phoneRegex,
      }).select("_id");
      if (households.length > 0) {
        members = await FamilyMemberModel.find({
          householdId: { $in: households.map((h) => h._id) },
          isActive: true,
        }).sort({ createdAt: 1 });
      }
    }

    if (members.length === 0) {
      res.status(404).json({
        error: "No patient or family record found with this phone number. Please ask your ASHA worker to register your mobile number.",
      });
      return;
    }

    // Prefer a pregnant/special-care member as default landing profile if multiple share the family phone
    const primaryMember =
      members.find((m) => m.specialCareRequirement === "Pregnant") ||
      members.find((m) => m.specialCareRequirement !== "None") ||
      members[0];

    let user = await UserModel.findOne({
      role: "patient",
      linkedMemberId: { $in: members.map((m) => m._id) },
    });

    if (!user) {
      const userCode = generateRecordCode("PAT");
      const randomSecret = await hashPassword(`${userCode}-${Date.now()}-${Math.random()}`);
      user = await UserModel.create({
        userCode,
        fullName: primaryMember.fullName,
        email: `${userCode.toLowerCase()}@patient.vaaksetu.local`,
        phone: tail,
        passwordHash: randomSecret,
        role: "patient",
        linkedMemberId: primaryMember._id,
        preferredLanguage: "en",
        isActive: true,
      });
    } else if (!user.isActive) {
      res.status(403).json({ error: "This patient account is deactivated. Please contact your ASHA worker or Health Supervisor." });
      return;
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signAuthToken({
      sub: String(user._id),
      role: "patient",
      userCode: user.userCode,
      fullName: user.fullName,
    });

    await logActivity(user, "PATIENT_PHONE_LOGIN", "User", user.userCode, `${primaryMember.fullName} signed in via registered phone (${tail}).`);
    res.json({ token, user: toPublicUser(user) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Phone sign-in failed" });
  }
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: toPublicUser(req.currentUser!) });
});

router.post("/change-password", requireAuth, async (req, res) => {
  try {
    const currentPassword = String(req.body?.currentPassword ?? "");
    const newPassword = String(req.body?.newPassword ?? "");
    if (!currentPassword || newPassword.length < 6) {
      res.status(400).json({ error: "Current password and a 6+ character new password are required." });
      return;
    }
    const user = req.currentUser!;
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      res.status(401).json({ error: "Current password is incorrect." });
      return;
    }
    user.passwordHash = await hashPassword(newPassword);
    await user.save();
    await logActivity(user, "PASSWORD_CHANGED", "User", user.userCode, `${user.fullName} updated their password.`);
    res.json({ message: "Password updated successfully." });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to change password" });
  }
});

export default router;
