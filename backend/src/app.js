import express from "express";
import cors from "cors";
import helmet from "helmet";

import { env } from "./config/environment.js";
import apiRoutes from "./routes/index.js";
import paymentWebhookRoutes from "./modules/payments/payment.webhook.js";
import {
  notFoundHandler,
  errorHandler,
} from "./middleware/error.middleware.js";

const app = express();

app.disable("x-powered-by");

app.use(
  helmet(
    env.NODE_ENV === "production"
      ? {}
      : { strictTransportSecurity: false },
  ),
);

// Prevent caching of API responses, including future member data.
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

// Permit browser access from the configured React frontend.
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  }),
);

// Cashfree must receive verified raw bytes BEFORE general JSON parsing.
app.use("/api/v1/payments/webhooks/cashfree", paymentWebhookRoutes);

// Profile photos will use a separate multipart upload handler later.
app.use(express.json({ limit: "1mb" }));

app.use("/api/v1", apiRoutes);

// Keep these handlers after all API routes.
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
