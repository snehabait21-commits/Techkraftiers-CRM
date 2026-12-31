
const mongoose = require("mongoose");

// Invoice service/item details
const invoiceItemSchema = new mongoose.Schema({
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


// Main Invoice Schema
const invoiceSchema = new mongoose.Schema({

    invoiceNumber: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },

    quotation: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Quotation",
        default: null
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
        type: [invoiceItemSchema],
        validate: {
            validator: items => items.length > 0,
            message: "At least one invoice item is required."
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

    amountPaid: {
        type: Number,
        default: 0,
        min: 0
    },

    balanceDue: {
        type: Number,
        required: true,
        min: 0
    },

    issueDate: {
        type: Date,
        default: Date.now
    },

    dueDate: {
        type: Date,
        required: true
    },

    status: {
        type: String,
        enum: [
            "Draft",
            "Sent",
            "Partially Paid",
            "Paid",
            "Overdue",
            "Cancelled"
        ],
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


module.exports = mongoose.model("Invoice", invoiceSchema);
