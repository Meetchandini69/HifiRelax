/**
 * Set a user's password directly in the database (PBKDF2 format).
 *
 *   pnpm --filter @workspace/api-server run set-password -- user@example.com 'new-password'
 *
 * Use this if a user with an old bcrypt hash cannot log in on the Workers free
 * plan (error 1102 "Worker exceeded resource limits").
 */
import { pool } from "@workspace/db";
import { hashPassword } from "./lib/password";

const [email, password] = process.argv.slice(2).filter((arg) => arg !== "--");

if (!email || !password || password.length < 8) {
  console.error("Usage: set-password <email> <new-password (8+ chars)>");
  process.exit(1);
}

try {
  const r = await pool.query(
    "UPDATE ec_users SET password_hash=$1 WHERE email=$2 RETURNING id",
    [await hashPassword(password), email],
  );
  if (r.rowCount === 0) {
    console.error(`No user with email ${email}`);
    process.exitCode = 1;
  } else {
    console.log(`Password updated for ${email}`);
  }
} finally {
  await pool.end();
}
