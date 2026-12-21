const Opportunity = require("../models/opportunity");
const { urlKey } = require("./urlKey");

async function saveOpportunities(opportunities) {
  let saved = 0, skipped = 0;

  // The same link twice in one batch: the later one wins, as it did when saved one by one
  const byLink = new Map();
  for (const opp of opportunities) {
    if (opp?.sourceUrl) byLink.set(opp.sourceUrl, opp);
    else skipped++;
  }
  const posts = [...byLink.values()].map((opp) => ({ opp, key: urlKey(opp.sourceUrl) }));

  try {
    // Never overwrite or re-publish something a user submitted or an admin handled
    const links = posts.map(({ opp }) => opp.sourceUrl);
    const keys = posts.map(({ key }) => key).filter(Boolean);
    const handledDocs = links.length
      ? await Opportunity.find({
          $and: [
            { $or: [{ sourceUrl: { $in: links } }, { urlKey: { $in: keys } }] },
            { $or: [{ reviewedBy: { $exists: true } }, { submittedBy: { $exists: true } }] },
          ],
        }).select("sourceUrl urlKey").lean()
      : [];
    const handledLinks = new Set(handledDocs.map((doc) => doc.sourceUrl));
    const handledKeys = new Set(handledDocs.map((doc) => doc.urlKey).filter(Boolean));

    const writes = [];
    for (const { opp, key } of posts) {
      if (handledLinks.has(opp.sourceUrl) || (key && handledKeys.has(key))) { skipped++; continue; }
      writes.push({
        updateOne: {
          filter: { sourceUrl: opp.sourceUrl },
          update: {
            $set: {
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
          },
          upsert: true,
        },
      });
    }

    if (writes.length) {
      try {
        await Opportunity.bulkWrite(writes, { ordered: false });
        saved += writes.length;
      } catch (err) {
        // Some were rejected (for example by validation); count the rest as saved
        const failed = err.writeErrors?.length ?? writes.length;
        saved += writes.length - failed;
        skipped += failed;
      }
    }
  } catch (err) {
    skipped += posts.length;
  }

  console.log(`✅ Saved: ${saved} | Skipped: ${skipped}`);
}

module.exports = saveOpportunities;
