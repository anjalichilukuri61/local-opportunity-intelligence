// Admin-only actions. Every route using this file checks the admin role first.
const mongoose = require("mongoose");
const Opportunity = require("../models/opportunity");
const Application = require("../models/application");
const Bookmark = require("../models/Bookmark");
const User = require("../models/User");
require("../models/Admin"); // reviewedBy refers to admin accounts
const safeFetch = require("../utils/safeFetch");
const { CLOSED } = require("../utils/extractJob");
const { findDuplicates } = require("../utils/duplicates");
const { PUBLIC } = require("../utils/visibility");
const { cleanInput, publishProblems, InputError } = require("../utils/opportunityInput");

const REVIEW_FIELDS = "+submittedBy +reviewedBy +reviewedAt +rejectionReason +duplicateOf +extraction";

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const viewFilter = (view) => ({
  all:        {},
  pending:    { status: "PENDING" },
  approved:   { ...PUBLIC },
  rejected:   { status: "REJECTED" },
  duplicates: { status: "DUPLICATE" },
  expired:    { ...PUBLIC, deadline: { $lt: new Date() } },
}[view]);

const withDetails = (query) =>
  query
    .select(REVIEW_FIELDS)
    .populate("submittedBy", "name email")
    .populate("reviewedBy", "name email")
    .populate("duplicateOf", "title organization sourceUrl status");

const fail = (res, error) => {
  if (error instanceof InputError) return res.status(400).json({ message: error.message });
  console.error("Admin error:", error.message);
  res.status(500).json({ message: "Something went wrong" });
};

// Loads the opportunity named in the URL, or answers 404
const load = async (req, res) => {
  const opp = mongoose.isValidObjectId(req.params.id)
    ? await Opportunity.findById(req.params.id).select(REVIEW_FIELDS)
    : null;
  if (!opp) res.status(404).json({ message: "Opportunity not found" });
  return opp;
};

exports.getStats = async (req, res) => {
  try {
    const views = ["all", "pending", "approved", "rejected", "duplicates", "expired"];
    const counts = await Promise.all(views.map((v) => Opportunity.countDocuments(viewFilter(v))));
    res.json(Object.fromEntries(views.map((v, i) => [v === "all" ? "total" : v, counts[i]])));
  } catch (error) {
    fail(res, error);
  }
};

exports.list = async (req, res) => {
  try {
    const view = String(req.query.view || "pending");
    const base = viewFilter(view);
    if (!base) return res.status(400).json({ message: "Unknown view" });

    const filters = [base];
    const search = String(req.query.search || "").trim();
    if (search) {
      const match = new RegExp(escapeRegex(search), "i");
      filters.push({ $or: [{ title: match }, { organization: match }, { location: match }, { sourceUrl: match }] });
    }
    const category = String(req.query.category || "");
    if (category) filters.push({ category });

    const query = { $and: filters };
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = 10;

    const [opportunities, total] = await Promise.all([
      withDetails(Opportunity.find(query))
        .sort(view === "pending" ? { submittedAt: 1, createdAt: 1 } : { updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Opportunity.countDocuments(query),
    ]);

    res.json({ opportunities, total, page, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    fail(res, error);
  }
};

// Opens the links from the server to help the admin. It cannot prove a job is genuine.
const checkLink = async (link) => {
  if (!link) return null;
  try {
    const { html, finalUrl } = await safeFetch.fetchPage(link);
    const visible = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ");
    return CLOSED.test(visible)
      ? { status: "closed", message: "The page loads but seems to say the job is closed.", finalUrl }
      : { status: "ok", message: "The page loads. Read it to confirm the job is real and still open.", finalUrl };
  } catch (error) {
    return { status: error.code || "unreadable", message: error.message };
  }
};

exports.verify = async (req, res) => {
  try {
    const opp = await load(req, res);
    if (!opp) return;
    const [source, apply, duplicates] = await Promise.all([
      checkLink(opp.sourceUrl), checkLink(opp.applyUrl), findDuplicates(opp),
    ]);
    res.json({ source, apply, duplicates });
  } catch (error) {
    fail(res, error);
  }
};

exports.getApplications = async (req, res) => {
  try {
    const opp = await load(req, res);
    if (!opp) return;
    res.json(await Application.find({ opportunity: opp._id }).populate("user", "name email").sort({ createdAt: -1 }));
  } catch (error) {
    fail(res, error);
  }
};

exports.update = async (req, res) => {
  try {
    const opp = await load(req, res);
    if (!opp) return;

    const data = cleanInput(req.body);
    opp.set(data);

    if (!["PENDING", "REJECTED", "DUPLICATE"].includes(opp.status)) {
      // An expired post can still be corrected, but not emptied
      const problems = publishProblems(opp).filter((p) => p !== "deadline has already passed");
      if (problems.length) return res.status(400).json({ message: `A published opportunity needs: ${problems.join(", ")}` });
    }

    // Marks the record as handled by a person, so the automatic fetcher leaves it alone
    opp.reviewedBy = req.user.id;
    opp.reviewedAt = new Date();
    await opp.save({ validateModifiedOnly: true });
    res.json(await withDetails(Opportunity.findById(opp._id)));
  } catch (error) {
    fail(res, error);
  }
};

// Changes status only if nobody else changed it in the meantime
const setStatus = async (req, res, opp, status, extra = {}, unset = {}) => {
  const updated = await Opportunity.findOneAndUpdate(
    { _id: opp._id, status: opp.status },
    {
      $set: { status, reviewedBy: req.user.id, reviewedAt: new Date(), ...extra },
      ...(Object.keys(unset).length ? { $unset: unset } : {}),
    },
    { returnDocument: "after" }
  );
  if (!updated) return res.status(409).json({ message: "This item was just changed by someone else. Refresh and try again." });
  res.json(await withDetails(Opportunity.findById(opp._id)));
};

exports.approve = async (req, res) => {
  try {
    const opp = await load(req, res);
    if (!opp) return;

    if (opp.status === "APPROVED") return res.status(409).json({ message: "Already approved" });
    // An admin who also has a normal account may not approve what that account sent in
    const submitter = opp.submittedBy && await User.findById(opp.submittedBy).select("email");
    if (submitter && submitter.email.trim().toLowerCase() === req.admin.email) {
      return res.status(403).json({ message: "You cannot approve your own submission. Ask another admin." });
    }

    const problems = publishProblems(opp);
    // A submission is checked against its source, so it cannot be approved without one
    if (!opp.sourceUrl) problems.unshift("link is missing");
    if (problems.length) {
      return res.status(400).json({ message: `Edit the details first: ${problems.join(", ")}` });
    }

    if (opp.urlKey && await Opportunity.exists({ ...PUBLIC, urlKey: opp.urlKey, _id: { $ne: opp._id } })) {
      return res.status(409).json({ message: "This link is already published. Mark this one as a duplicate." });
    }

    await setStatus(req, res, opp, "APPROVED", {}, { rejectionReason: 1, duplicateOf: 1 });
  } catch (error) {
    fail(res, error);
  }
};

// Also used to take down an opportunity that was approved earlier
exports.reject = async (req, res) => {
  try {
    const reason = String(req.body?.reason || "").trim().slice(0, 500);
    if (!reason) return res.status(400).json({ message: "A rejection reason is required" });
    const opp = await load(req, res);
    if (!opp) return;
    await setStatus(req, res, opp, "REJECTED", { rejectionReason: reason }, { duplicateOf: 1 });
  } catch (error) {
    fail(res, error);
  }
};

exports.markDuplicate = async (req, res) => {
  try {
    const opp = await load(req, res);
    if (!opp) return;

    const originalId = req.body?.duplicateOf;
    if (originalId) {
      const valid = mongoose.isValidObjectId(originalId) &&
        String(originalId) !== String(opp._id) &&
        await Opportunity.exists({ _id: originalId, status: { $ne: "DUPLICATE" } });
      if (!valid) return res.status(400).json({ message: "The original ID does not match another opportunity" });
    }

    await setStatus(req, res, opp, "DUPLICATE", originalId ? { duplicateOf: originalId } : {}, { rejectionReason: 1 });
  } catch (error) {
    fail(res, error);
  }
};

exports.remove = async (req, res) => {
  try {
    const opp = await load(req, res);
    if (!opp) return;

    // The daily fetcher would import a deleted post again; rejecting keeps it hidden
    if (!["manual", "user"].includes(opp.source)) {
      return res.status(400).json({ message: "Imported posts come back if deleted. Reject it instead to keep it hidden." });
    }

    await Promise.all([
      Bookmark.deleteMany({ opportunity: opp._id }),
      Application.deleteMany({ opportunity: opp._id }),
      opp.deleteOne(),
    ]);
    res.json({ message: "Opportunity deleted" });
  } catch (error) {
    fail(res, error);
  }
};
