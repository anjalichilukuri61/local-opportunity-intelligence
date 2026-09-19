const User      = require('../models/User');
const bcrypt    = require('bcryptjs');
const jwt       = require('jsonwebtoken');
const crypto    = require('crypto');
const sendEmail = require('../utils/sendEmail');
const { welcomeEmail } = require('../utils/emailTemplates');

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });

// ── Helper: build safe user object (always includes skills/interests) ──
const safeUser = (user) => ({
  _id:               user._id,
  name:              user.name,
  email:             user.email,
  role:              user.role,
  bio:               user.bio               || '',
  phone:             user.phone             || '',
  preferredLocation: user.preferredLocation || '',
  experienceLevel:   user.experienceLevel   || '',
  interests:         Array.isArray(user.interests) ? user.interests : [],
  skills:            Array.isArray(user.skills)    ? user.skills    : [],
});

// ── REGISTER ──────────────────────────────────────────────────
exports.registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const userExists = await User.findOne({ email });
    if (userExists)
      return res.status(400).json({ message: 'User already exists' });

    const salt           = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name, email,
      password: hashedPassword,
      interests: [],
      skills: [],
    });

    // Send welcome email (non-blocking)
    sendEmail({
      email:   user.email,
      subject: `Welcome to OpportunityHub, ${user.name}! 🎯`,
      html:    welcomeEmail(user.name),
      message: `Welcome to OpportunityHub!`,
    }).catch((err) => console.error('Welcome email failed:', err.message));

    res.status(201).json({
      ...safeUser(user),
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── LOGIN ─────────────────────────────────────────────────────
exports.loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user)
      return res.status(400).json({ message: 'Invalid email or password' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.status(400).json({ message: 'Invalid email or password' });

    res.json({
      ...safeUser(user),
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── GET PROFILE ───────────────────────────────────────────────
exports.getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(safeUser(user));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── UPDATE PROFILE ────────────────────────────────────────────
exports.updateUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.name  = req.body.name  || user.name;
    user.email = req.body.email || user.email;

    if (req.body.bio               !== undefined) user.bio               = req.body.bio;
    if (req.body.phone             !== undefined) user.phone             = req.body.phone;
    if (req.body.preferredLocation !== undefined) user.preferredLocation = req.body.preferredLocation;
    if (req.body.experienceLevel   !== undefined) user.experienceLevel   = req.body.experienceLevel;

    // Arrays — update only if provided and valid
    if (req.body.interests !== undefined)
      user.interests = Array.isArray(req.body.interests) ? req.body.interests : [];
    if (req.body.skills !== undefined)
      user.skills = Array.isArray(req.body.skills) ? req.body.skills : [];

    const updated = await user.save();

    console.log(`✅ Profile updated for ${updated.email}:`,
      'skills:', updated.skills,
      'interests:', updated.interests);

    res.json(safeUser(updated));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── CHANGE PASSWORD ───────────────────────────────────────────
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Current password is incorrect' });

    const salt    = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();
    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── FORGOT PASSWORD ───────────────────────────────────────────
exports.forgotPassword = async (req, res) => {
  try {
    const user = await User.findOne({ email: req.body.email });
    if (!user) return res.status(404).json({ message: 'User not found' });

    const resetToken            = crypto.randomBytes(20).toString('hex');
    user.resetPasswordToken     = resetToken;
    user.resetPasswordExpire    = Date.now() + 15 * 60 * 1000;
    await user.save();

    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password/${resetToken}`;
    await sendEmail({
      email:   user.email,
      subject: 'Reset your OpportunityHub password',
      message: `Reset your password: ${resetUrl}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;padding:32px;">
        <h2 style="color:#6366f1;">Password Reset</h2>
        <p>Hi ${user.name}, click below to reset your password (expires in 15 min).</p>
        <a href="${resetUrl}" style="display:inline-block;background:#6366f1;color:white;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:700;margin:16px 0;">Reset Password</a>
        <p style="color:#9ca3af;font-size:12px;">If you didn't request this, ignore this email.</p>
      </div>`,
    });

    res.json({ message: 'Reset password email sent' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── RESET PASSWORD ────────────────────────────────────────────
exports.resetPassword = async (req, res) => {
  try {
    const user = await User.findOne({
      resetPasswordToken:  req.params.token,
      resetPasswordExpire: { $gt: Date.now() },
    });
    if (!user) return res.status(400).json({ message: 'Invalid or expired token' });

    const salt    = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(req.body.password, salt);
    user.resetPasswordToken  = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();
    res.json({ message: 'Password reset successful' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};