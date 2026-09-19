const mongoose = require("mongoose");

const opportunitySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true
    },

    organization: {
      type: String,
      required: true
    },

    location: {
      type: String,
      required: true
    },
    coordinates: {
        type: {
            type: String,
            enum: ["Point"],
            default: "Point"
        },
        coordinates: {
            type: [Number], // [longitude, latitude]
            required: true
        }
    },

    category: {
      type: String,
      enum: ["Job", "Internship", "Scholarship", "Training", "Event"],
      required: true
    },

    description: {
      type: String,
      required: true
    },

    deadline: {
      type: Date,
      required: true
      
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    sourceUrl: { type: String, default: null },
    source:{ type: String, default: "manual" },
  },

  {
    timestamps: true
  }
);
opportunitySchema.index({ coordinates: "2dsphere" });


module.exports =
    mongoose.models.Opportunity ||
    mongoose.model("Opportunity", opportunitySchema);