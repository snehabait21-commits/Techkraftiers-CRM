
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Invoice = require("../models/Invoice");
const Quotation = require("../models/Quotation");

const { requireLogin, requireAdmin } = require("../middleware/auth");

router.use(requireLogin);


// Admin sees all invoices.
// Sales Executives see only their own invoices.
function getInvoiceFilter(req) {
    if (req.session.role === "Admin") {
        return {};
    }

    return {
        createdBy: req.session.userId
    };
}


// Generate invoice number
async function generateInvoiceNumber() {

    const year = new Date().getFullYear();
    const prefix = `INV-${year}-`;

    const latestInvoice = await Invoice.findOne({
        invoiceNumber: new RegExp(`^${prefix}`)
    }).sort({ invoiceNumber: -1 });

    let nextNumber = 1;

    if (latestInvoice) {
        const lastNumber = parseInt(
            latestInvoice.invoiceNumber.split("-")[2],
            10
        );

        if (!Number.isNaN(lastNumber)) {
            nextNumber = lastNumber + 1;
        }
    }

    return `${prefix}${String(nextNumber).padStart(4, "0")}`;
}


// Calculate invoice totals
function calculateInvoice(body) {

    if (!Array.isArray(body.items) || body.items.length === 0) {
        throw new Error("Add at least one invoice item.");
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
            throw new Error("Invalid item price.");
        }

        return {
            description,
            quantity,
            unitPrice,
            amount: quantity * unitPrice
        };
    });

    const subtotal = items.reduce(
        (sum, item) => sum + item.amount,
        0
    );

    const discount = Number(body.discount || 0);
    const tax = Number(body.tax || 0);

    if (!Number.isFinite(discount) || discount < 0 || discount > subtotal) {
        throw new Error("Invalid discount amount.");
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


// GET: All invoices
router.get("/", async (req, res) => {
    try {

        const invoices = await Invoice.find(getInvoiceFilter(req))
            .populate("quotation", "quotationNumber")
            .populate("lead", "companyName contactPerson")
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            invoices
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// GET: Single invoice
router.get("/:id", async (req, res) => {
    try {

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invoice ID."
            });
        }

        const invoice = await Invoice.findOne({
            _id: req.params.id,
            ...getInvoiceFilter(req)
        })
            .populate("quotation", "quotationNumber")
            .populate("lead", "companyName contactPerson");

        if (!invoice) {
            return res.status(404).json({
                success: false,
                message: "Invoice not found."
            });
        }

        res.json({
            success: true,
            invoice
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// POST: Create invoice
router.post("/", async (req, res) => {
    try {

        let quotation = null;

        if (req.body.quotation) {

            if (!mongoose.Types.ObjectId.isValid(req.body.quotation)) {
                throw new Error("Invalid quotation selected.");
            }

            quotation = await Quotation.findOne({
                _id: req.body.quotation,
                ...(req.session.role === "Admin"
                    ? {}
                    : { createdBy: req.session.userId })
            });

            if (!quotation) {
                throw new Error("Quotation not found or access denied.");
            }

            if (quotation.status !== "Accepted") {
                throw new Error("Only accepted quotations can be converted into invoices.");
            }
        }

        const client = quotation ? {
            lead: quotation.lead,
            companyName: quotation.companyName,
            contactPerson: quotation.contactPerson,
            email: quotation.email || "",
            phone: quotation.phone || ""
        } : {
            lead: null,
            companyName: String(req.body.companyName || "").trim(),
            contactPerson: String(req.body.contactPerson || "").trim(),
            email: String(req.body.email || "").trim().toLowerCase(),
            phone: String(req.body.phone || "").trim()
        };

        if (!client.companyName || !client.contactPerson) {
            throw new Error("Company name and contact person are required.");
        }

        const invoiceInput = quotation ? {
            items: quotation.items,
            discount: quotation.discount,
            tax: quotation.tax
        } : req.body;

        const totals = calculateInvoice(invoiceInput);

        const amountPaid = Number(req.body.amountPaid || 0);

        if (!Number.isFinite(amountPaid) || amountPaid < 0 || amountPaid > totals.totalAmount) {
            throw new Error("Please enter a valid payment amount.");
        }

        const balanceDue = totals.totalAmount - amountPaid;

        const dueDate = new Date(req.body.dueDate);

        if (!req.body.dueDate || Number.isNaN(dueDate.getTime())) {
            throw new Error("Please provide a valid due date.");
        }

        const invoiceNumber = await generateInvoiceNumber();

        let status = req.body.status || "Draft";

        if (amountPaid === totals.totalAmount) {
            status = "Paid";
        } else if (amountPaid > 0) {
            status = "Partially Paid";
        }

        const invoice = await Invoice.create({
            invoiceNumber,
            quotation: quotation ? quotation._id : null,
            ...client,
            ...totals,
            amountPaid,
            balanceDue,
            issueDate: req.body.issueDate || new Date(),
            dueDate,
            status,
            notes: quotation
                ? String(req.body.notes || quotation.notes || "").trim()
                : String(req.body.notes || "").trim(),
            createdBy: req.session.userId
        });

        res.status(201).json({
            success: true,
            message: "Invoice created successfully.",
            invoice
        });

    } catch (error) {

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});


// PUT: Update invoice details and payment
router.put("/:id", async (req, res) => {
    try {

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invoice ID."
            });
        }

        const invoice = await Invoice.findOne({
            _id: req.params.id,
            ...getInvoiceFilter(req)
        });

        if (!invoice) {
            return res.status(404).json({
                success: false,
                message: "Invoice not found."
            });
        }

        if (req.body.items !== undefined) {

            const totals = calculateInvoice(req.body);

            Object.assign(invoice, totals);
        }

        if (req.body.companyName !== undefined) {
            invoice.companyName = String(req.body.companyName).trim();
        }

        if (req.body.contactPerson !== undefined) {
            invoice.contactPerson = String(req.body.contactPerson).trim();
        }

        if (req.body.email !== undefined) {
            invoice.email = String(req.body.email).trim().toLowerCase();
        }

        if (req.body.phone !== undefined) {
            invoice.phone = String(req.body.phone).trim();
        }

        if (req.body.amountPaid !== undefined) {

            const amountPaid = Number(req.body.amountPaid);

            if (!Number.isFinite(amountPaid) || amountPaid < 0 || amountPaid > invoice.totalAmount) {
                throw new Error("Please enter a valid payment amount.");
            }

            invoice.amountPaid = amountPaid;
            invoice.balanceDue = invoice.totalAmount - amountPaid;

            if (amountPaid === invoice.totalAmount) {
                invoice.status = "Paid";
            } else if (amountPaid > 0) {
                invoice.status = "Partially Paid";
            } else {
                invoice.status = req.body.status || "Sent";
            }
        }

        if (req.body.status !== undefined && req.body.amountPaid === undefined) {
            invoice.status = req.body.status;
        }

if (req.body.issueDate !== undefined) {

    const issueDate = new Date(req.body.issueDate);

    if (Number.isNaN(issueDate.getTime())) {
        throw new Error("Invalid issue date.");
    }

    invoice.issueDate = issueDate;
}

        if (req.body.dueDate !== undefined) {

            const dueDate = new Date(req.body.dueDate);

            if (Number.isNaN(dueDate.getTime())) {
                throw new Error("Invalid due date.");
            }

            invoice.dueDate = dueDate;
        }

        if (req.body.notes !== undefined) {
            invoice.notes = String(req.body.notes).trim();
        }

        await invoice.save();

        res.json({
            success: true,
            message: "Invoice updated successfully.",
            invoice
        });

    } catch (error) {

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});


// DELETE: Admin only
router.delete("/:id", requireAdmin, async (req, res) => {
    try {

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invoice ID."
            });
        }

        const invoice = await Invoice.findByIdAndDelete(req.params.id);

        if (!invoice) {
            return res.status(404).json({
                success: false,
                message: "Invoice not found."
            });
        }

        res.json({
            success: true,
            message: "Invoice deleted successfully."
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


module.exports = router;
