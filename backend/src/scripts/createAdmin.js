/**
 * Bootstrap the first admin account.
 *
 * Usage:
 *   node src/scripts/createAdmin.js <email> <password>
 * or set ADMIN_EMAIL / ADMIN_PASSWORD in backend/.env and run without arguments.
 *
 * Credentials are never hard-coded; the password is hashed by the Admin
 * model's pre-save hook (bcrypt).
 */
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const mongoose = require("mongoose");
const Admin = require("../models/Admin");

const MIN_PASSWORD_LENGTH = 12;

const email = String(process.argv[2] || process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const password = String(process.argv[3] || process.env.ADMIN_PASSWORD || "");

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function run() {
  if (!process.env.MONGO_URI) fail("MONGO_URI is not set (backend/.env).");
  if (!email || !password) {
    fail("Usage: node src/scripts/createAdmin.js <email> <password>  (or set ADMIN_EMAIL / ADMIN_PASSWORD)");
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    fail(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }

  await mongoose.connect(process.env.MONGO_URI);

  const existing = await Admin.findOne({ email });
  if (existing) {
    console.log(`Admin already exists: ${email}. Use scripts/changeAdminPassword.js to rotate the password.`);
    return;
  }

  const admin = await Admin.create({ email, password });
  console.log(`Admin created: ${admin.email} (${admin._id})`);
}

run()
  .catch((err) => {
    console.error("Failed to create admin:", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
