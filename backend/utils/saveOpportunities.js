const Opportunity = require("../models/opportunity");
const { urlKey } = require("./urlKey");

async function saveOpportunities(opportunities) {
  let saved = 0, skipped = 0;

  for (const opp of opportunities) {
    try {
      const key = urlKey(opp.sourceUrl);
      // Never overwrite or re-publish something a user submitted or an admin handled
      const handled = await Opportunity.exists({
        $and: [
          { $or: [{ sourceUrl: opp.sourceUrl }, ...(key ? [{ urlKey: key }] : [])] },
          { $or: [{ reviewedBy: { $exists: true } }, { submittedBy: { $exists: true } }] },
        ],
      });
      if (handled) { skipped++; continue; }

      await Opportunity.findOneAndUpdate(
        { sourceUrl: opp.sourceUrl },
        {
          title:        opp.title,
          description:  opp.description,
          organization: opp.organization,
          category:     opp.category,
          location:     opp.location,
          deadline:     opp.deadline,
          sourceUrl:    opp.sourceUrl,
          ...(key ? { urlKey: key } : {}),
          source:       opp.source,
          coordinates: {
            type: "Point",
            coordinates: [opp.longitude || 0, opp.latitude || 0],
          },
        },
        { upsert: true, returnDocument: "after" }
      );
      saved++;
    } catch (err) {
      skipped++;
    }
  }

  console.log(`✅ Saved: ${saved} | Skipped: ${skipped}`);
}

module.exports = saveOpportunities;