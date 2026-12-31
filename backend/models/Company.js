
const mongoose = require("mongoose");

const companySchema = new mongoose.Schema({

    // BUSINESS DETAILS
    businessName: {
        type: String,
        required: true,
        trim: true
    },

    companyCode: {
        type: String,
        required: true,
        unique: true,
        uppercase: true,
        trim: true
    },

    businessEmail: {
        type: String,
        required: true,
        lowercase: true,
        trim: true
    },

    phone: {
        type: String,
        trim: true
    },

    // ACCOUNT STATUS
    accountStatus: {
        type: String,
        enum: ["Trial", "Active", "Expired", "Suspended"],
        default: "Trial"
    },

    // TRIAL DETAILS
    trialStartDate: {
        type: Date,
        default: null
    },

    trialEndDate: {
        type: Date,
        default: null
    },

    // SUBSCRIPTION REFERENCE
    subscription: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Subscription",
        default: null
    }

}, {
    timestamps: true
});

module.exports = mongoose.model("Company", companySchema);
