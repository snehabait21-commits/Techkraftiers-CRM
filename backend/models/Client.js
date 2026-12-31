
const mongoose = require("mongoose");

const clientSchema = new mongoose.Schema({

    companyName: {
        type: String,
        required: true,
        trim: true
    },

    contactPerson: {
        type: String,
        required: true,
        trim: true
    },

    email: {
        type: String,
        trim: true,
        lowercase: true
    },

    phone: {
        type: String,
        required: true,
        trim: true
    },

    clientType: {
        type: String,
        enum: [
            "Academy",
            "IT Services",
            "Digital Marketing"
        ],
        required: true
    },

    totalBusinessValue: {
        type: Number,
        default: 0,
        min: 0
    },

    status: {
        type: String,
        enum: ["Active", "Inactive"],
        default: "Active"
    },

    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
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

module.exports = mongoose.model("Client", clientSchema);
