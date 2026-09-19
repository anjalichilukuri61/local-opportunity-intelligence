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

module.exports =
    mongoose.models.Bookmark ||
    mongoose.model("Bookmark", bookmarkSchema);