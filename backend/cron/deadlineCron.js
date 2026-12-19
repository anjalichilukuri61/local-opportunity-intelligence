const cron = require("node-cron");
const Opportunity = require("../models/opportunity");
const User = require("../models/User");
const { PUBLIC } = require("../utils/visibility");
const sendEmail = require("../utils/sendEmail");

// Cron job runs every day at 8 AM
cron.schedule("0 8 * * *", async () => {
    try {
        const today = new Date();
        const tomorrow = new Date();
        tomorrow.setDate(today.getDate() + 1);

        // Find opportunities expiring tomorrow
        const opportunities = await Opportunity.find({
            ...PUBLIC,
            deadline: {
                $gte: today,
                $lte: tomorrow
            }
        });

        if (opportunities.length === 0) return;

        const users = await User.find();

        for (const opp of opportunities) {
            for (const user of users) {
                await sendEmail({
                    email: user.email,
                    subject: `Deadline Alert: ${opp.title}`,
                    message: `The opportunity "${opp.title}" is closing soon. Apply before ${opp.deadline.toDateString()}.`
                });
            }
        }

        console.log(`Deadline notifications sent for ${opportunities.length} opportunities.`);

    } catch (error) {
        console.error("Deadline Cron Error:", error.message);
    }
});
