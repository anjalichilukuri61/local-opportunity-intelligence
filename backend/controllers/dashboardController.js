const Bookmark = require("../models/Bookmark");
const Application = require("../models/application");
const Opportunity = require("../models/opportunity");
const { PUBLIC } = require("../utils/visibility");

exports.getDashboard = async (req, res) => {
    try {

        const userId = req.user.id;

        const [savedCount, appliedCount, latestOpportunities] = await Promise.all([
            // total saved opportunities
            Bookmark.countDocuments({ user: userId }),
            // total applied opportunities
            Application.countDocuments({ user: userId }),
            // latest opportunities
            Opportunity.find(PUBLIC).sort({ createdAt: -1, _id: -1 }).limit(5),
        ]);

        res.json({
            savedOpportunities: savedCount,
            appliedOpportunities: appliedCount,
            latestOpportunities
        });

    } catch (error) {

        res.status(500).json({ message: error.message });

    }
};