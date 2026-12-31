
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const session = require("express-session");

require("dotenv").config();

const app = express();

// CORS Configuration
app.use(cors({
    origin: process.env.FRONTEND_URL || "http://127.0.0.1:5500",
    credentials: true
}));

app.use(express.json());

// Trust Render Proxy
app.set("trust proxy", 1);

// Session Configuration
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 24 * 60 * 60 * 1000
    }
}));

// API Routes
const leadRoutes = require("./routes/leads");
const authRoutes = require("./routes/auth");
const teamRoutes = require("./routes/team");
const quotationRoutes = require("./routes/quotations");
const invoiceRoutes = require("./routes/invoices");
const dealRoutes = require("./routes/deals");
const clientRoutes = require("./routes/clients");
const serviceRoutes = require("./routes/services");
const meetingRoutes = require("./routes/meetings");
const activityRoutes = require("./routes/activities");
const notificationRoutes = require("./routes/notifications");
const checkFollowUpReminders = require("./utils/followUpReminder");
const checkMeetingReminders = require("./utils/meetingReminder");

app.use("/api/leads", leadRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/team", teamRoutes);
app.use("/api/quotations", quotationRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/deals", dealRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/meetings", meetingRoutes);
app.use("/api/activities", activityRoutes);
app.use("/api/notifications", notificationRoutes);

// Home Route
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Techkraftiers CRM API is running!"
    });
});

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
    console.log("MongoDB Connected Successfully!");

    // Check follow-up reminders when server starts
    checkFollowUpReminders();

    // Check follow-up reminders every hour
    setInterval(() => {
        checkFollowUpReminders();
    }, 60 * 60 * 1000);

    // =====================================
// AUTOMATIC MEETING REMINDERS
// =====================================

checkMeetingReminders();

setInterval(() => {
    checkMeetingReminders();
}, 60 * 1000);

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
        console.log(`CRM Server running on port ${PORT}`);
    });
})
