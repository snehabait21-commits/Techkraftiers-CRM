
const mongoose = require("mongoose");

const subscriptionSchema = new mongoose.Schema({

    companyId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Company",
        required: true,
        index: true
    },

    planName: {
        type: String,
        enum: ["Free Trial", "Monthly", "Yearly"],
        default: "Free Trial",
        required: true
    },

    // TRIAL DETAILS
    trialDurationDays: {
        type: Number,
        default: 14,
        min: 1
    },

    startDate: {
        type: Date,
        required: true
    },

    expiryDate: {
        type: Date,
        required: true
    },

    // SUBSCRIPTION STATUS
    status: {
        type: String,
        enum: ["Trial", "Active", "Expired", "Cancelled"],
        default: "Trial"
    },

    // PAYMENT DETAILS
    paymentStatus: {
        type: String,
        enum: ["Pending", "Paid", "Failed", "Refunded"],
        default: "Pending"
    },

    amount: {
        type: Number,
        default: 0,
        min: 0
    },

    currency: {
        type: String,
        default: "INR"
    }

}, {
    timestamps: true
});

module.exports = mongoose.model("Subscription", subscriptionSchema);
