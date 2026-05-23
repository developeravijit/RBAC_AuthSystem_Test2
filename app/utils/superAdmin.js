const bcrypt = require("bcrypt");
const User = require("../model/user");

const superAdmin = async () => {
  try {
    const adminExist = await User.findOne({ role: "super-admin" });
    console.log(`Super Admin Data: ${adminExist}`);

    if (adminExist) {
      console.log("Super admin is already exist");
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(
      process.env.SUPER_ADMIN_PASSWORD,
      salt,
    );

    const data = await User.create({
      name: "Super Admin",
      email: process.env.SUPER_ADMIN_EMAIL,
      password: hashedPassword,
      role: "super-admin",
      isVerified: true,
    });
    console.log(`Super admin: ${data}`);
  } catch (error) {
    console.log(error.message);
  }
};

module.exports = superAdmin;
