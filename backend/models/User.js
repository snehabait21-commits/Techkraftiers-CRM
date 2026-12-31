
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({

    name: {
        type: String,
        required: true,
        trim: true
    },

    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },

    // Keep password login working during migration
    password: {
        type: String,
        required: true
    },

    // USER ROLE
    role: {
    type: String,
    enum: [
        "Platform Admin",
        "Customer",
        "Admin",
        "Sales Executive"
    ],
    default: "Customer"
},

    // COMPANY ASSOCIATION
    companyId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Company",
        default: null,
        index: true
    },

    isActive: {
        type: Boolean,
        default: true
    }

}, {
    timestamps: true
});

module.exports = mongoose.model("User", userSchema);
