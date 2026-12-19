const Application  = require("../models/application");
const Opportunity  = require("../models/opportunity");
const User         = require("../models/User");
const { PUBLIC }   = require("../utils/visibility");
const sendEmail    = require("../utils/sendEmail");
const { applicationConfirmationEmail } = require("../utils/emailTemplates");

// ── Apply for opportunity ─────────────────────────────────────
exports.applyForOpportunity = async (req, res) => {
  try {
    if (!(await Opportunity.exists({ _id: req.params.id, ...PUBLIC })))
      return res.status(404).json({ message: "Opportunity not found" });

    // Check if already applied
    const existing = await Application.findOne({
      user:        req.user.id,
      opportunity: req.params.id,
    });
    if (existing)
      return res.status(400).json({ message: "You have already applied for this opportunity" });

    const application = await Application.create({
      user:        req.user.id,
      opportunity: req.params.id,
    });

    // Send confirmation email (non-blocking)
    try {
      const [user, opportunity] = await Promise.all([
        User.findById(req.user.id),
        Opportunity.findById(req.params.id),
      ]);

      if (user && opportunity) {
        sendEmail({
          email:   user.email,
          subject: `✅ Application Registered: ${opportunity.title}`,
          html:    applicationConfirmationEmail(user.name, opportunity),
          message: `Hi ${user.name}, your application for "${opportunity.title}" at ${opportunity.organization || opportunity.company} has been registered on OpportunityHub.`,
        }).catch((err) => console.error("Application email failed:", err.message));
      }
    } catch (emailErr) {
      console.error("Email lookup error:", emailErr.message);
    }

    res.status(201).json(application);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── Get my applications ───────────────────────────────────────
exports.getMyApplications = async (req, res) => {
  try {
    const applications = await Application.find({ user: req.user.id })
      .populate({ path: "opportunity", match: PUBLIC })
      .sort({ createdAt: -1 });
    res.json(applications.filter((a) => a.opportunity));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};