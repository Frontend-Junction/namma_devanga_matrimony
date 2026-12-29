// Internal helper only. Call within the same transaction as the Biodata insert.
// The database defaults role to MEMBER; callers cannot select ADMIN or account status.
export async function insertMemberAccount(client, { proof, passwordHash }) {
  const { rows } = await client.query(
    `INSERT INTO namma_devanga_matrimony.users (
      email, mobile, password_hash, email_verified_at, mobile_verified_at,
      email_verification_mode, mobile_verification_mode
    ) VALUES ($1,$2,$3,$4,$5,$6,$7)
    RETURNING user_id, email, mobile, role, account_status, created_at`,
    [proof.email, proof.mobile, passwordHash, proof.emailVerifiedAt, proof.mobileVerifiedAt,
      proof.emailVerificationMode, proof.mobileVerificationMode],
  );
  return rows[0];
}
