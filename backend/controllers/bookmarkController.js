const Bookmark = require("../models/Bookmark");
const Opportunity = require("../models/opportunity");
const { PUBLIC } = require("../utils/visibility");


// Save opportunity
exports.saveOpportunity = async (req, res) => {
    try {

        if (!(await Opportunity.exists({ _id: req.params.id, ...PUBLIC }))) {
            return res.status(404).json({ message: "Opportunity not found" });
        }

        const bookmark = await Bookmark.create({
            user: req.user.id,
            opportunity: req.params.id
        });

        res.status(201).json(bookmark);

    } catch (error) {

        res.status(500).json({ message: error.message });

    }
};


// Get saved opportunities
exports.getSavedOpportunities = async (req, res) => {
    try {

        const bookmarks = await Bookmark.find({
            user: req.user.id
        }).sort({ createdAt: 1, _id: 1 }).populate({ path: "opportunity", match: PUBLIC });

        // Posts that are no longer published come back empty and are left out
        res.json(bookmarks.filter((b) => b.opportunity));

    } catch (error) {

        res.status(500).json({ message: error.message });

    }
};


// Remove bookmark
exports.removeBookmark = async (req, res) => {
    try {

        await Bookmark.deleteMany({
            user: req.user.id,
            opportunity: req.params.id
        });

        res.json({ message: "Bookmark removed" });

    } catch (error) {

        res.status(500).json({ message: error.message });

    }
};