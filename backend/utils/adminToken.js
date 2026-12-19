const crypto = require("crypto");
const jwt = require("jsonwebtoken");

// Admin tokens are signed with a different key from user tokens, so one can never
// be used as the other. ADMIN_JWT_SECRET is optional; otherwise the key is
// derived from JWT_SECRET, which needs no new setting on the server.
const secret = () => {
  if (process.env.ADMIN_JWT_SECRET) return process.env.ADMIN_JWT_SECRET;
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not set");
  return crypto.createHmac("sha256", process.env.JWT_SECRET).update("admin-session").digest("hex");
};

const signAdminToken = (admin) =>
  jwt.sign({ id: String(admin._id), v: admin.tokenVersion }, secret(), {
    audience: "admin",
    expiresIn: "8h",
  });

const verifyAdminToken = (token) =>
  jwt.verify(token, secret(), { audience: "admin", algorithms: ["HS256"] });

module.exports = { signAdminToken, verifyAdminToken };
