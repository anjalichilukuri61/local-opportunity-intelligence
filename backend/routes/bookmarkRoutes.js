const express = require("express");
const router = express.Router();

const {
    saveOpportunity,
    getSavedOpportunities,
    removeBookmark
} = require("../controllers/bookmarkController");

const authMiddleware = require("../middleware/authMiddleware");


// Save opportunity
router.post("/:id", authMiddleware, saveOpportunity);


// View saved opportunities
router.get("/", authMiddleware, getSavedOpportunities);

// Remove bookmark
router.delete("/:id", authMiddleware, removeBookmark);

module.exports = router;