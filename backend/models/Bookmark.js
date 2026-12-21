const mongoose = require("mongoose");

const bookmarkSchema = new mongoose.Schema({

    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    opportunity: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Opportunity",
        required: true
    }

}, { timestamps: true });

// Speeds up "my saved", save counts and Trending
bookmarkSchema.index({ user: 1, opportunity: 1 });
bookmarkSchema.index({ user: 1, createdAt: 1 });
bookmarkSchema.index({ opportunity: 1 });
bookmarkSchema.index({ createdAt: 1 });

module.exports =
    mongoose.models.Bookmark ||
    mongoose.model("Bookmark", bookmarkSchema);