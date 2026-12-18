import { Router, type IRouter } from "express";
import { AdminModel } from "../models/Admin";
import { hashPin, verifyPin } from "../lib/crypto";

const router: IRouter = Router();

/** Strips out the secret pinHash before sending admin profile details to the browser. */
function toPublicAdmin(doc: {
  _id: unknown;
  adminId: string;
  fullName: string;
  email: string;
  phone: string;
  department: string;
  location: string;
  preferredLanguage: string;
}) {
  return {
    id: String(doc._id),
    adminId: doc.adminId,
    fullName: doc.fullName,
    email: doc.email,
    phone: doc.phone,
    department: doc.department,
    location: doc.location,
    preferredLanguage: doc.preferredLanguage,
    loggedInAt: new Date().toISOString(),
  };
}

/** POST /api/auth/login — Allows an admin to sign in using Admin ID, Email, or Phone + PIN. */
router.post("/login", async (req, res) => {
  try {
    const identifier = String(req.body?.identifier ?? "").trim();
    const pin = String(req.body?.pin ?? "").trim();
    if (!identifier || !pin) {
      res.status(400).json({ error: "Identifier and password/PIN are required" });
      return;
    }

    // Look up matching admin account in MongoDB
    const lower = identifier.toLowerCase();
    const admin = await AdminModel.findOne({
      $or: [
        { adminId: identifier.toUpperCase() },
        { email: lower },
        { phone: identifier },
      ],
    });

    if (!admin) {
      res.status(401).json({ error: "Admin ID, Email, or Phone not found." });
      return;
    }
    if (!verifyPin(pin, admin.pinHash)) {
      res.status(401).json({ error: "Incorrect password/PIN. Please verify and try again." });
      return;
    }

    res.json({ admin: toPublicAdmin(admin) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Login failed" });
  }
});

/** POST /api/auth/register — Creates a new clinic administrator account in MongoDB. */
router.post("/register", async (req, res) => {
  try {
    const fullName = String(req.body?.fullName ?? "").trim();
    const adminId = String(req.body?.adminId ?? "").trim().toUpperCase();
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const phone = String(req.body?.phone ?? "N/A").trim();
    const department = String(req.body?.department ?? "Clinical Operations").trim();
    const location = String(req.body?.location ?? "Central Health Hub").trim();
    const preferredLanguage = String(req.body?.preferredLanguage ?? "en-IN").trim();
    const pin = String(req.body?.pin ?? "").trim();

    if (!fullName || !adminId || !email || pin.length < 4) {
      res.status(400).json({ error: "Full name, Admin ID, email, and 4+ char PIN are required." });
      return;
    }

    // Prevent duplicate Admin ID or Email registrations
    const existing = await AdminModel.findOne({
      $or: [{ adminId }, { email }],
    });
    if (existing) {
      res.status(409).json({ error: "An admin account with this Admin ID or Email already exists." });
      return;
    }

    // Store the admin with a salted scrypt hash of their PIN
    const created = await AdminModel.create({
      adminId,
      fullName,
      email,
      phone,
      department,
      location,
      preferredLanguage,
      pinHash: hashPin(pin),
    });

    res.status(201).json({ admin: toPublicAdmin(created) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Registration failed" });
  }
});

export default router;
