import { Router, type IRouter } from "express";
import { ChatThreadModel } from "../models/ChatThread";

const router: IRouter = Router();

router.get("/", async (_req, res) => {
  try {
    const threads = await ChatThreadModel.find().sort({ updatedAtIso: -1 });
    res.json({
      threads: threads.map((t) => ({
        id: t.threadId,
        title: t.title,
        language: t.language,
        updatedAt: t.updatedAtIso,
        messages: t.messages,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load chats" });
  }
});

router.put("/:threadId", async (req, res) => {
  try {
    const { threadId } = req.params;
    const { title, language, updatedAt, messages } = req.body ?? {};
    const doc = await ChatThreadModel.findOneAndUpdate(
      { threadId },
      {
        threadId,
        title: String(title || "New Consultation"),
        language: String(language || "en-IN"),
        updatedAtIso: String(updatedAt || new Date().toISOString()),
        messages: Array.isArray(messages) ? messages : [],
      },
      { upsert: true, new: true },
    );
    res.json({
      thread: {
        id: doc.threadId,
        title: doc.title,
        language: doc.language,
        updatedAt: doc.updatedAtIso,
        messages: doc.messages,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save chat" });
  }
});

router.delete("/:threadId", async (req, res) => {
  try {
    await ChatThreadModel.findOneAndDelete({ threadId: req.params.threadId });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete chat" });
  }
});

export default router;
