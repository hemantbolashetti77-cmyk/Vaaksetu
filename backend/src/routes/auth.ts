// Express Router lets us define /api/auth endpoints in their own file
import { Router, type IRouter } from "express";
// AdminModel reads and writes clinic administrator accounts in MongoDB
import { AdminModel } from "../models/Admin";
// Helpers to securely hash and check login PINs
import { hashPin, verifyPin } from "../lib/crypto";

// Create a router for authentication routes
const router: IRouter = Router();

/**
 * Removes the secret password hash (pinHash) before sending admin info to the browser.
 * Never send hashed or plain passwords back in API responses.
 */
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

/**
 * POST /api/auth/login
 * Signs in a clinic admin using their Admin ID, Email, or Phone + PIN.
 */
router.post("/login", async (req, res) => {
  try {
    // Read and clean up the login inputs from the request body
    const identifier = String(req.body?.identifier ?? "").trim();
    const pin = String(req.body?.pin ?? "").trim();
    if (!identifier || !pin) {
      res.status(400).json({ error: "Identifier and password/PIN are required" });
      return;
    }

    // Search MongoDB by Admin ID (uppercase), Email (lowercase), or Phone
    const lower = identifier.toLowerCase();
    const admin = await AdminModel.findOne({
      $or: [
        { adminId: identifier.toUpperCase() },
        { email: lower },
        { phone: identifier },
      ],
    });

    // If no matching user exists, return HTTP 401 (Unauthorized)
    if (!admin) {
      res.status(401).json({ error: "Admin ID, Email, or Phone not found." });
      return;
    }
    // Check if the entered PIN matches the stored scrypt hash
    if (!verifyPin(pin, admin.pinHash)) {
      res.status(401).json({ error: "Incorrect password/PIN. Please verify and try again." });
      return;
    }

    // Login succeeded: send safe admin details back to the frontend
    res.json({ admin: toPublicAdmin(admin) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Login failed" });
  }
});

/**
 * POST /api/auth/register
 * Creates a brand-new clinic administrator account in MongoDB.
 */
router.post("/register", async (req, res) => {
  try {
    // Extract and normalize all registration fields
    const fullName = String(req.body?.fullName ?? "").trim();
    const adminId = String(req.body?.adminId ?? "").trim().toUpperCase();
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const phone = String(req.body?.phone ?? "N/A").trim();
    const department = String(req.body?.department ?? "Clinical Operations").trim();
    const location = String(req.body?.location ?? "Central Health Hub").trim();
    const preferredLanguage = String(req.body?.preferredLanguage ?? "en-IN").trim();
    const pin = String(req.body?.pin ?? "").trim();

    // Validate required fields and ensure PIN has at least 4 characters
    if (!fullName || !adminId || !email || pin.length < 4) {
      res.status(400).json({ error: "Full name, Admin ID, email, and 4+ char PIN are required." });
      return;
    }

    // Check if another admin already uses the same Admin ID or Email
    const existing = await AdminModel.findOne({
      $or: [{ adminId }, { email }],
    });
    if (existing) {
      res.status(409).json({ error: "An admin account with this Admin ID or Email already exists." });
      return;
    }

    // Create the new admin document with a salted scrypt hash of the PIN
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

    // Return HTTP 201 (Created) with the new admin profile
    res.status(201).json({ admin: toPublicAdmin(created) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Registration failed" });
  }
});

export default router;
