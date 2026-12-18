// Express Router lets us define /api/chats endpoints in their own file
import { Router, type IRouter } from "express";
// ChatThreadModel reads and writes multi-turn chat conversations in MongoDB
import { ChatThreadModel } from "../models/ChatThread";

// Create a new router for chat endpoints
const router: IRouter = Router();

/**
 * GET /api/chats
 * Loads all saved chat threads from MongoDB, showing the most recently updated first.
 */
router.get("/", async (_req, res) => {
  try {
    // Query MongoDB and sort newest-updated threads to the top
    const threads = await ChatThreadModel.find().sort({ updatedAtIso: -1 });
    // Map each database document to a clean JSON object for the sidebar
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

/**
 * PUT /api/chats/:threadId
 * Saves a new chat thread or updates an existing thread with its latest messages in MongoDB.
 */
router.put("/:threadId", async (req, res) => {
  try {
    // Read the thread ID from the URL and conversation details from the request body
    const { threadId } = req.params;
    const { title, language, updatedAt, messages } = req.body ?? {};
    // Upsert means: update the thread if it exists, or create a new one if it doesn't
    const doc = await ChatThreadModel.findOneAndUpdate(
      { threadId },
      {
        threadId,
        title: String(title || "New Consultation"),
        language: String(language || "en-IN"),
        updatedAtIso: String(updatedAt || new Date().toISOString()),
        messages: Array.isArray(messages) ? messages : [],
      },
      { upsert: true, returnDocument: "after" },
    );
    // Send back the saved thread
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

/**
 * DELETE /api/chats/:threadId
 * Deletes one chat thread from MongoDB when the user clicks the delete icon.
 */
router.delete("/:threadId", async (req, res) => {
  try {
    await ChatThreadModel.findOneAndDelete({ threadId: req.params.threadId });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to delete chat" });
  }
});

export default router;
