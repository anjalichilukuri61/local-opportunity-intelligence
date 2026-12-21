const Opportunity = require("../models/opportunity");
const User = require("../models/User");
const Application = require("../models/application");
const Bookmark = require("../models/Bookmark");
const { PUBLIC } = require("../utils/visibility");
const { cleanInput, InputError } = require("../utils/opportunityInput");

// ── Create opportunity ────────────────────────────────────────
exports.createOpportunity = async (req, res) => {
  try {
    const { latitude, longitude } = req.body;

    const opportunity = await Opportunity.create({
      ...cleanInput(req.body),
      status: "APPROVED",
      reviewedBy: req.user.id,
      reviewedAt: new Date(),
      coordinates: {
        type: "Point",
        coordinates: [parseFloat(longitude) || 0, parseFloat(latitude) || 0],
      },
    });

    res.status(201).json(opportunity);
  } catch (error) {
    if (error instanceof InputError || error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: error.message });
  }
};

// ── Get all opportunities (paginated) ────────────────────────
exports.getOpportunities = async (req, res) => {
  try {
    const page  = parseInt(req.query.page)  || 1;
    const limit = parseInt(req.query.limit) || 12;
    const skip  = (page - 1) * limit;

    // Optional filters; every one that is given must match
    const keyword  = String(req.query.keyword  || "").trim();
    const location = String(req.query.location || "").trim();
    const type     = String(req.query.type     || "").trim();

    const filters = [];
    if (keyword) {
      const match = new RegExp(escapeRegex(keyword), "i");
      filters.push({
        $or: [{ title: match }, { description: match }, { organization: match }, { location: match }],
      });
    }
    const cityMatch = cityRegex(location);
    if (cityMatch) filters.push({ location: cityMatch });
    if (type) filters.push({ category: new RegExp(`^${escapeRegex(type)}$`, "i") });

    const query = filters.length ? { ...PUBLIC, $and: filters } : { ...PUBLIC };

    const [opportunities, total] = await Promise.all([
      Opportunity.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
      Opportunity.countDocuments(query),
    ]);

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
      ...PUBLIC,
      location: { $regex: req.params.location || req.query.location, $options: "i" },
    };

    const [opportunities, total] = await Promise.all([
      Opportunity.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
      Opportunity.countDocuments(query),
    ]);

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
      ...PUBLIC,
      $or: [
        { category: { $regex: typeValue, $options: "i" } },
        { type:     { $regex: typeValue, $options: "i" } },
      ],
    };

    const [opportunities, total] = await Promise.all([
      Opportunity.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
      Opportunity.countDocuments(query),
    ]);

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
      ...PUBLIC,
      $or: [
        { title:        { $regex: keyword, $options: "i" } },
        { description:  { $regex: keyword, $options: "i" } },
        { organization: { $regex: keyword, $options: "i" } },
        { location:     { $regex: keyword, $options: "i" } },
      ],
    };

    const [opportunities, total] = await Promise.all([
      Opportunity.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
      Opportunity.countDocuments(query),
    ]);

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
    if (!(await Opportunity.exists({ _id: opportunityId, ...PUBLIC }))) {
      return res.status(404).json({ message: "Opportunity not found" });
    }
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
    const user = await User.findById(req.user.id).populate({ path: "savedOpportunities", match: PUBLIC });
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
      ...PUBLIC,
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
// Trending score = unique applications + unique saves in the last 7 days.
// Calculated on each request, so rankings always reflect current activity.
const TRENDING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const TRENDING_LIMIT = 10;

// Per opportunity: how many different users acted on it since the given date
const countUniqueUsers = (Model, since) =>
  Model.aggregate([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: { opportunity: "$opportunity", user: "$user" }, at: { $max: "$createdAt" } } },
    { $group: { _id: "$_id.opportunity", users: { $sum: 1 }, latest: { $max: "$at" } } },
  ]);

exports.getTrendingOpportunities = async (req, res) => {
  try {
    const now = new Date();
    const since = new Date(now.getTime() - TRENDING_WINDOW_MS);

    const activity = await Promise.all([
      countUniqueUsers(Application, since),
      countUniqueUsers(Bookmark, since),
    ]);

    const scores = new Map();
    activity.flat().forEach(({ _id, users, latest }) => {
      const entry = scores.get(String(_id)) || { score: 0, latest: 0 };
      entry.score += users;
      entry.latest = Math.max(entry.latest, latest.getTime());
      scores.set(String(_id), entry);
    });

    // Only opportunities with activity, and only those not yet expired.
    // Just their ids are read here; the full records are loaded for the winners only.
    const active = await Opportunity.find({
      ...PUBLIC,
      _id: { $in: [...scores.keys()] },
      deadline: { $gte: now },
    }).select("_id").lean();

    // Highest score first; ties go to the most recent activity
    const rank = (opp) => scores.get(String(opp._id));
    active.sort((a, b) => rank(b).score - rank(a).score || rank(b).latest - rank(a).latest);

    const topN = Math.min(parseInt(req.query.limit) || TRENDING_LIMIT, TRENDING_LIMIT);
    const top = active.slice(0, topN);
    const records = await Opportunity.find({ _id: { $in: top.map((opp) => opp._id) } });
    const byId = new Map(records.map((opp) => [String(opp._id), opp]));
    res.json(top.map((opp) => byId.get(String(opp._id))).filter(Boolean));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ── Get opportunities closing soon ────────────────────────────
// Deadlines from tomorrow up to 7 days ahead, counted in the user's calendar days.
const DAY_MS = 24 * 60 * 60 * 1000;
const CLOSING_SOON_DAYS = 7;

exports.getClosingSoonOpportunities = async (req, res) => {
  try {
    // Minutes from the browser's getTimezoneOffset() (India is -330)
    const offset = parseInt(req.query.tzOffset, 10);
    const offsetMs = (Math.abs(offset) <= 840 ? offset : 0) * 60 * 1000;

    const dayNumber = (date) => Math.floor((date.getTime() - offsetMs) / DAY_MS);
    const today = dayNumber(new Date());
    const startOfDay = (day) => new Date(day * DAY_MS + offsetMs);

    const opportunities = await Opportunity.find({
      ...PUBLIC,
      deadline: {
        $gte: startOfDay(today + 1),
        $lt:  startOfDay(today + CLOSING_SOON_DAYS + 1),
      },
    })
      .sort({ deadline: 1, _id: 1 })
      .lean();

    res.json(opportunities.map((opp) => ({ ...opp, daysLeft: dayNumber(opp.deadline) - today })));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Cities that appear under more than one spelling
const CITY_ALIASES = [
  ["bangalore", "bengaluru"], ["mumbai", "bombay"], ["chennai", "madras"],
  ["kolkata", "calcutta"], ["kochi", "cochin"], ["visakhapatnam", "vizag"],
  ["vadodara", "baroda"], ["gurgaon", "gurugram"],
];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const cityRegex = (location) => {
  const city = location.split(",")[0].trim();
  if (!city) return null;
  const names = CITY_ALIASES.find((group) => group.includes(city.toLowerCase())) || [city];
  return new RegExp(names.map(escapeRegex).join("|"), "i");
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

    // Location first: saved city name, plus GPS radius if coords provided
    const cityMatch = cityRegex(userLocation);
    const locationFilters = [];
    if (cityMatch) locationFilters.push({ location: cityMatch });
    if (lat && lng) {
      locationFilters.push({
        coordinates: {
          $geoWithin: {
            // radius in radians (Earth radius 6378.1 km)
            $centerSphere: [[parseFloat(lng), parseFloat(lat)], parseFloat(radius) / 6378.1],
          },
        },
      });
    }

    let opportunities = locationFilters.length
      ? await Opportunity.find({ ...PUBLIC, $or: locationFilters }).sort({ createdAt: -1, _id: -1 }).limit(50)
      : [];

    // Nothing for this location: recommend by interests instead
    let query = { ...PUBLIC };

    // Filter by user interests → categories
    if (opportunities.length === 0 && userInterests.length > 0) {
      const categories = [...new Set(
        userInterests.map((i) => categoryMap[i.toLowerCase()]).filter(Boolean)
      )];
      if (categories.length > 0) {
        query.category = { $in: categories };
      }
    }

    if (opportunities.length === 0) {
      opportunities = await Opportunity.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .limit(50);
    }

    // Fallback: if no results, return recent opportunities
    if (opportunities.length === 0) {
      opportunities = await Opportunity.find(PUBLIC)
        .sort({ createdAt: -1, _id: -1 })
        .limit(20);
    }

    // Applications and saves per opportunity, counted once for the whole list
    const popularity = new Map();
    const ids = opportunities.map((opp) => opp._id);
    for (const Model of [Application, Bookmark]) {
      const counts = await Model.aggregate([
        { $match: { opportunity: { $in: ids } } },
        { $group: { _id: "$opportunity", count: { $sum: 1 } } },
      ]);
      counts.forEach(({ _id, count }) => popularity.set(String(_id), (popularity.get(String(_id)) || 0) + count));
    }

    // Score each opportunity
    const scored = await Promise.all(
      opportunities.map(async (opp) => {
        let score = popularity.get(String(opp._id)) || 0;

        // +10 if preferred location matches
        const inCity = !!cityMatch && cityMatch.test(opp.location || "");
        if (inCity) score += 10;

        // +3 per skill keyword match in title/description
        userSkills.forEach((skill) => {
          const skillMatch = new RegExp(escapeRegex(skill), "i"); // e.g. "C++"
          if (skillMatch.test(opp.title) || skillMatch.test(opp.description)) {
            score += 3;
          }
        });

        // +5 if category matches interest
        const matchedCategories = userInterests.map((i) => categoryMap[i.toLowerCase()]).filter(Boolean);
        if (matchedCategories.includes(opp.category)) score += 5;

        return { opportunity: opp, score, inCity };
      })
    );

    // Opportunities in the user's city come first, then by score
    scored.sort((a, b) => b.inCity - a.inCity || b.score - a.score);

    const topN = parseInt(req.query.limit) || 6;
    res.json(scored.slice(0, topN).map((item) => item.opportunity));
  } catch (error) {
    console.error("Recommendations error:", error.message);
    res.status(500).json({ message: "Failed to fetch recommendations" });
  }
};