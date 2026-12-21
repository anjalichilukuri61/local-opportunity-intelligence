const mongoose = require("mongoose");
const { urlKey } = require("../utils/urlKey");

const CATEGORIES = ["Job", "Internship", "Scholarship", "Training", "Event"];
const STATUSES = ["PENDING", "APPROVED", "REJECTED", "DUPLICATE"];
const WORK_MODES = ["Remote", "Hybrid", "On-site"];
const JOB_TYPES = ["Full-time", "Internship", "Part-time", "Contract"];

// A submission may be incomplete while it waits for review; a published one may not.
function requiredWhenPublished() {
  return this.status === "APPROVED";
}

const userRef = { type: mongoose.Schema.Types.ObjectId, ref: "User", select: false };

const opportunitySchema = new mongoose.Schema(
  {
    title:        { type: String, required: requiredWhenPublished },
    organization: { type: String, required: requiredWhenPublished },
    location:     { type: String, required: requiredWhenPublished },
    coordinates: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: [0, 0],
      },
    },

    category:    { type: String, enum: CATEGORIES, required: requiredWhenPublished },
    description: { type: String, required: requiredWhenPublished },
    deadline:    { type: Date,   required: requiredWhenPublished },

    stipend:     { type: String, default: "" },
    skills:      { type: [String], default: [] },
    eligibility: { type: String, default: "" },

    // Optional details; older records simply do not have them
    workMode:    { type: String, enum: ["", ...WORK_MODES], default: "" },
    jobType:     { type: String, enum: ["", ...JOB_TYPES], default: "" },
    experience:  { type: String, default: "" },
    applyUrl:    { type: String, default: "" },
    // What was read from the link before the person edited it (admin only)
    extraction:  { type: mongoose.Schema.Types.Mixed, select: false },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    sourceUrl: { type: String, default: null },
    urlKey:    { type: String, index: true },
    source:    { type: String, default: "manual" },

    // Approval workflow. Defaults to APPROVED so older records are never hidden;
    // user submissions always set PENDING explicitly.
    status:          { type: String, enum: STATUSES, default: "APPROVED", index: true },
    submittedBy:     userRef,
    submittedAt:     { type: Date },
    reviewedBy:      { type: mongoose.Schema.Types.ObjectId, ref: "Admin", select: false },
    reviewedAt:      { type: Date, select: false },
    rejectionReason: { type: String, select: false },
    duplicateOf:     { type: mongoose.Schema.Types.ObjectId, ref: "Opportunity", select: false },
  },
  {
    timestamps: true,
  }
);
opportunitySchema.index({ coordinates: "2dsphere" });
opportunitySchema.index({ createdAt: -1, _id: -1 }); // newest first, used by every list
opportunitySchema.index({ deadline: 1 });   // Closing Soon and Trending

opportunitySchema.pre("validate", function () {
  if (this.isModified("sourceUrl")) this.urlKey = urlKey(this.sourceUrl);
});

const Opportunity =
  mongoose.models.Opportunity ||
  mongoose.model("Opportunity", opportunitySchema);

Opportunity.CATEGORIES = CATEGORIES;
Opportunity.STATUSES = STATUSES;
Opportunity.WORK_MODES = WORK_MODES;
Opportunity.JOB_TYPES = JOB_TYPES;

module.exports = Opportunity;
