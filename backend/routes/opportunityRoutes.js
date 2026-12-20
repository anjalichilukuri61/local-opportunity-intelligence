const express = require("express");
const router = express.Router();

const {
  createOpportunity,
  getOpportunities,
  getOpportunitiesByLocation,
  getOpportunitiesByType,
  searchOpportunities,
  deleteOpportunity,
  saveOpportunity,
  getSavedOpportunities,
  getNearbyOpportunities,
  getTrendingOpportunities,
  getRecommendedOpportunities,
  getClosingSoonOpportunities,
} = require("../controllers/opportunityController");

const { submitOpportunity, getMySubmissions } = require("../controllers/submissionController");

const { previewOpportunity } = require("../controllers/previewController");

const authMiddleware = require("../middleware/authMiddleware");
const adminAuth = require("../middleware/adminAuth");



// Admin creates opportunity
router.post("/", adminAuth, createOpportunity);


// Any signed-in user can suggest one; it stays hidden until approved
router.post("/submit", authMiddleware, submitOpportunity);
router.get("/my-submissions", authMiddleware, getMySubmissions);
// Reads a job link and returns the details for the form; nothing is saved
router.post("/preview", authMiddleware, previewOpportunity);


// All users can view opportunities
router.get("/", getOpportunities);


// Filter by location
router.get("/location/:location", getOpportunitiesByLocation);


// Admin delete
router.delete("/:id", adminAuth, deleteOpportunity);

router.post("/save/:id", authMiddleware, saveOpportunity);

router.get("/saved", authMiddleware, getSavedOpportunities);
router.get("/type/:type", getOpportunitiesByType);
router.get("/search", searchOpportunities);
router.get("/nearby", getNearbyOpportunities);
router.get("/trending", getTrendingOpportunities);
router.get("/closing-soon", getClosingSoonOpportunities);
router.get("/recommended", authMiddleware, getRecommendedOpportunities);
module.exports = router;