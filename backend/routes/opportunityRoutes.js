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

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");



// Admin creates opportunity
router.post("/", authMiddleware, roleMiddleware("admin"), createOpportunity);


// All users can view opportunities
router.get("/", getOpportunities);


// Filter by location
router.get("/location/:location", getOpportunitiesByLocation);


// Admin delete
router.delete("/:id", authMiddleware, roleMiddleware("admin"), deleteOpportunity);

router.post("/save/:id", authMiddleware, saveOpportunity);

router.get("/saved", authMiddleware, getSavedOpportunities);
router.get("/type/:type", getOpportunitiesByType);
router.get("/search", searchOpportunities);
router.get("/nearby", getNearbyOpportunities);
router.get("/trending", getTrendingOpportunities);
router.get("/closing-soon", getClosingSoonOpportunities);
router.get("/recommended", authMiddleware, getRecommendedOpportunities);
module.exports = router;