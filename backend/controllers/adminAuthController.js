const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Admin = require("../models/Admin");
const limiter = require("../utils/loginLimiter");
const { signAdminToken } = require("../utils/adminToken");
const { adminProblems, hashPassword } = require("../utils/adminCredentials");

// Compared against when the email is unknown, so both cases take the same time
const DUMMY_HASH = bcrypt.hashSync("no-such-admin", 12);

const publicAdmin = (a) => ({
  _id: a._id, name: a.name, email: a.email, active: a.active,
  createdAt: a.createdAt, lastLoginAt: a.lastLoginAt,
});

const serverError = (res, error) => {
  console.error("Admin account error:", error.message);
  res.status(500).json({ message: "Something went wrong" });
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }
    const address = email.trim().toLowerCase();
    if (limiter.isBlocked(req.ip, address)) {
      return res.status(429).json({ message: "Too many failed attempts. Try again in 15 minutes." });
    }

    const admin = await Admin.findOne({ email: address }).select("+password");
    const matches = await bcrypt.compare(password, admin ? admin.password : DUMMY_HASH);
    if (!admin || !admin.active || !matches) {
      limiter.fail(req.ip, address);
      return res.status(401).json({ message: "Invalid email or password" });
    }

    limiter.succeed(req.ip, address);
    admin.lastLoginAt = new Date();
    await admin.save();
    res.json({ token: signAdminToken(admin), admin: publicAdmin(admin) });
  } catch (error) {
    serverError(res, error);
  }
};

exports.me = (req, res) => res.json(publicAdmin(req.admin));

exports.logout = async (req, res) => {
  try {
    await Admin.updateOne({ _id: req.admin._id }, { $inc: { tokenVersion: 1 } });
    res.json({ message: "Signed out" });
  } catch (error) {
    serverError(res, error);
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    const admin = await Admin.findById(req.admin._id).select("+password");
    if (typeof currentPassword !== "string" || !(await bcrypt.compare(currentPassword, admin.password))) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }
    const problems = adminProblems({ password: newPassword });
    if (problems.length) return res.status(400).json({ message: problems.join(". ") });

    admin.password = await hashPassword(newPassword);
    admin.tokenVersion += 1; // ends other sessions
    await admin.save();
    res.json({ message: "Password changed", token: signAdminToken(admin) });
  } catch (error) {
    serverError(res, error);
  }
};

exports.list = async (req, res) => {
  try {
    res.json((await Admin.find().sort({ createdAt: 1 })).map(publicAdmin));
  } catch (error) {
    serverError(res, error);
  }
};

exports.create = async (req, res) => {
  try {
    const { name = "", email = "", password } = req.body || {};
    const problems = adminProblems({ name, email, password });
    if (problems.length) return res.status(400).json({ message: problems.join(". ") });

    if (await Admin.exists({ email: email.trim().toLowerCase() })) {
      return res.status(409).json({ message: "An admin with that email already exists" });
    }
    const admin = await Admin.create({
      name, email, password: await hashPassword(password), createdBy: req.admin._id,
    });
    res.status(201).json(publicAdmin(admin));
  } catch (error) {
    serverError(res, error);
  }
};

// Disable or re-enable. Accounts are kept so past reviews still show who made them.
exports.setActive = async (req, res) => {
  try {
    const { active } = req.body || {};
    if (typeof active !== "boolean") return res.status(400).json({ message: "active must be true or false" });
    if (String(req.params.id) === String(req.admin._id)) {
      return res.status(400).json({ message: "You cannot disable your own account" });
    }
    const admin = mongoose.isValidObjectId(req.params.id)
      ? await Admin.findByIdAndUpdate(req.params.id, { active, $inc: { tokenVersion: 1 } }, { returnDocument: "after" })
      : null;
    if (!admin) return res.status(404).json({ message: "Admin not found" });
    res.json(publicAdmin(admin));
  } catch (error) {
    serverError(res, error);
  }
};
