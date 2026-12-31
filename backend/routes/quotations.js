
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Quotation = require("../models/Quotation");
const Lead = require("../models/Lead");

const { requireLogin, requireAdmin } = require("../middleware/auth");

// All quotation routes require login
router.use(requireLogin);


// Admin can see all quotations.
// Sales Executives can see only their own quotations.
function getQuotationFilter(req) {
    if (req.session.role === "Admin") {
        return {};
    }

    return {
        createdBy: req.session.userId
    };
}


// Generate quotation number
async function generateQuotationNumber() {
    const year = new Date().getFullYear();
    const prefix = `QT-${year}-`;

    const latestQuotation = await Quotation.findOne({
        quotationNumber: new RegExp(`^${prefix}`)
    }).sort({ quotationNumber: -1 });

    let nextNumber = 1;

    if (latestQuotation) {
        const lastNumber = parseInt(
            latestQuotation.quotationNumber.split("-")[2],
            10
        );

        if (!Number.isNaN(lastNumber)) {
            nextNumber = lastNumber + 1;
        }
    }

    return `${prefix}${String(nextNumber).padStart(4, "0")}`;
}


// Calculate quotation totals on the server
function calculateQuotation(body) {
    if (!Array.isArray(body.items) || body.items.length === 0) {
        throw new Error("Add at least one quotation item.");
    }

    const items = body.items.map(item => {
        const description = String(item.description || "").trim();
        const quantity = Number(item.quantity);
        const unitPrice = Number(item.unitPrice);

        if (!description) {
            throw new Error("Item description is required.");
        }

        if (!Number.isFinite(quantity) || quantity < 1) {
            throw new Error("Item quantity must be at least 1.");
        }

        if (!Number.isFinite(unitPrice) || unitPrice < 0) {
            throw new Error("Item price cannot be negative.");
        }

        const amount = quantity * unitPrice;

        return {
            description,
            quantity,
            unitPrice,
            amount
        };
    });

    const subtotal = items.reduce(
        (sum, item) => sum + item.amount,
        0
    );

    const discount = Number(body.discount || 0);
    const tax = Number(body.tax || 0);

    if (!Number.isFinite(discount) || discount < 0 || discount > subtotal) {
        throw new Error("Please enter a valid discount amount.");
    }

    if (!Number.isFinite(tax) || tax < 0 || tax > 100) {
        throw new Error("Tax must be between 0 and 100.");
    }

    const taxableAmount = subtotal - discount;
    const totalAmount = taxableAmount + (taxableAmount * tax / 100);

    return {
        items,
        subtotal,
        discount,
        tax,
        totalAmount
    };
}


// Prepare client details
async function prepareClientDetails(req, body) {
    const leadId = body.lead || body.leadId;

    // Create quotation using an existing lead
    if (leadId) {
        if (!mongoose.Types.ObjectId.isValid(leadId)) {
            throw new Error("Invalid lead selected.");
        }

        const leadFilter = {
            _id: leadId
        };

        // Sales Executive can use only their assigned leads
        if (req.session.role !== "Admin") {
            leadFilter.assignedTo = req.session.userId;
        }

        const lead = await Lead.findOne(leadFilter);

        if (!lead) {
            throw new Error("Lead not found or you do not have access to it.");
        }

        return {
            lead: lead._id,
            companyName: lead.companyName,
            contactPerson: lead.contactPerson,
            email: lead.email || "",
            phone: lead.phone || ""
        };
    }

    // Create quotation by manually entering client details
    const client = {
        lead: null,
        companyName: String(body.companyName || "").trim(),
        contactPerson: String(body.contactPerson || "").trim(),
        email: String(body.email || "").trim().toLowerCase(),
        phone: String(body.phone || "").trim()
    };

    if (!client.companyName || !client.contactPerson) {
        throw new Error("Company name and contact person are required.");
    }

    return client;
}


// GET: All quotations
router.get("/", async (req, res) => {
    try {
        const quotations = await Quotation.find(
            getQuotationFilter(req)
        )
            .populate("lead", "companyName contactPerson")
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            quotations
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// GET: Single quotation
router.get("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid quotation ID."
            });
        }

        const quotation = await Quotation.findOne({
            _id: req.params.id,
            ...getQuotationFilter(req)
        })
            .populate("lead", "companyName contactPerson")
            .populate("createdBy", "name email");

        if (!quotation) {
            return res.status(404).json({
                success: false,
                message: "Quotation not found."
            });
        }

        res.json({
            success: true,
            quotation
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// POST: Create quotation
router.post("/", async (req, res) => {
    try {
        const client = await prepareClientDetails(req, req.body);
        const totals = calculateQuotation(req.body);

        const validUntil = new Date(req.body.validUntil);

        if (!req.body.validUntil || Number.isNaN(validUntil.getTime())) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid quotation expiry date."
            });
        }

        const quotationNumber = await generateQuotationNumber();

        const quotation = await Quotation.create({
            quotationNumber,
            ...client,
            ...totals,
            validUntil,
            quotationDate: req.body.quotationDate || new Date(),
            status: req.body.status || "Draft",
            notes: String(req.body.notes || "").trim(),
            createdBy: req.session.userId
        });

        res.status(201).json({
            success: true,
            message: "Quotation created successfully.",
            quotation
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});


// PUT: Update quotation
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid quotation ID."
            });
        }

        const quotation = await Quotation.findOne({
            _id: req.params.id,
            ...getQuotationFilter(req)
        });

        if (!quotation) {
            return res.status(404).json({
                success: false,
                message: "Quotation not found."
            });
        }

        const totals = calculateQuotation(req.body);

        // Update client information
        if (req.body.lead || req.body.leadId) {
            const client = await prepareClientDetails(req, req.body);
            Object.assign(quotation, client);
        } else if (
            req.body.companyName !== undefined ||
            req.body.contactPerson !== undefined ||
            req.body.email !== undefined ||
            req.body.phone !== undefined
        ) {
            // If an existing lead was previously linked, keep its link
            // unless the user explicitly sends lead: null.
            if (req.body.lead === null || req.body.leadId === null) {
                quotation.lead = null;
            }

            if (req.body.companyName !== undefined) {
                quotation.companyName = String(req.body.companyName).trim();
            }

            if (req.body.contactPerson !== undefined) {
                quotation.contactPerson = String(req.body.contactPerson).trim();
            }

            if (req.body.email !== undefined) {
                quotation.email = String(req.body.email).trim().toLowerCase();
            }

            if (req.body.phone !== undefined) {
                quotation.phone = String(req.body.phone).trim();
            }

            if (!quotation.companyName || !quotation.contactPerson) {
                throw new Error("Company name and contact person are required.");
            }
        }

        Object.assign(quotation, totals);

        if (req.body.validUntil !== undefined) {
            const validUntil = new Date(req.body.validUntil);

            if (Number.isNaN(validUntil.getTime())) {
                throw new Error("Please provide a valid quotation expiry date.");
            }

            quotation.validUntil = validUntil;
        }

        if (req.body.status !== undefined) {
            quotation.status = req.body.status;
        }

        if (req.body.notes !== undefined) {
            quotation.notes = String(req.body.notes).trim();
        }

        await quotation.save();

        res.json({
            success: true,
            message: "Quotation updated successfully.",
            quotation
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});


// DELETE: Delete quotation (Admin only)
router.delete("/:id", requireAdmin, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid quotation ID."
            });
        }

        const quotation = await Quotation.findByIdAndDelete(
            req.params.id
        );

        if (!quotation) {
            return res.status(404).json({
                success: false,
                message: "Quotation not found."
            });
        }

        res.json({
            success: true,
            message: "Quotation deleted successfully."
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


module.exports = router;
