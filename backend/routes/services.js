
const express = require("express");
const mongoose = require("mongoose");

const Service = require("../models/Service");
const { requireLogin, requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.use(requireLogin);


// GET ALL SERVICES
router.get("/", async (req, res) => {
    try {
        const services = await Service.find().sort({ createdAt: -1 });

        res.json({
            success: true,
            count: services.length,
            services
        });

    } catch (error) {
        console.error("Load services error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to load services."
        });
    }
});


// GET SERVICE STATISTICS
router.get("/stats", async (req, res) => {
    try {
        const services = await Service.find();

        res.json({
            success: true,
            stats: {
                totalServices: services.length,
                activeServices: services.filter(s => s.status === "Active").length,
                inactiveServices: services.filter(s => s.status === "Inactive").length,
                totalServiceValue: services.reduce(
                    (sum, s) => sum + Number(s.price || 0), 0
                )
            }
        });

    } catch (error) {
        console.error("Service statistics error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to load service statistics."
        });
    }
});


// CREATE SERVICE - ADMIN ONLY
router.post("/", requireAdmin, async (req, res) => {
    try {
        const {
            serviceName,
            category,
            description,
            price,
            billingType,
            status
        } = req.body;

        if (!serviceName || !category || price === undefined || price === "") {
            return res.status(400).json({
                success: false,
                message: "Please provide all required service details."
            });
        }

        const servicePrice = Number(price);

        if (!Number.isFinite(servicePrice) || servicePrice < 0) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid service price."
            });
        }

        const service = await Service.create({
            serviceName,
            category,
            description,
            price: servicePrice,
            billingType: billingType || "One Time",
            status: status || "Active",
            createdBy: req.session.userId
        });

        res.status(201).json({
            success: true,
            message: "Service created successfully.",
            service
        });

    } catch (error) {
        console.error("Create service error:", error);
        res.status(500).json({
            success: false,
            message: error.message || "Unable to create service."
        });
    }
});


// UPDATE SERVICE - ADMIN ONLY
router.put("/:id", requireAdmin, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid service ID."
            });
        }

        const allowedFields = [
            "serviceName",
            "category",
            "description",
            "price",
            "billingType",
            "status"
        ];

        const updateData = {};

        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                updateData[field] = req.body[field];
            }
        });

        if (updateData.price !== undefined) {
            const servicePrice = Number(updateData.price);

            if (!Number.isFinite(servicePrice) || servicePrice < 0) {
                return res.status(400).json({
                    success: false,
                    message: "Please enter a valid service price."
                });
            }

            updateData.price = servicePrice;
        }

        const service = await Service.findByIdAndUpdate(
            req.params.id,
            updateData,
            { new: true, runValidators: true }
        );

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "Service not found."
            });
        }

        res.json({
            success: true,
            message: "Service updated successfully.",
            service
        });

    } catch (error) {
        console.error("Update service error:", error);
        res.status(500).json({
            success: false,
            message: error.message || "Unable to update service."
        });
    }
});


// DELETE SERVICE - ADMIN ONLY
router.delete("/:id", requireAdmin, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid service ID."
            });
        }

        const service = await Service.findByIdAndDelete(req.params.id);

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "Service not found."
            });
        }

        res.json({
            success: true,
            message: "Service deleted successfully."
        });

    } catch (error) {
        console.error("Delete service error:", error);
        res.status(500).json({
            success: false,
            message: "Unable to delete service."
        });
    }
});

module.exports = router;
