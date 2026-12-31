const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        title: {
            type: String,
            required: true,
            trim: true
        },

        message: {
            type: String,
            required: true,
            trim: true
        },

        type: {
            type: String,
            enum: [
                "Lead",
                "Follow-up",
                "Meeting",
                "Invoice",
                "Deal",
                "General"
            ],
            default: "General"
        },

        isRead: {
            type: Boolean,
            default: false
        },

        relatedId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
},

reminderKey: {
    type: String,
    default: null
},

        link: {
            type: String,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Notification", notificationSchema);