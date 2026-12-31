
const Meeting = require("../models/Meeting");
const Notification = require("../models/Notification");
const User = require("../models/User");

async function checkMeetingReminders() {
    try {
        const now = new Date();

        const meetings = await Meeting.find({
            status: "Scheduled"
        });

        for (const meeting of meetings) {
            // Build meeting start date and time
            const date = new Date(meeting.meetingDate);
            const [hours, minutes] = meeting.startTime.split(":").map(Number);

            const meetingStart = new Date(
                date.getFullYear(),
                date.getMonth(),
                date.getDate(),
                hours,
                minutes,
                0
            );

            const timeDifference = meetingStart.getTime() - now.getTime();

            // Ignore meetings that have already started
            if (timeDifference <= 0) continue;

            // Get notification recipients
            const recipients = new Set([
                String(meeting.assignedTo),
                String(meeting.createdBy)
            ]);

            const creator = await User.findById(meeting.createdBy);

            if (creator && creator.role === "Sales Executive") {
                const admins = await User.find({
                    role: "Admin"
                }).select("_id");

                admins.forEach(admin => {
                    recipients.add(String(admin._id));
                });
            }

            const dateKey = meetingStart.toISOString();

            // =================================
            // REMINDER: MEETING TOMORROW
            // =================================

            const tomorrowStart = new Date(now);
            tomorrowStart.setDate(tomorrowStart.getDate() + 1);

            const isTomorrow =
                meetingStart.getFullYear() === tomorrowStart.getFullYear() &&
                meetingStart.getMonth() === tomorrowStart.getMonth() &&
                meetingStart.getDate() === tomorrowStart.getDate();

            if (isTomorrow) {
                for (const userId of recipients) {
                    const reminderKey =
                        `meeting-tomorrow-${meeting._id}-${dateKey}`;

                    await Notification.updateOne(
                        { userId, reminderKey },
                        {
                            $setOnInsert: {
                                userId,
                                title: "Meeting Tomorrow",
                                message: `Reminder: "${meeting.title}" is scheduled for tomorrow at ${meeting.startTime}.`,
                                type: "Meeting",
                                relatedId: meeting._id,
                                reminderKey,
                                link: "meetings.html"
                            }
                        },
                        { upsert: true }
                    );
                }
            }

            // =================================
            // REMINDER: MEETING IN 30 MINUTES
            // =================================

            if (timeDifference <= 30 * 60 * 1000) {
                for (const userId of recipients) {
                    const reminderKey =
                        `meeting-soon-${meeting._id}-${dateKey}`;

                    await Notification.updateOne(
                        { userId, reminderKey },
                        {
                            $setOnInsert: {
                                userId,
                                title: "Meeting Starting Soon",
                                message: `"${meeting.title}" starts in 30 minutes or less.`,
                                type: "Meeting",
                                relatedId: meeting._id,
                                reminderKey,
                                link: "meetings.html"
                            }
                        },
                        { upsert: true }
                    );
                }
            }
        }

        console.log("Meeting reminder check completed.");

    } catch (error) {
        console.error("Meeting reminder error:", error);
    }
}

module.exports = checkMeetingReminders;
