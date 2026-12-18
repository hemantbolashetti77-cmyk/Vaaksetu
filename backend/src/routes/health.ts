// Express Router lets us group related API endpoints together
import { Router, type IRouter } from "express";
// Zod checks that our JSON response matches the expected shape
import { z } from "zod";
// Helper that tells us if MongoDB is currently connected
import { isMongoConnected } from "../lib/mongodb";

// Create a router for health-check endpoints
const router: IRouter = Router();

// Define the expected shape of the health check response
const HealthCheckResponse = z.object({
  status: z.string(),
});

// GET /api/healthz — Called by monitoring tools or the frontend to check if the API and DB are alive
router.get("/healthz", (_req, res) => {
  // Validate the status object using Zod
  const data = HealthCheckResponse.parse({ status: "ok" });

  // Send JSON back with database type and current MongoDB connection state
  res.json({
    ...data,
    database: "mongodb",
    mongodb: isMongoConnected() ? "connected" : "disconnected",
  });
});

export default router;
