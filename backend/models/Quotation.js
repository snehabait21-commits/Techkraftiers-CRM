
const mongoose = require("mongoose");

const quotationItemSchema = new mongoose.Schema({

    description: {
        type: String,
        required: true,
        trim: true
    },

    quantity: {
        type: Number,
        required: true,
        min: 1
    },

    unitPrice: {
        type: Number,
        required: true,
        min: 0
    },

    amount: {
        type: Number,
        required: true,
        min: 0
    }

});

const quotationSchema = new mongoose.Schema({

    quotationNumber: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },

    lead: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Lead",
    default: null
},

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
        trim: true
    },

    items: {
        type: [quotationItemSchema],
        validate: {
            validator: items => items.length > 0,
            message: "At least one quotation item is required."
        }
    },

    subtotal: {
        type: Number,
        required: true,
        min: 0
    },

    discount: {
        type: Number,
        default: 0,
        min: 0
    },

    tax: {
        type: Number,
        default: 0,
        min: 0
    },

    totalAmount: {
        type: Number,
        required: true,
        min: 0
    },

    quotationDate: {
        type: Date,
        default: Date.now
    },

    validUntil: {
        type: Date,
        required: true
    },

    status: {
        type: String,
        enum: ["Draft", "Sent", "Accepted", "Rejected", "Expired"],
        default: "Draft"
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

module.exports = mongoose.model("Quotation", quotationSchema);
