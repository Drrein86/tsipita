/**
 * Creates (or resets the password of) an admin user, from a terminal that has
 * the production DATABASE_URL. The password is typed in, never passed on the
 * command line, so it doesn't end up in shell history.
 *
 *   npm run admin:create -- --email owner@example.com --name "שם" --role OWNER
 *
 * Roles: OWNER, MANAGER, STAFF. An existing email gets the new password and
 * role, and all of its sessions are signed out.
 */
import { createInterface } from "node:readline";
import { Writable } from "node:stream";

import { PrismaClient, type AdminRole } from "@prisma/client";

import { hashPassword, passwordProblem } from "../src/lib/auth/password";
import { EMAIL_PATTERN } from "../src/lib/validation";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : undefined;
}

function askHidden(question: string): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, _encoding, callback) {
      if (!muted) process.stdout.write(chunk);
      callback();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
    muted = true;
  });
}

const email = arg("email")?.trim().toLowerCase();
const name = arg("name")?.trim() || "מנהל";
const role = (arg("role") ?? "OWNER").toUpperCase() as AdminRole;

if (!email || !EMAIL_PATTERN.test(email)) {
  console.error("Usage: npm run admin:create -- --email <email> [--name <name>] [--role OWNER|MANAGER|STAFF]");
  process.exit(1);
}
if (!["OWNER", "MANAGER", "STAFF"].includes(role)) {
  console.error(`Unknown role "${role}". Use OWNER, MANAGER or STAFF.`);
  process.exit(1);
}

const password = await askHidden("Password: ");
const problem = passwordProblem(password);
if (problem) {
  console.error(problem);
  process.exit(1);
}
if ((await askHidden("Repeat password: ")) !== password) {
  console.error("The passwords do not match.");
  process.exit(1);
}

const prisma = new PrismaClient();
try {
  const passwordHash = await hashPassword(password);
  const user = await prisma.adminUser.upsert({
    where: { email },
    update: { passwordHash, role, isActive: true },
    create: { email, name, role, passwordHash },
  });
  await prisma.adminSession.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  await prisma.auditLog.create({
    data: { actorEmail: "cli", action: "user.cli_upsert", entityType: "AdminUser", entityId: user.id, details: { role } },
  });
  console.log(`Saved ${email} as ${role}.`);
} finally {
  await prisma.$disconnect();
}
