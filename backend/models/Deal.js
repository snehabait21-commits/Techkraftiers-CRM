
const mongoose = require("mongoose");

const dealSchema = new mongoose.Schema({

    dealName: {
        type: String,
        required: true,
        trim: true
    },

    companyName: {
        type: String,
        required: true,
        trim: true
    },

    contactPerson: {
        type: String,
        trim: true
    },

    email: {
        type: String,
        trim: true
    },

    phone: {
        type: String,
        trim: true
    },

    serviceInterested: {
        type: String,
        trim: true
    },

    dealValue: {
        type: Number,
        required: true,
        min: 0
    },

    stage: {
        type: String,
        enum: [
            "Qualification",
            "Proposal",
            "Negotiation",
            "Won",
            "Lost"
        ],
        default: "Qualification"
    },

    closingDate: {
        type: Date
    },

    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },

    lead: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Lead",
        default: null
    },

    notes: {
        type: String,
        trim: true
    },

    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    }

}, {
    timestamps: true
});

module.exports = mongoose.model("Deal", dealSchema);
