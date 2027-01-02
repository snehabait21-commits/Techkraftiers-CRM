
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Lead = require("../models/Lead");
const User = require("../models/User");
const Notification = require("../models/Notification");

const { requireLogin, requireAdmin } = require("../middleware/auth");

// All lead routes require login
router.use(requireLogin);


// Allowed fields for lead creation and editing
const allowedFields = [
    "companyName",
    "contactPerson",
    "email",
    "phone",

    // New lead information
    "designation",
    "address",
    "callStatus",
    "whatsappSent",
    "websiteAvailable",
    "requirement",

    // Existing lead information
    "clientIndustry",
    "serviceCategory",
    "serviceInterested",
    "leadSource",
    "status",
    "estimatedValue",
    "nextFollowUp",
    "notes"
];

function getLeadData(body) {
    const data = {};

    allowedFields.forEach(field => {
        if (body[field] !== undefined) {
            data[field] = body[field];
        }
    });

    return data;
}


// GET: Dashboard Statistics
router.get("/stats", async (req, res) => {
    try {
        const filter = req.session.role === "Admin"
            ? {}
            : { assignedTo: req.session.userId };

        const totalLeads = await Lead.countDocuments(filter);
        const newLeads = await Lead.countDocuments({
            ...filter,
            status: "New"
        });
        const convertedLeads = await Lead.countDocuments({
            ...filter,
            status: "Converted"
        });
        const activeDeals = await Lead.countDocuments({
            ...filter,
            status: {
                $in: ["Contacted", "Interested", "Follow-up"]
            }
        });

        res.json({
            success: true,
            stats: {
                totalLeads,
                newLeads,
                activeDeals,
                convertedLeads
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// GET: Fetch Leads
router.get("/", async (req, res) => {
    try {
        const filter = req.session.role === "Admin"
            ? {}
            : { assignedTo: req.session.userId };

        const leads = await Lead.find(filter)
    .populate("assignedTo", "name email")
    .sort({ createdAt: -1 });

        res.json({
            success: true,
            count: leads.length,
            leads
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// POST: Add New Lead
router.post("/", async (req, res) => {
    try {
        const leadData = getLeadData(req.body);

        if (
            req.session.role !== "Admin" &&
            req.session.role !== "Sales Executive"
        ) {
            return res.status(403).json({
                success: false,
                message: "Access denied."
            });
        }

        if (req.session.role === "Sales Executive") {
            leadData.assignedTo = req.session.userId;
        }

        if (req.session.role === "Admin" && req.body.assignedTo) {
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

            leadData.assignedTo = executive._id;
        }

        const lead = await Lead.create(leadData);

        // =====================================
        // CREATE AUTOMATIC NOTIFICATIONS
        // =====================================

        try {
            if (req.session.role === "Admin" && lead.assignedTo) {

                // Notify assigned Sales Executive
                await Notification.create({
                    userId: lead.assignedTo,
                    title: "New Lead Assigned",
                    message: `A new lead "${lead.companyName}" has been assigned to you.`,
                    type: "Lead",
                    relatedId: lead._id,
                    link: "leads.html"
                });

            } else if (req.session.role === "Sales Executive") {

                // Notify all Admin users
                const admins = await User.find({
                    role: "Admin"
                }).select("_id");

                if (admins.length > 0) {
                    await Notification.insertMany(
                        admins.map(admin => ({
                            userId: admin._id,
                            title: "New Lead Created",
                            message: `A new lead "${lead.companyName}" was created by a Sales Executive.`,
                            type: "Lead",
                            relatedId: lead._id,
                            link: "leads.html"
                        }))
                    );
                }
            }

        } catch (notificationError) {
            console.error(
                "Lead notification error:",
                notificationError
            );
        }

        res.status(201).json({
            success: true,
            message: "Lead added successfully!",
            lead
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});


// PUT: Update Lead
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid lead ID."
            });
        }

        const filter = req.session.role === "Admin"
            ? { _id: req.params.id }
            : {
                _id: req.params.id,
                assignedTo: req.session.userId
            };

        const updateData = getLeadData(req.body);

        // Only Admin can assign or reassign leads
        if (req.session.role === "Admin" &&
            req.body.assignedTo !== undefined) {

            if (req.body.assignedTo === null || req.body.assignedTo === "") {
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

        const lead = await Lead.findOneAndUpdate(
            filter,
            updateData,
            {
                new: true,
                runValidators: true
            }
        );

        if (!lead) {
            return res.status(404).json({
                success: false,
                message: "Lead not found or access denied."
            });
        }

        res.json({
            success: true,
            message: "Lead updated successfully!",
            lead
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});


// GET: Detailed Analytics
router.get("/analytics", async (req, res) => {
    try {
        const filter = req.session.role === "Admin"
            ? {}
            : { assignedTo: req.session.userId };

        const sixMonthsAgo = new Date();
        sixMonthsAgo.setDate(1);
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
        sixMonthsAgo.setHours(0, 0, 0, 0);

        const [
            totalLeads,
            convertedLeads,
            pipelineResult,
            statusData,
            monthlyData,
            serviceData,
            sourceData,
            teamData
        ] = await Promise.all([

            Lead.countDocuments(filter),

            Lead.countDocuments({
                ...filter,
                status: "Converted"
            }),

            Lead.aggregate([
                {
                    $match: {
                        ...filter,
                        status: {
                            $in: ["New", "Contacted", "Interested", "Follow-up"]
                        }
                    }
                },
                {
                    $group: {
                        _id: null,
                        total: { $sum: "$estimatedValue" }
                    }
                }
            ]),

            Lead.aggregate([
                { $match: filter },
                {
                    $group: {
                        _id: "$status",
                        count: { $sum: 1 }
                    }
                }
            ]),

            Lead.aggregate([
                {
                    $match: {
                        ...filter,
                        createdAt: { $gte: sixMonthsAgo }
                    }
                },
                {
                    $group: {
                        _id: {
                            year: { $year: "$createdAt" },
                            month: { $month: "$createdAt" }
                        },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { "_id.year": 1, "_id.month": 1 } }
            ]),

            Lead.aggregate([
                { $match: filter },
                {
                    $group: {
                        _id: "$serviceInterested",
                        count: { $sum: 1 }
                    }
                },
                { $sort: { count: -1 } }
            ]),

            Lead.aggregate([
                { $match: filter },
                {
                    $group: {
                        _id: "$leadSource",
                        count: { $sum: 1 }
                    }
                },
                { $sort: { count: -1 } }
            ]),

            Lead.aggregate([
                { $match: filter },
                {
                    $group: {
                        _id: "$assignedTo",
                        assigned: { $sum: 1 },
                        converted: {
                            $sum: {
                                $cond: [
                                    { $eq: ["$status", "Converted"] },
                                    1,
                                    0
                                ]
                            }
                        }
                    }
                },
                {
                    $lookup: {
                        from: User.collection.name,
                        localField: "_id",
                        foreignField: "_id",
                        as: "executive"
                    }
                },
                {
                    $project: {
                        name: {
                            $ifNull: [
                                { $arrayElemAt: ["$executive.name", 0] },
                                "Unassigned"
                            ]
                        },
                        assigned: 1,
                        converted: 1
                    }
                }
            ])
        ]);

        // Prepare the last six months, including months with zero leads
        const monthlyLabels = [];
        const monthlyCounts = [];

        for (let i = 0; i < 6; i++) {
            const date = new Date(sixMonthsAgo);
            date.setMonth(date.getMonth() + i);

            const year = date.getFullYear();
            const month = date.getMonth() + 1;

            const record = monthlyData.find(item =>
                item._id.year === year &&
                item._id.month === month
            );

            monthlyLabels.push(
                date.toLocaleString("en-IN", { month: "short", year: "2-digit" })
            );

            monthlyCounts.push(record ? record.count : 0);
        }

        const conversionRate = totalLeads
            ? Number(((convertedLeads / totalLeads) * 100).toFixed(1))
            : 0;

       res.json({
    success: true,
    analytics: {
        totalLeads,
        convertedLeads,
        conversionRate,
        pipelineValue: pipelineResult[0]?.total || 0,
        statusData,
        monthlyData: {
            labels: monthlyLabels,
            counts: monthlyCounts
        },
        serviceData,
        sourceData,

        // Only Admin receives team-wide performance data
        teamData: req.session.role === "Admin" ? teamData : []
    }
});

    } catch (error) {
        console.error("Analytics error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load analytics."
        });
    }
});

// DELETE: Admin Only
router.delete("/:id", requireAdmin, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid lead ID."
            });
        }

        const lead = await Lead.findByIdAndDelete(req.params.id);

        if (!lead) {
            return res.status(404).json({
                success: false,
                message: "Lead not found."
            });
        }

        res.json({
            success: true,
            message: "Lead deleted successfully!"
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;
