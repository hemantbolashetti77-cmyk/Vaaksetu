import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

// Create the main Express web server instance
const app: Express = express();

// Log each incoming HTTP request and response status without noisy headers
app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
// Allow cross-origin requests from the React frontend
app.use(cors());
// Parse incoming JSON request bodies (e.g., patient records, chat messages, login data)
app.use(express.json());
// Parse URL-encoded form submissions if sent
app.use(express.urlencoded({ extended: true }));

// Mount all API endpoints under the /api prefix (e.g., /api/sessions, /api/chats, /api/auth)
app.use("/api", router);

export default app;
