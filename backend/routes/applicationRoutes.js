const express = require("express");
const router = express.Router();

const {
    applyForOpportunity,
    getMyApplications
} = require("../controllers/applicationController");

const authMiddleware = require("../middleware/authMiddleware");


// Apply
router.post("/apply/:id", authMiddleware, applyForOpportunity);


// My applications
router.get("/my-applications", authMiddleware, getMyApplications);

module.exports = router;