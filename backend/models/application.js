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

module.exports =
    mongoose.models.Application ||
    mongoose.model("Application", applicationSchema);