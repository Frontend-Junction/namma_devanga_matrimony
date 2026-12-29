import { Router } from "express";
import { createSession, getSessionStatus, sendOtp, verifyOtp } from "./otp.controller.js";

const router = Router();
router.post("/session", createSession);
router.get("/session", getSessionStatus);
router.post("/send", sendOtp);
router.post("/verify", verifyOtp);
export default router;
