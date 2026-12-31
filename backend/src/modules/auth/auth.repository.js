const ns="namma_devanga_matrimony";

const accountColumns=`u.user_id,u.email,u.mobile,u.role,u.account_status,u.password_hash,
 u.email_verified_at,u.mobile_verified_at,u.email_verification_mode,u.mobile_verification_mode,
 p.matrimony_id,p.full_name,p.approval_status`;
export async function findAccount(db,email,role) {
  const {rows}=await db.query(`SELECT ${accountColumns}
    FROM ${ns}.users u LEFT JOIN ${ns}.member_profiles p ON p.user_id=u.user_id
    WHERE u.email=$1 AND u.role=$2`,[email,role]);
  return rows[0]??null;
}
export async function lockAccount(db,userId) {
  const {rows}=await db.query(`SELECT ${accountColumns}
    FROM ${ns}.users u LEFT JOIN ${ns}.member_profiles p ON p.user_id=u.user_id
    WHERE u.user_id=$1 FOR UPDATE OF u`,[userId]);
  return rows[0]??null;
}
export async function lockAdminMfa(db,userId) {
  const {rows}=await db.query(`SELECT encrypted_secret,last_counter FROM ${ns}.admin_mfa_credentials
    WHERE user_id=$1 FOR UPDATE`,[userId]);
  return rows[0]??null;
}
export async function consumeAdminCounter(db,userId,counter) {
  const {rowCount}=await db.query(`UPDATE ${ns}.admin_mfa_credentials
    SET last_counter=$2 WHERE user_id=$1 AND last_counter < $2`,[userId,counter]);
  return rowCount===1;
}
export async function createSession(db,{sessionId,userId,role,environment,ttlSeconds,mfaVerified=false}) {
  const {rows}=await db.query(`INSERT INTO ${ns}.auth_sessions
    (session_id,user_id,role_at_login,environment,mfa_verified_at,expires_at)
    VALUES ($1,$2,$3::varchar,$4,CASE WHEN $6::boolean AND $3::varchar='ADMIN' THEN clock_timestamp() ELSE NULL END,
      clock_timestamp()+$5::integer*interval '1 second')
    RETURNING session_id,expires_at`,[sessionId,userId,role,environment,ttlSeconds,mfaVerified]);
  return rows[0];
}
export async function recordLogin(db,userId) {
  await db.query(`UPDATE ${ns}.users SET last_login_at=clock_timestamp() WHERE user_id=$1`,[userId]);
}
export async function getSession(db,sessionId,lock=false) {
  const {rows}=await db.query(`SELECT s.session_id,s.user_id,s.role_at_login,s.environment,
    s.mfa_verified_at,s.expires_at,s.revoked_at,(s.expires_at<=clock_timestamp()) AS expired,
    u.email,u.mobile,u.role,u.account_status,u.email_verified_at,u.mobile_verified_at,
    u.email_verification_mode,u.mobile_verification_mode,
    p.matrimony_id,p.full_name,p.approval_status,
    (m.user_id IS NOT NULL) AS mfa_configured
    FROM ${ns}.auth_sessions s JOIN ${ns}.users u ON u.user_id=s.user_id
    LEFT JOIN ${ns}.member_profiles p ON p.user_id=u.user_id
    LEFT JOIN ${ns}.admin_mfa_credentials m ON m.user_id=u.user_id
    WHERE s.session_id=$1 ${lock?"FOR UPDATE OF s":""}`,[sessionId]);
  return rows[0]??null;
}
export async function insertRefreshToken(db,sessionId,hash) {
  await db.query(`INSERT INTO ${ns}.auth_refresh_tokens (session_id,token_hash) VALUES ($1,$2)`,[sessionId,hash]);
}
export async function findRefreshToken(db,hash) {
  const {rows}=await db.query(`SELECT session_id,used_at FROM ${ns}.auth_refresh_tokens WHERE token_hash=$1`,[hash]);
  return rows[0]??null;
}
export async function consumeRefreshToken(db,hash) {
  const {rowCount}=await db.query(`UPDATE ${ns}.auth_refresh_tokens SET used_at=clock_timestamp()
    WHERE token_hash=$1 AND used_at IS NULL`,[hash]);
  return rowCount===1;
}
export async function revokeSession(db,sessionId) {
  await db.query(`UPDATE ${ns}.auth_sessions SET revoked_at=clock_timestamp()
    WHERE session_id=$1 AND revoked_at IS NULL`,[sessionId]);
}
