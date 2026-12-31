
const express = require("express");
const router = express.Router();
console.log("ACTIVITIES ROUTE FILE LOADED");
const mongoose = require("mongoose");

const Activity = require("../models/Activity");
const Lead = require("../models/Lead");
const { requireLogin } = require("../middleware/auth");

router.use(requireLogin);

// =====================================
// GET: DASHBOARD ACTIVITY SUMMARY
// =====================================

router.get("/dashboard", async (req, res) => {

    try {

        let activityFilter = {};

        // Sales Executives can see activities
        // only from their assigned leads
        if (req.session.role !== "Admin") {

            const assignedLeads = await Lead.find({
                assignedTo: req.session.userId
            }).select("_id");

            const leadIds = assignedLeads.map(lead => lead._id);

            activityFilter.lead = { $in: leadIds };

        }

        // Activity statistics
        const totalActivities = await Activity.countDocuments(activityFilter);

        const calls = await Activity.countDocuments({
            ...activityFilter,
            type: "Call"
        });

        const emails = await Activity.countDocuments({
            ...activityFilter,
            type: "Email"
        });

        const meetings = await Activity.countDocuments({
            ...activityFilter,
            type: "Meeting"
        });

        const followUps = await Activity.countDocuments({
            ...activityFilter,
            type: "Follow-up"
        });

        const notes = await Activity.countDocuments({
            ...activityFilter,
            type: "Note"
        });

        // Recent 10 activities
        const recentActivities = await Activity.find(activityFilter)
            .populate("lead", "companyName contactPerson")
            .populate("createdBy", "name")
            .sort({ activityDate: -1, createdAt: -1 })
            .limit(10);

        res.json({
            success: true,

            stats: {
                totalActivities,
                calls,
                emails,
                meetings,
                followUps,
                notes
            },

            recentActivities

        });

    } catch (error) {

        console.error("Dashboard activities error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load dashboard activities."
        });

    }

});


// =====================================
// GET: ACTIVITY ANALYTICS
// =====================================

router.get("/analytics", async (req, res) => {

    try {

        let activityFilter = {};

        // Sales Executives see activities from assigned leads only
        if (req.session.role !== "Admin") {

            const assignedLeads = await Lead.find({
                assignedTo: req.session.userId
            }).select("_id");

            const leadIds = assignedLeads.map(lead => lead._id);

            activityFilter.lead = { $in: leadIds };
        }

        // Count activities by type
        const activityTypeData = await Activity.aggregate([
            { $match: activityFilter },
            {
                $group: {
                    _id: "$type",
                    count: { $sum: 1 }
                }
            }
        ]);

        // Monthly activity trend (last 6 months)
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setDate(1);
        sixMonthsAgo.setHours(0, 0, 0, 0);
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);

        const monthlyData = await Activity.aggregate([
            {
                $match: {
                    ...activityFilter,
                    activityDate: { $gte: sixMonthsAgo }
                }
            },
            {
                $group: {
                    _id: {
                        year: { $year: "$activityDate" },
                        month: { $month: "$activityDate" }
                    },
                    count: { $sum: 1 }
                }
            },
            { $sort: { "_id.year": 1, "_id.month": 1 } }
        ]);

        // Prepare all six months, including months with zero activities
        const monthlyLabels = [];
        const monthlyCounts = [];

        for (let i = 0; i < 6; i++) {

            const monthDate = new Date(sixMonthsAgo);
            monthDate.setMonth(sixMonthsAgo.getMonth() + i);

            const year = monthDate.getFullYear();
            const month = monthDate.getMonth() + 1;

            const monthRecord = monthlyData.find(item =>
                item._id.year === year &&
                item._id.month === month
            );

            monthlyLabels.push(
                monthDate.toLocaleDateString("en-IN", {
                    month: "short",
                    year: "numeric"
                })
            );

            monthlyCounts.push(monthRecord ? monthRecord.count : 0);
        }

        // Individual statistics
        const totalActivities = await Activity.countDocuments(activityFilter);

        const calls = await Activity.countDocuments({
            ...activityFilter, type: "Call"
        });

        const emails = await Activity.countDocuments({
            ...activityFilter, type: "Email"
        });

        const meetings = await Activity.countDocuments({
            ...activityFilter, type: "Meeting"
        });

        const followUps = await Activity.countDocuments({
            ...activityFilter, type: "Follow-up"
        });

        const notes = await Activity.countDocuments({
            ...activityFilter, type: "Note"
        });

        res.json({
            success: true,

            stats: {
                totalActivities,
                calls,
                emails,
                meetings,
                followUps,
                notes
            },

            activityTypeData,

            monthlyData: {
                labels: monthlyLabels,
                counts: monthlyCounts
            }
        });

    } catch (error) {

        console.error("Activity analytics error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load activity analytics."
        });
    }
});

// GET: Fetch activities for a lead
router.get("/lead/:leadId", async (req, res) => {
    try {
        const { leadId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(leadId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid lead ID."
            });
        }

        const lead = await Lead.findById(leadId);

        if (!lead) {
            return res.status(404).json({
                success: false,
                message: "Lead not found."
            });
        }

        // Sales Executives can access only their assigned leads
        if (
            req.session.role !== "Admin" &&
            String(lead.assignedTo) !== String(req.session.userId)
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot access this lead's activities."
            });
        }

        const activities = await Activity.find({ lead: leadId })
            .populate("createdBy", "name email")
            .sort({ activityDate: -1, createdAt: -1 });

        res.json({
            success: true,
            count: activities.length,
            activities
        });

    } catch (error) {
        console.error("Fetch activities error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to fetch activities."
        });
    }
});


// POST: Add new activity
router.post("/", async (req, res) => {
    try {
        const {
            lead,
            type,
            title,
            description,
            activityDate
        } = req.body;

        if (!lead || !type || !title) {
            return res.status(400).json({
                success: false,
                message: "Lead, activity type and title are required."
            });
        }

        if (!mongoose.Types.ObjectId.isValid(lead)) {
            return res.status(400).json({
                success: false,
                message: "Invalid lead ID."
            });
        }

        const validTypes = [
            "Call",
            "Email",
            "Meeting",
            "Follow-up",
            "Note"
        ];

        if (!validTypes.includes(type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid activity type."
            });
        }

        const leadRecord = await Lead.findById(lead);

        if (!leadRecord) {
            return res.status(404).json({
                success: false,
                message: "Lead not found."
            });
        }

        if (
            req.session.role !== "Admin" &&
            String(leadRecord.assignedTo) !== String(req.session.userId)
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot add activities to this lead."
            });
        }

        const activity = await Activity.create({
            lead,
            type,
            title: title.trim(),
            description: description || "",
            activityDate: activityDate || new Date(),
            createdBy: req.session.userId
        });

        const populatedActivity = await Activity.findById(activity._id)
            .populate("createdBy", "name email");

        res.status(201).json({
            success: true,
            message: "Activity added successfully.",
            activity: populatedActivity
        });

    } catch (error) {
        console.error("Add activity error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to add activity."
        });
    }
});

module.exports = router;
