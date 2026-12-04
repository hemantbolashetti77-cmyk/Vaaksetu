import { Router, type IRouter } from "express";
import { PatientRecordModel, type IPatientRecord } from "../models/PatientRecord";

const router: IRouter = Router();

function serializeRecord(doc: IPatientRecord) {
  return {
    id: doc.recordId,
    date: doc.date,
    duration: doc.duration,
    transcript: doc.transcript,
    response: doc.response,
    symptoms: doc.symptoms,
    patientName: doc.patientName,
    patientAge: doc.patientAge,
    patientGender: doc.patientGender,
    village: doc.village,
    urgency: doc.urgency,
    language: doc.language,
    source: doc.source,
    adminId: doc.adminId,
    adminName: doc.adminName,
  };
}

router.get("/", async (_req, res) => {
  try {
    const docs = await PatientRecordModel.find().sort({ date: -1, createdAt: -1 });
    res.json({ sessions: docs.map(serializeRecord) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load patient records" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const doc = await PatientRecordModel.findOne({ recordId: req.params.id });
    if (!doc) {
      res.status(404).json({ error: "Patient record not found" });
      return;
    }
    res.json({ session: serializeRecord(doc) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load patient record" });
  }
});

router.post("/", async (req, res) => {
  try {
    const body = req.body ?? {};
    const recordId = String(body.id || Date.now().toString());
    if (!body.transcript || !body.response) {
      res.status(400).json({ error: "transcript and response are required" });
      return;
    }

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
      { upsert: true, new: true, runValidators: true },
    );

    res.status(201).json({ session: serializeRecord(doc) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save patient record" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const doc = await PatientRecordModel.findOneAndUpdate(
      { recordId: req.params.id },
      { $set: req.body },
      { new: true, runValidators: true },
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

router.delete("/:id", async (req, res) => {
  try {
    const deleted = await PatientRecordModel.findOneAndDelete({ recordId: req.params.id });
    if (!deleted) {
      res.status(404).json({ error: "Patient record not found" });
      return;
    }
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete patient record" });
  }
});

router.delete("/", async (_req, res) => {
  try {
    await PatientRecordModel.deleteMany({});
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to clear patient records" });
  }
});

export default router;
