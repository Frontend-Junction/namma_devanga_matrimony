import { z } from "zod";
import { normalizeEmail, normalizeMobile } from "../../utils/contact.js";

const channel = z.enum(["email", "mobile"]);
const email = z.string().max(254).transform(normalizeEmail).pipe(z.string().email().max(254));
const mobile = z.string().max(20).transform(normalizeMobile).pipe(z.string().regex(/^\+91[6-9][0-9]{9}$/, "Enter a valid Indian mobile number."));

export const sendOtpSchema = z.discriminatedUnion("channel", [
  z.object({ channel: z.literal("email"), destination: email }).strict(),
  z.object({ channel: z.literal("mobile"), destination: mobile }).strict(),
]);

export const verifyOtpSchema = z.object({
  channel,
  otp: z.string().regex(/^\d{6}$/, "Enter the 6-digit verification code."),
}).strict();
