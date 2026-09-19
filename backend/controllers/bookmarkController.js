const Bookmark = require("../models/Bookmark");


// Save opportunity
exports.saveOpportunity = async (req, res) => {
    try {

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
        }).populate("opportunity");

        res.json(bookmarks);

    } catch (error) {

        res.status(500).json({ message: error.message });

    }
};


// Remove bookmark
exports.removeBookmark = async (req, res) => {
    try {

        await Bookmark.findOneAndDelete({
            user: req.user.id,
            opportunity: req.params.id
        });

        res.json({ message: "Bookmark removed" });

    } catch (error) {

        res.status(500).json({ message: error.message });

    }
};