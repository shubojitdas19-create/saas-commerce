import "dotenv/config";
import crypto from "crypto";
import * as bcrypt from "bcryptjs";
import { db } from "../lib/db";
import { users } from "@repo/db";
import { eq } from "drizzle-orm";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const password = process.argv[3];
  const name = process.argv[4]?.trim() || "Master Control";

  if (!email || !password) {
    console.error(
      "Usage: npx tsx src/scripts/create-super-admin.ts <email> <password> [name]"
    );
    process.exit(1);
  }

  if (password.length < 12) {
    console.error("Error: Password must be at least 12 characters long.");
    process.exit(1);
  }

  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(password, salt);

  const existing = await db.query.users.findFirst({
    where: eq(users.email, email),
  });

  if (existing) {
    await db
      .update(users)
      .set({
        name,
        passwordHash,
        role: "super_admin",
        storeId: null,
      })
      .where(eq(users.id, existing.id));
    console.log(`Updated existing user '${email}' to super_admin.`);
  } else {
    await db.insert(users).values({
      id: crypto.randomUUID(),
      storeId: null,
      name,
      email,
      passwordHash,
      role: "super_admin",
    });
    console.log(`Created new super_admin user '${email}'.`);
  }

  console.log("\nOptional .env variables for extra lockdown:");
  console.log(`SUPER_ADMIN_ALLOWED_EMAILS=${email}`);
  console.log(`SUPER_ADMIN_2FA_ENABLED=true`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to create super admin:", err);
  process.exit(1);
});
