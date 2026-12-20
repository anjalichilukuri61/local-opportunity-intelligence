// Rule-based extraction of job details. A field that cannot be found stays empty.
const cheerio = require("cheerio");
const { publicUrl } = require("./safeFetch");

const FIELD_NAMES = [
  "title", "organization", "description", "skills", "location", "workMode", "jobType",
  "stipend", "experience", "eligibility", "deadline", "applyUrl",
];

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const CLOSED = /no longer (accepting applications|available|active|open)|(position|job|role|vacancy) (has been |is )?(filled|closed|expired)|applications? (are |is |have )?(now )?closed|this (job|posting|listing) (has )?expired/i;

const clean = (value) => String(value ?? "").replace(/[ \t\u00a0]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
const list = (value) => (Array.isArray(value) ? value : value ? [value] : []);

// HTML fragment to plain text, keeping line breaks
const toText = (html) => {
  const $ = cheerio.load(String(html || ""));
  $("script, style, noscript, svg").remove();
  $("br").replaceWith("\n");
  $("p, li, div, h1, h2, h3, h4, h5, h6, tr, dt, dd, section").append("\n");
  return clean($.root().text());
};

// Only dates with no doubt about which number is the month (YYYY-MM-DD, 25 Dec 2026, Dec 25, 2026)
const toDate = (value) => {
  const text = String(value || "").trim();
  let y, m, d, match;
  if ((match = text.match(/^(\d{4})-(\d{2})-(\d{2})/))) [, y, m, d] = match.map(Number);
  else if ((match = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?[ -]([A-Za-z]{3,9})\.?,?[ -](\d{4})\b/))) {
    [d, m, y] = [Number(match[1]), MONTHS.indexOf(match[2].slice(0, 3).toLowerCase()) + 1, Number(match[3])];
  } else if ((match = text.match(/\b([A-Za-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})\b/))) {
    [m, d, y] = [MONTHS.indexOf(match[1].slice(0, 3).toLowerCase()) + 1, Number(match[2]), Number(match[3])];
  }
  if (!y || !m || !d || m > 12 || d > 31) return "";
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

const workModeOf = (text) =>
  /\bhybrid\b/i.test(text) ? "Hybrid"
    : /\bremote\b|work from home|\bwfh\b/i.test(text) ? "Remote"
      : /\bon-?site\b|work from office/i.test(text) ? "On-site" : "";

const jobTypeOf = (text) =>
  /\bintern(ship)?\b|\bINTERN\b/i.test(text) ? "Internship"
    : /part[ _-]?time/i.test(text) ? "Part-time"
      : /contract|temporary|freelance/i.test(text) ? "Contract"
        : /full[ _-]?time/i.test(text) ? "Full-time" : "";

// "Company: Acme" style lines, as used in job pages and forwarded messages
const LABELS = [
  ["title",        "job title|role|position|hiring for|designation"],
  ["organization", "company( name)?|organi[sz]ation"],
  ["location",     "(job )?location|venue"],
  ["skills",       "(required |key )?skills( required)?"],
  ["workMode",     "work mode|mode of work"],
  ["jobType",      "job type|employment type"],
  ["stipend",      "salary|stipend|ctc|package|pay"],
  ["experience",   "experience( required)?|exp"],
  ["eligibility",  "qualifications?|eligibility|education|batch"],
  ["deadline",     "(application )?deadline|last date( to apply)?|apply (by|before)"],
  ["applyUrl",     "apply( here| now| link| at)?|application link|registration link"],
];

function fromLabels(text) {
  const found = {};
  for (const raw of String(text || "").split("\n")) {
    // drop bullets, emoji and WhatsApp *bold* marks
    const line = raw.replace(/[*_~]/g, "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
    if (!line || line.length > 500) continue;
    for (const [field, names] of LABELS) {
      const match = !found[field] && line.match(new RegExp(`^(?:${names})\\s*(?::|\\s[-–—]\\s)\\s*(.+)$`, "i"));
      if (!match) continue;
      const value = match[match.length - 1].trim();
      if (field === "deadline") found.deadline = toDate(value);
      else if (field === "workMode") found.workMode = workModeOf(value);
      else if (field === "jobType") found.jobType = jobTypeOf(value);
      else if (field === "applyUrl") {
        const link = value.match(/https?:\/\/\S+/);
        if (link && publicUrl(link[0])) found.applyUrl = link[0];
      } else found[field] = value;
    }
  }
  return found;
}

// The schema.org JobPosting block that many career sites include
function findJobPosting($) {
  const queue = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      queue.push(JSON.parse($(el).text()));
    } catch { /* one bad block does not spoil the others */ }
  });
  for (let i = 0; i < queue.length && i < 500; i += 1) {
    const node = queue[i];
    if (Array.isArray(node)) queue.push(...node);
    else if (node && typeof node === "object") {
      if (list(node["@type"]).includes("JobPosting")) return node;
      queue.push(...list(node["@graph"]), ...list(node.mainEntity));
    }
  }
  return null;
}

const nameOf = (value) => (typeof value === "string" ? value : value?.name || "");

const textOf = (value) =>
  list(value)
    .map((v) => (typeof v === "string" ? toText(v) : v?.monthsOfExperience
      ? `${v.monthsOfExperience} months`
      : v?.credentialCategory || v?.name || v?.description || ""))
    .filter(Boolean)
    .join(", ");

const salaryOf = (salary) => {
  if (!salary) return "";
  if (typeof salary !== "object") return String(salary);
  const value = salary.value ?? salary;
  const amount = typeof value === "object"
    ? [value.minValue, value.maxValue].filter((v) => v != null && v !== "").join(" - ") || value.value
    : value;
  if (!amount || amount === "0") return "";
  const unit = String(value.unitText || "").toLowerCase();
  return [salary.currency, amount, unit && `per ${unit}`].filter(Boolean).join(" ");
};

const placeOf = (job) =>
  [...new Set(list(job.jobLocation).map((place) => {
    const a = place?.address || place;
    if (typeof a === "string") return a;
    return [a?.addressLocality, a?.addressRegion, nameOf(a?.addressCountry)].filter(Boolean).join(", ");
  }).filter(Boolean))].join(" / ");

function fromJobPosting(job) {
  const remote = list(job.jobLocationType).includes("TELECOMMUTE");
  return {
    title: toText(job.title),
    organization: nameOf(job.hiringOrganization),
    description: toText(job.description),
    skills: textOf(job.skills),
    location: placeOf(job) || (remote ? "Remote" : ""),
    workMode: remote ? "Remote" : "",
    jobType: jobTypeOf(list(job.employmentType).join(" ")),
    stipend: salaryOf(job.baseSalary),
    experience: textOf(job.experienceRequirements),
    eligibility: textOf(job.educationRequirements) || textOf(job.qualifications),
    deadline: toDate(job.validThrough),
  };
}

const merge = (...sources) => {
  const fields = {};
  for (const name of FIELD_NAMES) {
    const value = sources.map((s) => clean(s?.[name])).find(Boolean);
    if (value) fields[name] = value;
  }
  return fields;
};

// Adds what can be told from the title and location alone
const finish = (fields, isPosting) => {
  const hint = `${fields.title || ""} ${fields.location || ""}`;
  if (!fields.workMode && workModeOf(hint)) fields.workMode = workModeOf(hint);
  if (!fields.jobType && jobTypeOf(fields.title || "")) fields.jobType = jobTypeOf(fields.title);
  if (fields.jobType === "Internship") fields.category = "Internship";
  else if (isPosting || fields.jobType) fields.category = "Job";
  return fields;
};

function extractJob(html, pageUrl, message = "") {
  const $ = cheerio.load(html);
  const posting = findJobPosting($);
  const meta = (name) => $(`meta[property="${name}"], meta[name="${name}"]`).first().attr("content") || "";

  let applyUrl = "";
  $("a[href]").each((_, el) => {
    if (applyUrl || !/^(apply|apply now|apply for this (job|position|role)|apply here)$/i.test(clean($(el).text()))) return;
    try {
      const href = new URL($(el).attr("href"), pageUrl).href;
      if (publicUrl(href) && href.split("#")[0] !== pageUrl.split("#")[0]) applyUrl = href;
    } catch { /* not a usable link */ }
  });

  const pageTitle = clean(meta("og:title") || $("h1").first().text() || $("title").first().text());
  const summary = clean(meta("og:description") || meta("description"));
  $("nav, header, footer, aside, form").remove();
  const bodyText = toText($("body").html());

  const fields = finish(merge(
    posting ? fromJobPosting(posting) : null,
    fromLabels(message),
    fromLabels(bodyText),
    { title: pageTitle, description: summary, applyUrl },
  ), Boolean(posting));

  const warnings = [];
  if (!posting) warnings.push("This page has no structured job information, so check every field carefully.");
  if (fields.deadline && new Date(`${fields.deadline}T23:59:59`) < new Date()) {
    warnings.push("The deadline found on this page has already passed.");
  }
  if (CLOSED.test(bodyText)) warnings.push("The page seems to say this job is closed. Please check before posting.");

  return { fields, warnings };
}

// Used when the page cannot be read but the pasted message has details
const extractMessage = (message) => finish(merge(fromLabels(message)), false);

module.exports = { extractJob, extractMessage, toDate, FIELD_NAMES, CLOSED };
