
const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema({

    lead: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Lead",
        required: true
    },

    type: {
        type: String,
        enum: ["Call", "Email", "Meeting", "Follow-up", "Note"],
        required: true
    },

    title: {
        type: String,
        required: true,
        trim: true
    },

    description: {
        type: String,
        trim: true,
        default: ""
    },

    activityDate: {
        type: Date,
        default: Date.now
    },

    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    }

}, { timestamps: true });

module.exports = mongoose.model("Activity", activitySchema);
