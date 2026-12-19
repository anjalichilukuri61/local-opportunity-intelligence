// Creates the FIRST administrator:   npm run create-admin
// Recovers a lost password:          npm run create-admin -- --reset-password
// Asks for everything interactively, so no password is stored in a file or in
// your terminal history. Uses MONGO_URI from the environment or backend/.env.
const path = require("path");
const readline = require("readline");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });
const mongoose = require("mongoose");
const Admin = require("../models/Admin");
const { adminProblems, hashPassword } = require("../utils/adminCredentials");

const terminal = process.stdin.isTTY;
const rl = terminal ? readline.createInterface({ input: process.stdin, output: process.stdout }) : null;
const piped = terminal ? null : require("fs").readFileSync(0, "utf8").split(/\r?\n/);

const ask = (question, hidden = false) => {
  if (!terminal) return Promise.resolve(piped.shift() || "");
  return new Promise((resolve) => {
    const write = rl._writeToOutput;
    rl.question(question, (answer) => {
      rl._writeToOutput = write;
      if (hidden) process.stdout.write("\n");
      resolve(answer);
    });
    if (hidden) rl._writeToOutput = () => {}; // do not show what is typed
  });
};

(async () => {
  const reset = process.argv.includes("--reset-password");
  await mongoose.connect(process.env.MONGO_URI);
  const { host, name: database } = mongoose.connection;
  console.log(`\nDatabase: ${database} on ${host}`);
  if ((await ask("Make the change in this database? (yes/no) ")).trim().toLowerCase() !== "yes") {
    throw new Error("Cancelled. Nothing was changed.");
  }

  if (!reset && (await Admin.countDocuments())) {
    throw new Error("An admin already exists. Sign in at /admin/login and add others under Admin Accounts.");
  }

  const email = (await ask("Admin email: ")).trim().toLowerCase();
  const name = reset ? undefined : (await ask("Admin name: ")).trim();
  const password = await ask("Password (12+ characters, hidden): ", true);
  if ((await ask("Repeat password: ", true)) !== password) throw new Error("Passwords do not match");

  const problems = adminProblems({ name, email, password });
  if (problems.length) throw new Error(problems.join(". "));

  if (reset) {
    const admin = await Admin.findOneAndUpdate(
      { email },
      { password: await hashPassword(password), active: true, $inc: { tokenVersion: 1 } }
    );
    if (!admin) throw new Error("No admin with that email");
    console.log(`Password reset for ${email}`);
  } else {
    await Admin.create({ name, email, password: await hashPassword(password) });
    console.log(`Admin ${email} created. Sign in at /admin/login`);
  }
})()
  .catch((error) => { console.error(error.message); process.exitCode = 1; })
  .finally(async () => { rl?.close(); await mongoose.disconnect(); });
