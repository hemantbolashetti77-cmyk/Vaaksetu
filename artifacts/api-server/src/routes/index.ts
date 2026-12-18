import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import sessionsRouter from "./sessions";
import chatsRouter from "./chats";

// Combine all API feature routers under /api
const router: IRouter = Router();

router.use(healthRouter);             // GET /api/healthz
router.use("/auth", authRouter);      // POST /api/auth/login, /api/auth/register
router.use("/sessions", sessionsRouter); // Patient consultation records CRUD
router.use("/chats", chatsRouter);    // Chat conversation threads CRUD

export default router;
