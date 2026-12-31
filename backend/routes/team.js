
const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const { requireLogin, requireAdmin } = require("../middleware/auth");

// Only Admin can access Sales Team APIs
router.use(requireLogin, requireAdmin);


// GET: Fetch all Sales Executives
router.get("/", async (req, res) => {
    try {
        const executives = await User.find({
            role: "Sales Executive"
        })
        .select("-password")
        .sort({ createdAt: -1 });

        res.json({
            success: true,
            count: executives.length,
            executives
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// POST: Add a Sales Executive
router.post("/", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Name, email and password are required."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "This email is already registered."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const executive = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            role: "Sales Executive",
            isActive: true
        });

        res.status(201).json({
            success: true,
            message: "Sales Executive added successfully!",
            executive: {
                _id: executive._id,
                name: executive.name,
                email: executive.email,
                role: executive.role,
                isActive: executive.isActive
            }
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});


// PATCH: Activate or Deactivate Sales Executive
router.patch("/:id/status", async (req, res) => {
    try {
        const { isActive } = req.body;

        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "A valid account status is required."
            });
        }

        const executive = await User.findOneAndUpdate(
            {
                _id: req.params.id,
                role: "Sales Executive"
            },
            { isActive },
            { new: true }
        ).select("-password");

        if (!executive) {
            return res.status(404).json({
                success: false,
                message: "Sales Executive not found."
            });
        }

        res.json({
            success: true,
            message: isActive
                ? "Account activated successfully!"
                : "Account deactivated successfully!",
            executive
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;
