// Express Router lets us define /api/sessions endpoints in their own file
import { Router, type IRouter } from "express";
// PatientRecordModel talks to the "patientrecords" collection in MongoDB
import { PatientRecordModel, type IPatientRecord } from "../models/PatientRecord";

// Create a new router instance
const router: IRouter = Router();

/**
 * Turns a raw MongoDB document into a clean JSON object for the React frontend.
 * We rename MongoDB's "recordId" to "id" so the UI stays simple.
 */
function serializeRecord(doc: IPatientRecord) {
  return {
    id: doc.recordId,                  // Unique session ID
    date: doc.date,                    // Consultation date & time (ISO string)
    duration: doc.duration,            // Length of voice recording in seconds
    transcript: doc.transcript,        // Patient's spoken or typed symptoms
    response: doc.response,            // Guidance returned by Vaaksetu
    symptoms: doc.symptoms,            // Short symptom tags (e.g., "Fever, chills")
    patientName: doc.patientName,      // Patient's name (or "Walk-in Patient")
    patientAge: doc.patientAge,        // Optional age
    patientGender: doc.patientGender,  // Optional gender
    village: doc.village,              // Village or clinic hub name
    urgency: doc.urgency,              // Priority: low | moderate | high | emergency
    language: doc.language,            // Language code (e.g., "en-IN", "hi-IN")
    source: doc.source,                // How it was created: voice | chat | manual
    adminId: doc.adminId,              // Admin ID who handled the session
    adminName: doc.adminName,          // Admin name who handled the session
  };
}

/**
 * GET /api/sessions
 * Reads all saved patient consultation records from MongoDB, newest first.
 */
router.get("/", async (_req, res) => {
  try {
    // Sort by date descending, then by database creation time descending
    const docs = await PatientRecordModel.find().sort({ date: -1, createdAt: -1 });
    // Convert each MongoDB document to clean JSON and send it back
    res.json({ sessions: docs.map(serializeRecord) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load patient records" });
  }
});

/**
 * GET /api/sessions/:id
 * Looks up one patient record by its ID (used on the /history/:id page).
 */
router.get("/:id", async (req, res) => {
  try {
    // Search MongoDB for the matching recordId
    const doc = await PatientRecordModel.findOne({ recordId: req.params.id });
    if (!doc) {
      // Return HTTP 404 if no matching record exists
      res.status(404).json({ error: "Patient record not found" });
      return;
    }
    res.json({ session: serializeRecord(doc) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load patient record" });
  }
});

/**
 * POST /api/sessions
 * Saves a new patient consultation into MongoDB (or updates it if the ID already exists).
 */
router.post("/", async (req, res) => {
  try {
    // Read JSON data sent by the frontend
    const body = req.body ?? {};
    // Use the frontend's ID if given, otherwise generate one from the current timestamp
    const recordId = String(body.id || Date.now().toString());
    // Both symptoms transcript and AI response are required to save a valid record
    if (!body.transcript || !body.response) {
      res.status(400).json({ error: "transcript and response are required" });
      return;
    }

    // Save to MongoDB Atlas (upsert: true creates the document if it doesn't exist yet)
    const doc = await PatientRecordModel.findOneAndUpdate(
      { recordId },
      {
        recordId,
        date: String(body.date || new Date().toISOString()),
        duration: Number(body.duration ?? 0),
        transcript: String(body.transcript),
        response: String(body.response),
        symptoms: String(body.symptoms ?? ""),
        patientName: String(body.patientName || "Walk-in Patient"),
        patientAge: body.patientAge ? String(body.patientAge) : undefined,
        patientGender: body.patientGender,
        village: body.village ? String(body.village) : undefined,
        urgency: body.urgency || "low",
        language: String(body.language || "en-IN"),
        source: body.source || "voice",
        adminId: body.adminId ? String(body.adminId) : undefined,
        adminName: body.adminName ? String(body.adminName) : undefined,
      },
      { upsert: true, returnDocument: "after", runValidators: true },
    );

    // Respond with HTTP 201 (Created) and the saved record
    res.status(201).json({ session: serializeRecord(doc) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save patient record" });
  }
});

/**
 * PATCH /api/sessions/:id
 * Updates only the fields provided in req.body on an existing patient record.
 */
router.patch("/:id", async (req, res) => {
  try {
    // $set updates only the sent fields and returns the updated document
    const doc = await PatientRecordModel.findOneAndUpdate(
      { recordId: req.params.id },
      { $set: req.body },
      { returnDocument: "after", runValidators: true },
    );
    if (!doc) {
      res.status(404).json({ error: "Patient record not found" });
      return;
    }
    res.json({ session: serializeRecord(doc) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update patient record" });
  }
});

/**
 * DELETE /api/sessions/:id
 * Permanently removes a single patient record from MongoDB.
 */
router.delete("/:id", async (req, res) => {
  try {
    const deleted = await PatientRecordModel.findOneAndDelete({ recordId: req.params.id });
    if (!deleted) {
      res.status(404).json({ error: "Patient record not found" });
      return;
    }
    // HTTP 204 means "Success, no content to return"
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete patient record" });
  }
});

/**
 * DELETE /api/sessions
 * Removes all patient records from MongoDB (used for clearing all records).
 */
router.delete("/", async (_req, res) => {
  try {
    await PatientRecordModel.deleteMany({});
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to clear patient records" });
  }
});

export default router;
