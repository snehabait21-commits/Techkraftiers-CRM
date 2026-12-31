
const express = require("express");
const router = express.Router();

const mongoose = require("mongoose");
const Meeting = require("../models/Meeting");
const User = require("../models/User");
const Notification = require("../models/Notification");

const { requireLogin } = require("../middleware/auth");

router.use(requireLogin);


// =====================================
// GET ALL MEETINGS
// =====================================

router.get("/", async (req, res) => {
    try {
        const filter = req.session.role === "Admin"
            ? {}
            : { assignedTo: req.session.userId };

        const meetings = await Meeting.find(filter)
            .populate("lead", "companyName contactPerson")
            .populate("client", "companyName contactPerson")
            .populate("assignedTo", "name email")
            .populate("createdBy", "name")
            .sort({ meetingDate: 1, startTime: 1 });

        res.json({
            success: true,
            count: meetings.length,
            meetings
        });

    } catch (error) {
        console.error("Get meetings error:", error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// =====================================
// GET MEETING STATISTICS
// =====================================

router.get("/stats", async (req, res) => {
    try {
        const filter = req.session.role === "Admin"
            ? {}
            : { assignedTo: req.session.userId };

        const meetings = await Meeting.find(filter);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const upcoming = meetings.filter(meeting =>
            meeting.meetingDate >= tomorrow &&
            meeting.status === "Scheduled"
        ).length;

        const todayMeetings = meetings.filter(meeting =>
            meeting.meetingDate >= today &&
            meeting.meetingDate < tomorrow &&
            meeting.status === "Scheduled"
        ).length;

        const completed = meetings.filter(meeting =>
            meeting.status === "Completed"
        ).length;

        res.json({
            success: true,
            stats: {
                totalMeetings: meetings.length,
                upcomingMeetings: upcoming,
                todayMeetings,
                completedMeetings: completed
            }
        });

    } catch (error) {
        console.error("Meeting stats error:", error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// =====================================
// CREATE MEETING + NOTIFICATIONS
// =====================================

router.post("/", async (req, res) => {
    try {
        const {
            title,
            lead,
            client,
            meetingDate,
            startTime,
            endTime,
            meetingType,
            meetingLink,
            location,
            agenda,
            assignedTo
        } = req.body;

        if (!title || !meetingDate || !startTime || !endTime) {
            return res.status(400).json({
                success: false,
                message: "Please provide meeting title, date and time."
            });
        }

        if (new Date(meetingDate).toString() === "Invalid Date") {
            return res.status(400).json({
                success: false,
                message: "Invalid meeting date."
            });
        }

        if (endTime <= startTime) {
            return res.status(400).json({
                success: false,
                message: "Meeting end time must be after start time."
            });
        }

        let finalAssignedTo = req.session.userId;

        // Admin can assign a meeting to an active Sales Executive
        if (req.session.role === "Admin" && assignedTo) {
            const executive = await User.findOne({
                _id: assignedTo,
                role: "Sales Executive",
                status: "Active"
            });

            if (!executive) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid Sales Executive."
                });
            }

            finalAssignedTo = executive._id;
        }

        // Create meeting
        const meeting = await Meeting.create({
            title,
            lead: lead || null,
            client: client || null,
            meetingDate,
            startTime,
            endTime,
            meetingType,
            meetingLink,
            location,
            agenda,
            assignedTo: finalAssignedTo,
            createdBy: req.session.userId
        });

        // =====================================
        // CREATE MEETING NOTIFICATIONS
        // =====================================

        try {
            const recipients = new Set([
                String(meeting.assignedTo),
                String(meeting.createdBy)
            ]);

            // Notify Admins when a Sales Executive
            // creates a meeting.
            if (req.session.role === "Sales Executive") {
                const admins = await User.find({
                    role: "Admin"
                }).select("_id");

                admins.forEach(admin => {
                    recipients.add(String(admin._id));
                });
            }

            const dateText = new Date(meeting.meetingDate)
                .toLocaleDateString("en-IN");

            const notifications = [...recipients].map(userId => ({
                userId,
                title: "Meeting Scheduled",
                message: `Meeting "${meeting.title}" is scheduled for ${dateText} at ${meeting.startTime}.`,
                type: "Meeting",
                relatedId: meeting._id,
                link: "meetings.html"
            }));

            await Notification.insertMany(notifications);

            console.log(
                "Meeting notifications created:",
                notifications.length
            );

        } catch (notificationError) {
            console.error(
                "Meeting notification error:",
                notificationError
            );
        }

        return res.status(201).json({
            success: true,
            message: "Meeting created successfully.",
            meeting
        });

    } catch (error) {
        console.error("Create meeting error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create meeting.",
            error: error.message
        });
    }
});


// =====================================
// UPDATE MEETING
// =====================================

router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid meeting ID."
            });
        }

        const filter = req.session.role === "Admin"
            ? { _id: req.params.id }
            : {
                _id: req.params.id,
                assignedTo: req.session.userId
            };

        const meeting = await Meeting.findOne(filter);

        if (!meeting) {
            return res.status(404).json({
                success: false,
                message: "Meeting not found or access denied."
            });
        }

        const allowedFields = [
            "title",
            "lead",
            "client",
            "meetingDate",
            "startTime",
            "endTime",
            "meetingType",
            "meetingLink",
            "location",
            "agenda",
            "status"
        ];

        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                meeting[field] = req.body[field] || null;
            }
        });

        if (
            meeting.meetingDate &&
            Number.isNaN(new Date(meeting.meetingDate).getTime())
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid meeting date."
            });
        }

        if (meeting.endTime <= meeting.startTime) {
            return res.status(400).json({
                success: false,
                message: "Meeting end time must be after start time."
            });
        }

        await meeting.save();

        res.json({
            success: true,
            message: "Meeting updated successfully.",
            meeting
        });

    } catch (error) {
        console.error("Update meeting error:", error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// =====================================
// DELETE MEETING
// =====================================

router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid meeting ID."
            });
        }

        const filter = req.session.role === "Admin"
            ? { _id: req.params.id }
            : {
                _id: req.params.id,
                assignedTo: req.session.userId
            };

        const meeting = await Meeting.findOneAndDelete(filter);

        if (!meeting) {
            return res.status(404).json({
                success: false,
                message: "Meeting not found or access denied."
            });
        }

        res.json({
            success: true,
            message: "Meeting deleted successfully."
        });

    } catch (error) {
        console.error("Delete meeting error:", error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


module.exports = router;
