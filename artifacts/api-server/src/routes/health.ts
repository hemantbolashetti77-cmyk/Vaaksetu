import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";
import { isMongoConnected } from "../lib/mongodb";

const router: IRouter = Router();

// Health-check endpoint used by the browser/monitoring to verify the API and MongoDB connection
router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json({
    ...data,
    database: "mongodb",
    mongodb: isMongoConnected() ? "connected" : "disconnected",
  });
});

export default router;
