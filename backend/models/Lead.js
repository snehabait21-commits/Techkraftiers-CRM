
const mongoose = require("mongoose");

const leadSchema = new mongoose.Schema({

    companyName: {
        type: String,
        trim: true
    },

    contactPerson: {
        type: String,
        required: true,
        trim: true
    },

    email: {
        type: String,
        lowercase: true,
        trim: true
    },

    phone: {
        type: String,
        required: true,
        trim: true
    },

    // NEW: DESIGNATION
    designation: {
        type: String,
        trim: true,
        default: ""
    },

    // NEW: ADDRESS
    address: {
        type: String,
        trim: true,
        default: ""
    },

    // NEW: CALL STATUS
    callStatus: {
        type: String,
        enum: [
            "",
            "Connected",
            "Not Connected",
            "Busy",
            "Switched Off",
            "Call Back"
        ],
        default: ""
    },

    // NEW: WHATSAPP MESSAGE SENT
    whatsappSent: {
        type: String,
        enum: ["", "Yes", "No"],
        default: ""
    },

    // NEW: WEBSITE AVAILABLE
    websiteAvailable: {
        type: String,
        enum: ["", "Yes", "No"],
        default: ""
    },

    // NEW: REQUIREMENT
    requirement: {
        type: String,
        trim: true,
        default: ""
    },

    // CLIENT INDUSTRY
    clientIndustry: {
        type: String,
        enum: [
            "Real Estate & Construction",
            "E-commerce & Online Shopping",
            "Salon, Spa & Beauty",
            "Education & Training",
            "Healthcare & Medical",
            "Food, Restaurant & Hospitality",
            "Retail & Shopping",
            "Manufacturing & Industrial",
            "Finance & Professional Services",
            "IT & Technology",
            "Travel & Tourism",
            "Automobile & Automotive",
            "Logistics & Transportation",
            "Fashion & Apparel",
            "Events & Entertainment",
            "Agriculture & Farming",
            "NGOs & Non-profit Organisations",
            "Digital Marketing & Advertising Agencies",
            "Interior Design & Architecture",
            "Other"
        ],
        required: true
    },

    serviceCategory: {
        type: String,
        enum: ["IT Services", "Digital Marketing"],
        required: true
    },

    serviceInterested: {
        type: String,
        required: true,
        trim: true
    },

    leadSource: {
        type: String,
        enum: [
            "Website",
            "Instagram",
            "Facebook",
            "Google",
            "WhatsApp",
            "LinkedIn",
            "Referral",
            "Manual Entry",
            "Other"
        ],
        default: "Manual Entry"
    },

    status: {
        type: String,
        enum: [
            "New",
            "Contacted",
            "Interested",
            "Follow-up",
            "Converted",
            "Lost"
        ],
        default: "New"
    },

    estimatedValue: {
        type: Number,
        default: 0,
        min: 0
    },

    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },

    nextFollowUp: {
        type: Date,
        default: null
    },

    notes: {
        type: String,
        trim: true
    }

}, {
    timestamps: true
});

module.exports = mongoose.model("Lead", leadSchema);
