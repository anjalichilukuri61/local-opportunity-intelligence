// Which opportunities the main application may show.
// Written as "not hidden" so records created before approval existed stay visible.
const HIDDEN_STATUSES = ["PENDING", "REJECTED", "DUPLICATE"];
const PUBLIC = Object.freeze({ status: { $nin: HIDDEN_STATUSES } });

module.exports = { PUBLIC, HIDDEN_STATUSES };
