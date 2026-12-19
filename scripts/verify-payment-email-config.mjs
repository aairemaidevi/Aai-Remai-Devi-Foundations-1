import fs from "node:fs";

const required = [
  "GMAIL_USER",
  "GMAIL_APP_PASSWORD",
  "SUPABASE_SERVICE_ROLE_KEY",
  "PAYMENT_CONFIRMATION_WEBHOOK_SECRET",
];

const envFiles = [".env.local", ".env"];
for (const envFile of envFiles) {
  if (!fs.existsSync(envFile)) continue;

  const lines = fs.readFileSync(envFile, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^"(.*)"$/, "$1");
    }
  }
}

const missing = required.filter((name) => {
  const value = process.env[name];
  return !value || value.includes("replace") || value.includes("your-");
});

if (missing.length > 0) {
  console.error(`Missing or placeholder payment email configuration: ${missing.join(", ")}`);
  process.exit(1);
}

console.log("Payment email environment configuration is complete.");
