const Admin = require("../models/Admin");
const { verifyAdminToken } = require("../utils/adminToken");

// The only way into an admin API. The account is re-read on every request, so
// disabling it or logging out takes effect immediately.
const adminAuth = async (req, res, next) => {
  const header = req.headers.authorization || "";
  try {
    if (!header.startsWith("Bearer ")) throw new Error("No token");
    const { id, v } = verifyAdminToken(header.slice(7));
    const admin = await Admin.findById(id);
    if (!admin || !admin.active || admin.tokenVersion !== v) throw new Error("Session no longer valid");
    req.admin = admin;
    req.user = { id: String(admin._id) };
    next();
  } catch (error) {
    res.status(401).json({ message: "Admin sign-in required" });
  }
};

module.exports = adminAuth;
