const Bookmark = require("../models/Bookmark");
const Application = require("../models/application");
const Opportunity = require("../models/opportunity");
const { PUBLIC } = require("../utils/visibility");

exports.getDashboard = async (req, res) => {
    try {

        const userId = req.user.id;

        // total saved opportunities
        const savedCount = await Bookmark.countDocuments({
            user: userId
        });

        // total applied opportunities
        const appliedCount = await Application.countDocuments({
            user: userId
        });

        // latest opportunities
        const latestOpportunities = await Opportunity.find(PUBLIC)
            .sort({ createdAt: -1 })
            .limit(5);

        res.json({
            savedOpportunities: savedCount,
            appliedOpportunities: appliedCount,
            latestOpportunities
        });

    } catch (error) {

        res.status(500).json({ message: error.message });

    }
};