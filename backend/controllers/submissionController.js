const Opportunity = require("../models/opportunity");
const { cleanInput, InputError } = require("../utils/opportunityInput");
const { urlKey } = require("../utils/urlKey");
const extractionCache = require("../utils/extractionCache");

const MAX_PENDING_PER_USER = 20;

// ── A user shares a link: always saved for review, never published ──
exports.submitOpportunity = async (req, res) => {
  try {
    const data = cleanInput(req.body);
    if (!data.sourceUrl) return res.status(400).json({ message: "A job or internship link is required" });

    const userId = req.user.id;
    const key = urlKey(data.sourceUrl);
    const sameLink = { $or: [{ urlKey: key }, { sourceUrl: data.sourceUrl }] };

    if (await Opportunity.exists({ ...sameLink, submittedBy: userId })) {
      return res.status(409).json({ message: "You have already submitted this link" });
    }
    if (await Opportunity.countDocuments({ submittedBy: userId, status: "PENDING" }) >= MAX_PENDING_PER_USER) {
      return res.status(429).json({ message: "You have too many submissions awaiting review. Please try again later." });
    }

    const original = await Opportunity.findOne({ ...sameLink, status: { $in: ["APPROVED", "PENDING"] } });

    const created = await Opportunity.create({
      ...data,
      source: "user",
      status: original ? "DUPLICATE" : "PENDING",
      duplicateOf: original?._id,
      submittedBy: userId,
      submittedAt: new Date(),
      createdBy: userId,
      extraction: extractionCache.get(userId, key),
    });

    res.status(201).json({
      _id: created._id,
      status: created.status,
      message: original
        ? "This link has already been shared, so it was recorded as a duplicate."
        : "Your opportunity has been submitted successfully and is waiting for admin approval.",
    });
  } catch (error) {
    if (error instanceof InputError) return res.status(400).json({ message: error.message });
    console.error("Submission error:", error.message);
    res.status(500).json({ message: "Could not submit the opportunity" });
  }
};

// ── A user can follow only their own submissions ──
exports.getMySubmissions = async (req, res) => {
  try {
    const list = await Opportunity.find({ submittedBy: req.user.id })
      .select("title sourceUrl status submittedAt +rejectionReason")
      .sort({ submittedAt: -1 })
      .limit(50);
    res.json(list);
  } catch (error) {
    res.status(500).json({ message: "Could not load your submissions" });
  }
};
