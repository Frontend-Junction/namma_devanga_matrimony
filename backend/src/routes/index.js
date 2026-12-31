import { Router } from "express";
import { checkDatabaseConnection } from "../config/database.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";

import mastersRoutes from "../modules/masters/masters.routes.js";
import otpRoutes from "../modules/otp/otp.routes.js";
import biodataRoutes from "../modules/biodata/biodata.routes.js";
import authRoutes from "../modules/auth/auth.routes.js";
import adminRoutes from "../modules/admin/admin.routes.js";
import adminCreationRoutes from "../modules/admin/adminCreation.routes.js";
import memberRoutes from "../modules/members/member.routes.js";
import paymentRoutes from "../modules/payments/payment.routes.js";

import { adminRouter as operationsAdminRoutes, memberRouter as membershipLifecycleRoutes } from "../modules/operations/operations.routes.js";

import {publicContactRouter,adminContactRouter} from "../modules/contact/contact.routes.js";

const router = Router();

router.get("/", (req, res) => {
  return sendSuccess(res, {
    message: "Welcome to Namma Devanga Matrimony API.",
    data: {
      service: "namma-devanga-matrimony",
      version: "v1",
    },
  });
});

// Liveness: checks the Express server independently of PostgreSQL.
router.get("/health", (req, res) => {
  return sendSuccess(res, {
    message: "Namma Devanga Matrimony API is running.",
    data: {
      status: "UP",
      timestamp: new Date().toISOString(),
    },
  });
});

// Readiness: checks PostgreSQL connection and community schema access.
router.get("/health/database", async (req, res) => {
  try {
    await checkDatabaseConnection();

    return sendSuccess(res, {
      message: "PostgreSQL connection is ready.",
      data: {
        database: "UP",
      },
    });
  } catch (error) {
    console.error("Database readiness check failed:", error?.code ?? "UNAVAILABLE");

    return sendError(res, {
      status: 503,
      message: "Database is currently unavailable or not configured.",
      code: "DATABASE_UNAVAILABLE",
    });
  }
});

router.use("/contact", publicContactRouter);
router.use("/admin/enquiries",adminContactRouter);
router.use("/masters", mastersRoutes);
router.use("/otp", otpRoutes);
router.use("/biodata", biodataRoutes);
router.use("/auth", authRoutes);
router.use("/members/membership/lifecycle", membershipLifecycleRoutes);
router.use("/members", memberRoutes);
router.use("/payments",paymentRoutes);
router.use("/admin/operations", operationsAdminRoutes);
router.use("/admin", adminCreationRoutes);
router.use("/admin", adminRoutes);

export default router;
