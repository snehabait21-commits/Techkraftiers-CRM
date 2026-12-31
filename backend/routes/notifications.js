const express = require("express");
const router = express.Router();

const Notification = require("../models/Notification");
const { requireLogin } = require("../middleware/auth");

router.use(requireLogin);


// =====================================
// GET ALL NOTIFICATIONS FOR LOGGED-IN USER
// =====================================

router.get("/", async (req, res) => {
    try {
        const notifications = await Notification.find({
            userId: req.session.userId
        }).sort({ createdAt: -1 });

        const unreadCount = await Notification.countDocuments({
            userId: req.session.userId,
            isRead: false
        });

        res.json({
            success: true,
            notifications,
            unreadCount
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to load notifications."
        });
    }
});


// =====================================
// MARK ONE NOTIFICATION AS READ
// =====================================

router.patch("/:id/read", async (req, res) => {
    try {
        const notification = await Notification.findOneAndUpdate(
            {
                _id: req.params.id,
                userId: req.session.userId
            },
            {
                isRead: true
            },
            {
                new: true
            }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        res.json({
            success: true,
            message: "Notification marked as read.",
            notification
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update notification."
        });
    }
});


// =====================================
// MARK ALL NOTIFICATIONS AS READ
// =====================================

router.patch("/mark-all-read", async (req, res) => {
    try {
        await Notification.updateMany(
            {
                userId: req.session.userId,
                isRead: false
            },
            {
                isRead: true
            }
        );

        res.json({
            success: true,
            message: "All notifications marked as read."
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update notifications."
        });
    }
});


// =====================================
// DELETE ONE NOTIFICATION
// =====================================

router.delete("/:id", async (req, res) => {
    try {
        const notification = await Notification.findOneAndDelete({
            _id: req.params.id,
            userId: req.session.userId
        });

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        res.json({
            success: true,
            message: "Notification deleted."
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to delete notification."
        });
    }
});

module.exports = router;