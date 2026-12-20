// Records that look like the same job: the same link, or the same title and company.
const Opportunity = require("../models/opportunity");
const { urlKey } = require("./urlKey");
const { PUBLIC } = require("./visibility");

const exact = (text) => new RegExp(`^\\s*${String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i");

// For a user (viewerId) only published posts and their own are reported.
// Without viewerId (an admin) every record is.
async function findDuplicates(opp, { viewerId } = {}) {
  const or = [];
  for (const link of [opp.sourceUrl, opp.applyUrl]) {
    const key = link && urlKey(link);
    if (key) or.push({ urlKey: key }, { applyUrl: link });
  }
  if (opp.title && opp.organization) or.push({ title: exact(opp.title), organization: exact(opp.organization) });
  if (!or.length) return [];

  const filters = [{ $or: or }];
  if (opp._id) filters.push({ _id: { $ne: opp._id } });
  if (viewerId) filters.push({ $or: [PUBLIC, { submittedBy: viewerId }] });

  const matches = await Opportunity.find({ $and: filters })
    .select("title organization status urlKey +submittedBy")
    .limit(5)
    .lean();

  const key = opp.sourceUrl && urlKey(opp.sourceUrl);
  return matches.map((m) => ({
    _id: m._id,
    title: m.title,
    organization: m.organization,
    status: m.status,
    sameLink: Boolean(key && m.urlKey === key),
    mine: Boolean(viewerId && String(m.submittedBy) === String(viewerId)),
  }));
}

module.exports = { findDuplicates };
