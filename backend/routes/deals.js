
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Deal = require("../models/Deal");
const User = require("../models/User");

const { requireLogin, requireAdmin } = require("../middleware/auth");

// All deal routes require login
router.use(requireLogin);

// Allowed fields
const allowedFields = [
    "dealName",
    "companyName",
    "contactPerson",
    "email",
    "phone",
    "serviceInterested",
    "dealValue",
    "stage",
    "closingDate",
    "notes"
];

function getDealData(body) {
    const data = {};

    allowedFields.forEach(field => {
        if (body[field] !== undefined) {
            data[field] = body[field];
        }
    });

    return data;
}

// GET: Deal Statistics
router.get("/stats", async (req, res) => {
    try {
        const filter = req.session.role === "Admin"
            ? {}
            : { assignedTo: req.session.userId };

        const totalDeals = await Deal.countDocuments(filter);

        const openDeals = await Deal.countDocuments({
            ...filter,
            stage: { $in: ["Qualification", "Proposal", "Negotiation"] }
        });

        const wonDeals = await Deal.countDocuments({
            ...filter,
            stage: "Won"
        });

        const valueResult = await Deal.aggregate([
            { $match: filter },
            { $group: { _id: null, total: { $sum: "$dealValue" } } }
        ]);

        res.json({
            success: true,
            stats: {
                totalDeals,
                openDeals,
                wonDeals,
                totalDealValue: valueResult[0]?.total || 0
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// GET: Fetch Deals
router.get("/", async (req, res) => {
    try {
        const filter = req.session.role === "Admin"
            ? {}
            : { assignedTo: req.session.userId };

        const deals = await Deal.find(filter)
            .populate("assignedTo", "name email")
            .populate("lead", "companyName contactPerson")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            count: deals.length,
            deals
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// POST: Create Deal
router.post("/", async (req, res) => {
    try {
        const dealData = getDealData(req.body);

        if (!dealData.dealName || !dealData.companyName) {
            return res.status(400).json({
                success: false,
                message: "Deal name and company name are required."
            });
        }

        if (dealData.dealValue === undefined ||
            !Number.isFinite(Number(dealData.dealValue)) ||
            Number(dealData.dealValue) < 0) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid deal value."
            });
        }

        if (req.session.role === "Sales Executive") {
            dealData.assignedTo = req.session.userId;
        } else if (req.session.role === "Admin" && req.body.assignedTo) {

            if (!mongoose.isValidObjectId(req.body.assignedTo)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid sales executive ID."
                });
            }

            const executive = await User.findOne({
                _id: req.body.assignedTo,
                role: "Sales Executive",
                isActive: true
            });

            if (!executive) {
                return res.status(400).json({
                    success: false,
                    message: "Active sales executive not found."
                });
            }

            dealData.assignedTo = executive._id;
        }

        const deal = await Deal.create({
            ...dealData,
            createdBy: req.session.userId
        });

        res.status(201).json({
            success: true,
            message: "Deal created successfully!",
            deal
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});

// PUT: Update Deal
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid deal ID."
            });
        }

        const filter = req.session.role === "Admin"
            ? { _id: req.params.id }
            : {
                _id: req.params.id,
                assignedTo: req.session.userId
            };

        const updateData = getDealData(req.body);

        if (req.body.dealValue !== undefined &&
            (!Number.isFinite(Number(req.body.dealValue)) ||
             Number(req.body.dealValue) < 0)) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid deal value."
            });
        }

        // Only Admin can reassign deals
        if (req.session.role === "Admin" &&
            req.body.assignedTo !== undefined) {

            if (!req.body.assignedTo) {
                updateData.assignedTo = null;
            } else {
                if (!mongoose.isValidObjectId(req.body.assignedTo)) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid sales executive ID."
                    });
                }

                const executive = await User.findOne({
                    _id: req.body.assignedTo,
                    role: "Sales Executive",
                    isActive: true
                });

                if (!executive) {
                    return res.status(400).json({
                        success: false,
                        message: "Active sales executive not found."
                    });
                }

                updateData.assignedTo = executive._id;
            }
        }

        const deal = await Deal.findOneAndUpdate(
            filter,
            updateData,
            {
                new: true,
                runValidators: true
            }
        ).populate("assignedTo", "name email");

        if (!deal) {
            return res.status(404).json({
                success: false,
                message: "Deal not found or access denied."
            });
        }

        res.json({
            success: true,
            message: "Deal updated successfully!",
            deal
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});

// DELETE: Admin Only
router.delete("/:id", requireAdmin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid deal ID."
            });
        }

        const deal = await Deal.findByIdAndDelete(req.params.id);

        if (!deal) {
            return res.status(404).json({
                success: false,
                message: "Deal not found."
            });
        }

        res.json({
            success: true,
            message: "Deal deleted successfully!"
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;
