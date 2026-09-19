const Opportunity = require("../models/opportunity");

async function saveOpportunities(opportunities) {
  let saved = 0, skipped = 0;

  for (const opp of opportunities) {
    try {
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