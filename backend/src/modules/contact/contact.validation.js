import { z } from "zod";
import { AppError } from "../../utils/apiResponse.js";
import { normalizeEmail, normalizeMobile } from "../../utils/contact.js";

// A missing, null or blank optional email maps to SQL NULL. A supplied
// non-blank address must still be valid. Never manufacture an email.
const input = z.object({
  fullName:z.string().trim().min(2).max(100).refine(v=>!v.includes("\0")),
  email:z.string().max(254).nullish().transform(v=>normalizeEmail(v)||null)
    .pipe(z.union([z.email().max(254),z.null()])),
  mobile:z.string().max(20).transform(normalizeMobile).pipe(z.string().regex(/^\+91[6-9][0-9]{9}$/)),
  enquiryType:z.enum(["registration","biodata","profile","verification","login","technical","feedback","other"]),
  message:z.string().trim().min(10).max(1000).refine(v=>!v.includes("\0")),
  consent:z.literal(true)
}).strict();

const messages=Object.freeze({
  fullName:"Enter your full name (2 to 100 characters).",
  email:"Enter a valid email address or leave it blank.",
  mobile:"Enter a valid 10-digit Indian mobile number.",
  enquiryType:"Select an enquiry type.",
  message:"Enter a message between 10 and 1000 characters.",
  consent:"Please provide consent before sending your enquiry."
});

export function parseContactEnquiry(body){
  const result=input.safeParse(body);
  if(!result.success){
    const field=result.error.issues[0]?.path[0];
    throw new AppError(Object.hasOwn(messages,field)?messages[field]:"Please check the enquiry details and try again.",400,"INVALID_CONTACT_INPUT");
  }
  return result.data;
}
