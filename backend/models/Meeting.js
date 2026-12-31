
const mongoose = require("mongoose");

const meetingSchema = new mongoose.Schema({

    title: {
        type: String,
        required: true,
        trim: true
    },

    lead: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Lead",
        default: null
    },

    client: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Client",
        default: null
    },

    meetingDate: {
        type: Date,
        required: true
    },

    startTime: {
        type: String,
        required: true
    },

    endTime: {
        type: String,
        required: true
    },

    meetingType: {
        type: String,
        enum: ["Online", "In Person", "Phone"],
        default: "Online"
    },

    meetingLink: {
        type: String,
        trim: true,
        default: ""
    },

    location: {
        type: String,
        trim: true,
        default: ""
    },

    agenda: {
        type: String,
        trim: true,
        default: ""
    },

    status: {
        type: String,
        enum: ["Scheduled", "Completed", "Cancelled", "Rescheduled"],
        default: "Scheduled"
    },

    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    }

}, {
    timestamps: true
});

module.exports = mongoose.model("Meeting", meetingSchema);
