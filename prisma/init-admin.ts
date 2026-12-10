// Creates (or resets) only the admin account. Safe for production: never touches entries, holidays or employees.
// Usage: set DATABASE_URL, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, then: npm run db:init
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

(async () => {
  const email = process.env.SEED_ADMIN_EMAIL?.toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password || password.length < 8) throw new Error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (min 8 chars)");
  const p = new PrismaClient();
  const passwordHash = await bcrypt.hash(password, 10);
  await p.user.upsert({ where: { email }, update: { passwordHash, role: "ADMIN" }, create: { email, name: "Admin", role: "ADMIN", passwordHash } });
  console.log(`Admin ready: ${email}`);
  await p.$disconnect();
})();
