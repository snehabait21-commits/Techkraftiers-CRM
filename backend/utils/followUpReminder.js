const Lead = require("../models/Lead");
const User = require("../models/User");
const Notification = require("../models/Notification");

async function checkFollowUpReminders() {
    try {
        console.log("Checking follow-up reminders...");

        const now = new Date();

        // Start of today
        const startOfToday = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate()
        );

        // End of today
        const endOfToday = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate() + 1
        );

        // Find leads whose follow-up is due or overdue
        const leads = await Lead.find({
            nextFollowUp: {
                $ne: null,
                $lt: endOfToday
            },
            status: {
                $nin: ["Converted", "Lost"]
            },
            assignedTo: {
                $ne: null
            }
        });

        for (const lead of leads) {

            const assignedUser = await User.findById(lead.assignedTo);

            if (!assignedUser) continue;

            const isOverdue = lead.nextFollowUp < startOfToday;

            const reminderDate = lead.nextFollowUp
                .toISOString()
                .split("T")[0];

            const reminderKey = `followup-${lead._id}-${reminderDate}`;

            const title = isOverdue
                ? "Overdue Follow-up"
                : "Follow-up Due Today";

            const message = isOverdue
                ? `Follow-up for "${lead.companyName}" is overdue. Please contact the customer.`
                : `Follow-up for "${lead.companyName}" is due today.`;

            const recipients = [
                assignedUser._id
            ];

            // Admin users also receive follow-up reminders
            const admins = await User.find({
                role: "Admin"
            }).select("_id");

            admins.forEach(admin => {
                recipients.push(admin._id);
            });

            for (const userId of recipients) {

                await Notification.updateOne(
                    {
                        userId,
                        reminderKey
                    },
                    {
                        $setOnInsert: {
                            userId,
                            title,
                            message,
                            type: "Follow-up",
                            relatedId: lead._id,
                            reminderKey,
                            link: "leads.html"
                        }
                    },
                    {
                        upsert: true
                    }
                );

            }
        }

        console.log("Follow-up reminder check completed.");

    } catch (error) {
        console.error("Follow-up reminder error:", error);
    }
}

module.exports = checkFollowUpReminders;