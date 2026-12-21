const mongoose = require("mongoose");

const applicationSchema = new mongoose.Schema({

    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    opportunity: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Opportunity",
        required: true
    },

    status: {
        type: String,
        enum: ["applied", "shortlisted", "rejected"],
        default: "applied"
    }

}, { timestamps: true });

// Speeds up "my applications", the already-applied check, counts and Trending
applicationSchema.index({ user: 1, opportunity: 1 });
applicationSchema.index({ opportunity: 1 });
applicationSchema.index({ createdAt: 1 });

module.exports =
    mongoose.models.Application ||
    mongoose.model("Application", applicationSchema);