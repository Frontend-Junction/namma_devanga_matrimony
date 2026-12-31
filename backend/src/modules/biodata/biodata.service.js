import { AppError } from "../../utils/apiResponse.js";
import { hashPassword } from "../../utils/password.js";
import { withTransaction } from "../../utils/transaction.js";
import { lockRegistrationProof, consumeRegistrationProof } from "../otp/registrationProof.js";
import { insertMemberAccount } from "../accounts/accounts.repository.js";
import { resolveMasters } from "./biodata.masters.js";
import { insertBiodata } from "./biodata.repository.js";

export async function registerBiodata({ pool, input, photos, token, nodeEnv }) {
  const passwordHash = await hashPassword(input.password);
  try {
    return await withTransaction(pool, async client => {
      // Same client, same transaction: current session locked, matched and consumed only on success.
      const proof = await lockRegistrationProof(client, {
        token, email: input.email, mobile: input.mobile, nodeEnv,
      });
      const resolved = await resolveMasters(client, input);
      const account = await insertMemberAccount(client, { proof, passwordHash });
      const profile = await insertBiodata(client, account.user_id, resolved, photos, input.primaryPhotoIndex, input.contactSharingConsent);
      await consumeRegistrationProof(client, proof.sessionId);
      return {
        matrimonyId: profile.matrimony_id,
        approvalStatus: profile.approval_status,
        submittedAt: profile.created_at,
      };
    });
  } catch (error) {
    if (error?.code === "23505" && error?.table === "users") {
      throw new AppError("An account already exists for the verified contact details.", 409, "ACCOUNT_ALREADY_EXISTS");
    }
    throw error;
  }
}
