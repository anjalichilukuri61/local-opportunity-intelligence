const Opportunity = require("../models/opportunity");
const User = require("../models/User");
const Application = require("../models/application");
const Bookmark = require("../models/Bookmark");

// ── Create opportunity ────────────────────────────────────────
exports.createOpportunity = async (req, res) => {
  try {
    const {
      title, description, location, category,
      organization, deadline, latitude, longitude,
    } = req.body;

    const opportunity = await Opportunity.create({
      title, description, location, category, organization, deadline,
      coordinates: {
        type: "Point",
        coordinates: [parseFloat(longitude) || 0, parseFloat(latitude) || 0],
      },
      createdBy: req.user.id,
    });

    res.status(201).json(opportunity);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── Get all opportunities (paginated) ────────────────────────
exports.getOpportunities = async (req, res) => {
  try {
    const page  = parseInt(req.query.page)  || 1;
    const limit = parseInt(req.query.limit) || 12;
    const skip  = (page - 1) * limit;

    const opportunities = await Opportunity.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Opportunity.countDocuments();

    res.json({
      total,
      page,
      totalPages: Math.ceil(total / limit),
      opportunities,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── Get by location (text match) ─────────────────────────────
exports.getOpportunitiesByLocation = async (req, res) => {
  try {
    const page  = parseInt(req.query.page)  || 1;
    const limit = parseInt(req.query.limit) || 12;
    const skip  = (page - 1) * limit;

    const query = {
      location: { $regex: req.params.location || req.query.location, $options: "i" },
    };

    const opportunities = await Opportunity.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Opportunity.countDocuments(query);

    res.json({ total, page, totalPages: Math.ceil(total / limit), opportunities });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── Get by type/category ──────────────────────────────────────
exports.getOpportunitiesByType = async (req, res) => {
  try {
    const page  = parseInt(req.query.page)  || 1;
    const limit = parseInt(req.query.limit) || 12;
    const skip  = (page - 1) * limit;

    const typeValue = req.params.type || req.query.type;
    const query = {
      $or: [
        { category: { $regex: typeValue, $options: "i" } },
        { type:     { $regex: typeValue, $options: "i" } },
      ],
    };

    const opportunities = await Opportunity.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Opportunity.countDocuments(query);

    res.json({ total, page, totalPages: Math.ceil(total / limit), opportunities });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── Search opportunities ──────────────────────────────────────
exports.searchOpportunities = async (req, res) => {
  try {
    const page    = parseInt(req.query.page)  || 1;
    const limit   = parseInt(req.query.limit) || 12;
    const skip    = (page - 1) * limit;
    const keyword = req.query.keyword || req.params.keyword || "";

    const query = {
      $or: [
        { title:        { $regex: keyword, $options: "i" } },
        { description:  { $regex: keyword, $options: "i" } },
        { organization: { $regex: keyword, $options: "i" } },
        { location:     { $regex: keyword, $options: "i" } },
      ],
    };

    const opportunities = await Opportunity.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Opportunity.countDocuments(query);

    res.json({ total, page, totalPages: Math.ceil(total / limit), opportunities });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── Delete opportunity ────────────────────────────────────────
exports.deleteOpportunity = async (req, res) => {
  try {
    const opportunity = await Opportunity.findById(req.params.id);
    if (!opportunity) return res.status(404).json({ message: "Opportunity not found" });
    await opportunity.deleteOne();
    res.json({ message: "Opportunity deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── Save opportunity (bookmark) ───────────────────────────────
exports.saveOpportunity = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const opportunityId = req.params.id;
    if (user.savedOpportunities.includes(opportunityId)) {
      return res.status(400).json({ message: "Opportunity already saved" });
    }
    user.savedOpportunities.push(opportunityId);
    await user.save();
    res.json({ message: "Opportunity saved successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── Get saved opportunities ───────────────────────────────────
exports.getSavedOpportunities = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate("savedOpportunities");
    res.json(user.savedOpportunities);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── Get nearby opportunities (radius in km) ───────────────────
exports.getNearbyOpportunities = async (req, res) => {
  try {
    const { lat, lng, radius = 1000 } = req.query;

    if (!lat || !lng) {
      return res.status(400).json({ message: "lat and lng are required" });
    }

    const radiusInMeters = parseFloat(radius) * 1000;

    const opportunities = await Opportunity.find({
      coordinates: {
        $near: {
          $geometry: {
            type: "Point",
            coordinates: [parseFloat(lng), parseFloat(lat)],
          },
          $maxDistance: radiusInMeters,
        },
      },
    }).limit(100);

    res.json(opportunities);
  } catch (err) {
    console.error("Nearby error:", err.message);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ── Get trending opportunities ────────────────────────────────
exports.getTrendingOpportunities = async (req, res) => {
  try {
    const opportunities = await Opportunity.find();
    const popularityData = await Promise.all(
      opportunities.map(async (opp) => {
        const applicationCount = await Application.countDocuments({ opportunity: opp._id });
        const bookmarkCount    = await Bookmark.countDocuments({ opportunity: opp._id });
        return { opportunity: opp, score: applicationCount + bookmarkCount };
      })
    );
    popularityData.sort((a, b) => b.score - a.score);
    const topN = parseInt(req.query.limit) || 5;
    const trending = popularityData.slice(0, topN).map((item) => item.opportunity);
    res.json(trending);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── Get recommended opportunities ────────────────────────────
exports.getRecommendedOpportunities = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const { lat, lng, radius = 1000 } = req.query;
    const userInterests = user.interests || [];
    const userSkills    = user.skills    || [];
    const userLocation  = user.preferredLocation || "";

    // Category map: user interest → DB category value
    const categoryMap = {
      job:        "Job",
      internship: "Internship",
      hackathon:  "Event",
      event:      "Event",
      workshop:   "Training",
    };

    // Build base query
    let query = {};

    // Filter by GPS radius if coords provided
    if (lat && lng) {
      query.coordinates = {
        $near: {
          $geometry: {
            type: "Point",
            coordinates: [parseFloat(lng), parseFloat(lat)],
          },
          $maxDistance: parseFloat(radius) * 1000,
        },
      };
    }

    // Filter by user interests → categories
    if (userInterests.length > 0) {
      const categories = [...new Set(
        userInterests.map((i) => categoryMap[i.toLowerCase()]).filter(Boolean)
      )];
      if (categories.length > 0) {
        query.category = { $in: categories };
      }
    }

    let opportunities = await Opportunity.find(query)
      .sort({ createdAt: -1 })
      .limit(50);

    // Fallback: if no results, return recent opportunities
    if (opportunities.length === 0) {
      const fallbackQuery = lat && lng ? {
        coordinates: {
          $near: {
            $geometry: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] },
            $maxDistance: parseFloat(radius) * 1000,
          },
        },
      } : {};
      opportunities = await Opportunity.find(fallbackQuery)
        .sort({ createdAt: -1 })
        .limit(20);
    }

    // Score each opportunity
    const scored = await Promise.all(
      opportunities.map(async (opp) => {
        const appCount = await Application.countDocuments({ opportunity: opp._id });
        const bkmCount = await Bookmark.countDocuments({ opportunity: opp._id });
        let score = appCount + bkmCount;

        // +10 if preferred location matches
        if (userLocation && opp.location?.toLowerCase().includes(userLocation.toLowerCase())) {
          score += 10;
        }

        // +3 per skill keyword match in title/description
        userSkills.forEach((skill) => {
          if (new RegExp(skill, "i").test(opp.title) ||
              new RegExp(skill, "i").test(opp.description)) {
            score += 3;
          }
        });

        // +5 if category matches interest
        const matchedCategories = userInterests.map((i) => categoryMap[i.toLowerCase()]).filter(Boolean);
        if (matchedCategories.includes(opp.category)) score += 5;

        return { opportunity: opp, score };
      })
    );

    scored.sort((a, b) => b.score - a.score);

    const topN = parseInt(req.query.limit) || 6;
    res.json(scored.slice(0, topN).map((item) => item.opportunity));
  } catch (error) {
    console.error("Recommendations error:", error.message);
    res.status(500).json({ message: "Failed to fetch recommendations" });
  }
};