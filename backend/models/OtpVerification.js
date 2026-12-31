
const mongoose = require("mongoose");

const otpVerificationSchema = new mongoose.Schema({

    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        index: true
    },

    purpose: {
        type: String,
        enum: ["Registration", "Login"],
        required: true
    },

    codeHash: {
        type: String,
        required: true
    },

    expiresAt: {
        type: Date,
        required: true
    },

    attempts: {
        type: Number,
        default: 0
    },

    maxAttempts: {
        type: Number,
        default: 5
    },

    resendAvailableAt: {
        type: Date,
        required: true
    },

    consumedAt: {
        type: Date,
        default: null
    }

}, {
    timestamps: true
});

// Automatically remove expired OTP records.
otpVerificationSchema.index(
    { expiresAt: 1 },
    { expireAfterSeconds: 0 }
);

module.exports = mongoose.model(
    "OtpVerification",
    otpVerificationSchema
);
