
const express = require("express");
const mongoose = require("mongoose");

const Client = require("../models/Client");
const User = require("../models/User");

const { requireLogin, requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.use(requireLogin);


// GET ALL CLIENTS
router.get("/", async (req, res) => {
    try {
        const userId = req.session.userId;
        const isAdmin = req.session.role === "Admin";

        const filter = isAdmin ? {} : { assignedTo: userId };

        const clients = await Client.find(filter)
            .populate("assignedTo", "name email")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            count: clients.length,
            clients
        });

    } catch (error) {
        console.error("Load clients error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to load clients."
        });
    }
});


// GET CLIENT STATISTICS
router.get("/stats", async (req, res) => {
    try {
        const userId = req.session.userId;
        const isAdmin = req.session.role === "Admin";

        const filter = isAdmin ? {} : { assignedTo: userId };

        const clients = await Client.find(filter);

        const totalValue = clients.reduce(
            (sum, client) => sum + Number(client.totalBusinessValue || 0),
            0
        );

        res.json({
            success: true,
            stats: {
                totalClients: clients.length,
                activeClients: clients.filter(c => c.status === "Active").length,
                inactiveClients: clients.filter(c => c.status === "Inactive").length,
                totalBusinessValue: totalValue
            }
        });

    } catch (error) {
        console.error("Client statistics error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to load client statistics."
        });
    }
});


// CREATE CLIENT
router.post("/", async (req, res) => {
    try {
        const {
            companyName,
            contactPerson,
            email,
            phone,
            clientType,
            totalBusinessValue,
            status,
            notes
        } = req.body;

        if (!companyName || !contactPerson || !phone || !clientType) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required client details."
            });
        }

        const value = Number(totalBusinessValue || 0);

        if (!Number.isFinite(value) || value < 0) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid business value."
            });
        }

        let assignedTo = req.session.userId;

        if (req.session.role === "Admin" && req.body.assignedTo) {

            if (!mongoose.Types.ObjectId.isValid(req.body.assignedTo)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid Sales Executive."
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
                    message: "Selected Sales Executive is unavailable."
                });
            }

            assignedTo = executive._id;
        }

        const client = await Client.create({
            companyName,
            contactPerson,
            email,
            phone,
            clientType,
            totalBusinessValue: value,
            status: status || "Active",
            notes,
            assignedTo,
            createdBy: req.session.userId
        });

        res.status(201).json({
            success: true,
            message: "Client created successfully.",
            client
        });

    } catch (error) {
        console.error("Create client error:", error);
        res.status(500).json({
            success: false,
            message: error.message || "Unable to create client."
        });
    }
});


// UPDATE CLIENT
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid client ID."
            });
        }

        const isAdmin = req.session.role === "Admin";

        const filter = isAdmin
            ? { _id: req.params.id }
            : {
                _id: req.params.id,
                assignedTo: req.session.userId
            };

        const allowedFields = [
            "companyName",
            "contactPerson",
            "email",
            "phone",
            "clientType",
            "totalBusinessValue",
            "status",
            "notes"
        ];

        const updateData = {};

        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                updateData[field] = req.body[field];
            }
        });

        if (updateData.totalBusinessValue !== undefined) {
            const value = Number(updateData.totalBusinessValue);

            if (!Number.isFinite(value) || value < 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid business value."
                });
            }

            updateData.totalBusinessValue = value;
        }

        if (isAdmin && req.body.assignedTo !== undefined) {

            if (!req.body.assignedTo) {
                updateData.assignedTo = null;
            } else {

                if (!mongoose.Types.ObjectId.isValid(req.body.assignedTo)) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid Sales Executive."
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
                        message: "Selected Sales Executive is unavailable."
                    });
                }

                updateData.assignedTo = executive._id;
            }
        }

        const client = await Client.findOneAndUpdate(
            filter,
            updateData,
            { new: true, runValidators: true }
        ).populate("assignedTo", "name email");

        if (!client) {
            return res.status(404).json({
                success: false,
                message: "Client not found or access denied."
            });
        }

        res.json({
            success: true,
            message: "Client updated successfully.",
            client
        });

    } catch (error) {
        console.error("Update client error:", error);
        res.status(500).json({
            success: false,
            message: error.message || "Unable to update client."
        });
    }
});


// DELETE CLIENT - ADMIN ONLY
router.delete("/:id", requireAdmin, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid client ID."
            });
        }

        const client = await Client.findByIdAndDelete(req.params.id);

        if (!client) {
            return res.status(404).json({
                success: false,
                message: "Client not found."
            });
        }

        res.json({
            success: true,
            message: "Client deleted successfully."
        });

    } catch (error) {
        console.error("Delete client error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to delete client."
        });
    }
});


module.exports = router;
