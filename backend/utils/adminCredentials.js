const bcrypt = require("bcryptjs");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Returns a list of problems; empty means the details are acceptable
const adminProblems = ({ name, email, password }) => {
  const problems = [];
  if (name !== undefined && (typeof name !== "string" || !name.trim())) problems.push("Name is required");
  if (email !== undefined && (typeof email !== "string" || !EMAIL.test(email.trim()))) problems.push("Enter a valid email address");
  if (typeof password !== "string" || password.length < 12) problems.push("Password must be at least 12 characters");
  else if (Buffer.byteLength(password) > 72) problems.push("Password is too long (72 bytes at most)");
  return problems;
};

const hashPassword = (password) => bcrypt.hash(password, 12);

module.exports = { adminProblems, hashPassword };
