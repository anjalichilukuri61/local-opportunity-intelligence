const mongoose = require("mongoose");

// Administrator accounts live in their own collection. Nothing in the normal
// sign-up or profile routes can create or change them.
const adminSchema = new mongoose.Schema(
  {
    name:  { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    password: { type: String, required: true, select: false }, // bcrypt hash only
    active: { type: Boolean, default: true },
    // Raising this signs the admin out everywhere (logout, password change, disable)
    tokenVersion: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin" },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Admin || mongoose.model("Admin", adminSchema);
