const dotenv = require("dotenv");
dotenv.config(); // ← MUST be before everything else

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const migrateStatus = require("./utils/migrateStatus");
const authRoutes = require("./routes/authRoutes");
const opportunityRoutes = require("./routes/opportunityRoutes");
const adminRoutes = require("./routes/adminRoutes");
const applicationRoutes = require("./routes/applicationRoutes");
const bookmarkRoutes = require("./routes/bookmarkRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");

// ── Cron jobs (must load AFTER dotenv) ───────────────────────
require("./cron/deadlineCron");
require("./cron/fetchScheduler");

const app = express();
// Behind Render's proxy: use the visitor's address for login rate limiting
app.set("trust proxy", 1);

// Connect database
connectDB()
  .then(migrateStatus)
  .catch((error) => console.error("Status migration failed:", error.message));

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/opportunities", opportunityRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/bookmarks", bookmarkRoutes);
app.use("/api/dashboard", dashboardRoutes);

// Test route
app.get("/", (req, res) => {
  res.send("Local Opportunity Intelligence System API Running");
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});