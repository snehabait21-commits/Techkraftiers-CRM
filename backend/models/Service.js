
const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema({

    serviceName: {
        type: String,
        required: true,
        trim: true
    },

    category: {
        type: String,
        enum: [
            "Academy",
            "IT Services",
            "Digital Marketing"
        ],
        required: true
    },

    description: {
        type: String,
        trim: true
    },

    price: {
        type: Number,
        required: true,
        min: 0
    },

    billingType: {
        type: String,
        enum: [
            "One Time",
            "Monthly",
            "Yearly",
            "Custom"
        ],
        default: "One Time"
    },

    status: {
        type: String,
        enum: ["Active", "Inactive"],
        default: "Active"
    },

    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    }

}, {
    timestamps: true
});

module.exports = mongoose.model("Service", serviceSchema);
