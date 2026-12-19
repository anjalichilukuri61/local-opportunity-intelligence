const Opportunity = require("../models/opportunity");
const { urlKey } = require("./urlKey");

// Safe to run on every start: only fills in fields that are missing.
async function migrateStatus() {
  const { modifiedCount } = await Opportunity.updateMany(
    { status: { $exists: false } },
    { $set: { status: "APPROVED" } },
    { timestamps: false }
  );

  const missingKey = await Opportunity.find({
    urlKey: { $exists: false },
    sourceUrl: { $type: "string" },
  }).select("sourceUrl").lean();

  const updates = missingKey
    .map((doc) => ({ doc, key: urlKey(doc.sourceUrl) }))
    .filter(({ key }) => key)
    .map(({ doc, key }) => ({
      updateOne: { filter: { _id: doc._id }, update: { $set: { urlKey: key } }, timestamps: false },
    }));
  if (updates.length) await Opportunity.bulkWrite(updates);

  if (modifiedCount) console.log(`Marked ${modifiedCount} existing opportunities as APPROVED`);
}

module.exports = migrateStatus;
