import { Router, type IRouter } from "express";
import { syncDateNotifications } from "../lib/automation";
import { requireAuth } from "../middleware/auth";
import { NotificationModel } from "../models/Notification";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  try {
    await syncDateNotifications(req.currentUser!);
    const notifications = await NotificationModel.find({ recipientId: req.currentUser!._id })
      .sort({ isRead: 1, createdAt: -1 })
      .limit(50);

    const unreadCount = await NotificationModel.countDocuments({
      recipientId: req.currentUser!._id,
      isRead: false,
    });

    res.json({ notifications, unreadCount });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load notifications" });
  }
});

router.patch("/:id/read", async (req, res) => {
  try {
    const isRead = req.body?.isRead !== undefined ? Boolean(req.body.isRead) : true;
    const updated = await NotificationModel.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.currentUser!._id },
      { $set: { isRead } },
      { returnDocument: "after" },
    );
    if (!updated) {
      res.status(404).json({ error: "Notification not found" });
      return;
    }
    res.json({ notification: updated });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update notification" });
  }
});

router.patch("/read-all", async (req, res) => {
  try {
    await NotificationModel.updateMany(
      { recipientId: req.currentUser!._id, isRead: false },
      { $set: { isRead: true } },
    );
    res.json({ message: "All notifications marked as read." });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to mark all notifications as read" });
  }
});

export default router;
