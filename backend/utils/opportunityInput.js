// Validates the fields a person may type. Anything not listed here (status,
// reviewer, submitter...) is ignored, so it cannot be set through a request.
const Opportunity = require("../models/opportunity");
const { publicUrl } = require("./safeFetch");

const TEXT_LIMITS = {
  title: 200, organization: 200, location: 200,
  description: 5000, stipend: 100, eligibility: 1000, experience: 200,
};

class InputError extends Error {}

const cleanInput = (body = {}) => {
  const data = {};

  for (const [field, max] of Object.entries(TEXT_LIMITS)) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== "string") throw new InputError(`${field} must be text`);
    data[field] = body[field].trim().slice(0, max);
  }

  if (body.category !== undefined && body.category !== "") {
    if (!Opportunity.CATEGORIES.includes(body.category)) throw new InputError("Unknown category");
    data.category = body.category;
  }

  for (const [field, values] of [["workMode", Opportunity.WORK_MODES], ["jobType", Opportunity.JOB_TYPES]]) {
    if (body[field] === undefined) continue;
    if (body[field] !== "" && !values.includes(body[field])) throw new InputError(`Unknown ${field}`);
    data[field] = body[field];
  }

  if (body.deadline !== undefined && body.deadline !== "") {
    const deadline = new Date(body.deadline);
    if (typeof body.deadline !== "string" || Number.isNaN(deadline.getTime())) {
      throw new InputError("Deadline is not a valid date");
    }
    data.deadline = deadline;
  }

  if (body.skills !== undefined) {
    const list = Array.isArray(body.skills) ? body.skills : String(body.skills).split(",");
    data.skills = list.map((s) => String(s).trim().slice(0, 50)).filter(Boolean).slice(0, 30);
  }

  if (body.sourceUrl !== undefined && body.sourceUrl !== "") {
    const url = publicUrl(body.sourceUrl);
    if (!url || url.href.length > 2000) throw new InputError("Enter a valid public http or https link");
    data.sourceUrl = url.href;
  }

  if (body.applyUrl !== undefined) {
    const url = body.applyUrl === "" ? null : publicUrl(body.applyUrl);
    if (body.applyUrl !== "" && (!url || url.href.length > 2000)) {
      throw new InputError("Enter a valid public application link");
    }
    data.applyUrl = url ? url.href : "";
  }

  return data;
};

// What must be true before something is shown to everyone
const publishProblems = (opp) => {
  const problems = [];
  for (const field of ["title", "organization", "location", "category", "description"]) {
    if (!String(opp[field] || "").trim()) problems.push(`${field} is missing`);
  }
  if (!opp.deadline) problems.push("deadline is missing");
  else if (new Date(opp.deadline) < new Date()) problems.push("deadline has already passed");
  return problems;
};

module.exports = { cleanInput, publishProblems, InputError };
