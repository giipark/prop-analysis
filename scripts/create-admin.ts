import { emitKeypressEvents } from "node:readline";
import { eq } from "drizzle-orm";
import { auth } from "@/modules/auth/server";
import { getDb } from "@/modules/database/client";
import { user } from "@/modules/database/schema/auth";

function argument(name: string): string | null {
  const index = process.argv.indexOf(`--${name}`);
  const value = index >= 0 ? process.argv[index + 1] : undefined;
  return value?.trim() || null;
}

async function readMaskedLine(prompt: string): Promise<string> {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) {
    throw new Error("Administrator password must be entered from an interactive terminal.");
  }

  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdout.write(prompt);

  return new Promise((resolve, reject) => {
    let value = "";

    function cleanup() {
      process.stdin.off("keypress", onKeypress);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write("\n");
    }

    function onKeypress(character: string, key: { name?: string; ctrl?: boolean }) {
      if (key.ctrl && key.name === "c") {
        cleanup();
        reject(new Error("Administrator creation cancelled."));
        return;
      }
      if (key.name === "return" || key.name === "enter") {
        cleanup();
        resolve(value);
        return;
      }
      if (key.name === "backspace") {
        if (value.length > 0) {
          value = value.slice(0, -1);
          process.stdout.write("\b \b");
        }
        return;
      }
      if (character && !key.ctrl) {
        value += character;
        process.stdout.write("*");
      }
    }

    process.stdin.on("keypress", onKeypress);
  });
}

async function main() {
  const email = argument("email");
  const name = argument("name");
  if (!email || !name) {
    throw new Error("Usage: npm run admin:create -- --email <email> --name <name>");
  }

  const existingUser = await getDb().select({ id: user.id }).from(user).limit(1);
  if (existingUser.length > 0) {
    throw new Error("An administrator already exists. Refusing to create another user.");
  }

  const password = await readMaskedLine("Password: ");
  const confirmation = await readMaskedLine("Confirm password: ");
  if (password !== confirmation) {
    throw new Error("Passwords do not match.");
  }
  if (password.length < 12) {
    throw new Error("Password must contain at least 12 characters.");
  }

  const duplicateEmail = await getDb().select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  if (duplicateEmail.length > 0) {
    throw new Error("An administrator already exists. Refusing to create another user.");
  }

  await auth.api.createUser({
    body: { email, name, password, role: "admin" },
  });
  process.stdout.write("Administrator created.\n");
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    const message = error instanceof Error ? error.message : "Administrator creation failed.";
    process.stderr.write(`${message}\n`);
    process.exit(1);
  },
);
