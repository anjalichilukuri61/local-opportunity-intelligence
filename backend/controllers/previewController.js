// Reads a job link for the Submit form. Saves nothing and publishes nothing.
const safeFetch = require("../utils/safeFetch");
const { extractJob, extractMessage, FIELD_NAMES } = require("../utils/extractJob");
const { urlKey } = require("../utils/urlKey");
const { findDuplicates } = require("../utils/duplicates");
const extractionCache = require("../utils/extractionCache");

const LIMIT = 10;
const WINDOW_MS = 60 * 1000;
const recent = new Map(); // user id -> times of recent requests

const allowed = (userId) => {
  const now = Date.now();
  const times = (recent.get(userId) || []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= LIMIT) return false;
  recent.set(userId, [...times, now]);
  return true;
};

exports.previewOpportunity = async (req, res) => {
  try {
    const input = typeof req.body?.url === "string" ? req.body.url.trim().slice(0, 5000) : "";
    // The link may arrive on its own or inside a forwarded message
    const link = (input.match(/https?:\/\/[^\s<>"']+/i) || [])[0]?.replace(/[.,;:!?)\]*_~]+$/, "");
    if (!link) return res.status(400).json({ message: "Paste a link that starts with http:// or https://" });
    const url = safeFetch.publicUrl(link);
    if (!url || url.href.length > 2000) {
      return res.status(400).json({ message: "This link is not supported. Use a public http or https web address." });
    }
    if (!allowed(req.user.id)) {
      return res.status(429).json({ message: "Too many links at once. Wait a minute and try again." });
    }

    const message = input === link ? "" : input;
    let fields = {};
    let warnings = [];
    let linkStatus = "ok";

    try {
      const page = await safeFetch.fetchPage(url.href);
      ({ fields, warnings } = extractJob(page.html, page.finalUrl, message));
    } catch (error) {
      if (error.code === "unsafe") return res.status(400).json({ message: error.message });
      if (!(error instanceof safeFetch.FetchError)) console.error("Extraction error:", error.message);
      linkStatus = error.code || "unreadable";
      fields = extractMessage(message);
      warnings = [
        error instanceof safeFetch.FetchError ? error.message : "The page could not be read.",
        "Enter the details yourself. An admin will check the link.",
      ];
    }

    fields.sourceUrl = url.href;
    extractionCache.set(req.user.id, urlKey(url.href), { linkStatus, fields });

    res.json({
      fields,
      linkStatus,
      warnings,
      missing: FIELD_NAMES.filter((name) => !fields[name]),
      duplicates: await findDuplicates(fields, { viewerId: req.user.id }),
    });
  } catch (error) {
    console.error("Preview error:", error.message);
    res.status(500).json({ message: "Could not read the link. You can still enter the details yourself." });
  }
};
