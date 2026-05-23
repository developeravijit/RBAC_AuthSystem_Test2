const cron = require("node-cron");
const User = require("../model/user");

cron.schedule("0 * * * *", async () => {
  try {
    // 24Hours
    const hour = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const result = await User.deleteMany({
      isVerified: false,
      createdAt: {
        $lt: hour,
      },
    });

    console.log(`${result.deletedCount} unveified users deleted`);
  } catch (error) {
    console.log(error.message);
  }
});

module.exports = cron;
