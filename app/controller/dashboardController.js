const jwt = require("jsonwebtoken");

const bcrypt = require("bcrypt");
const cloudinary = require("../config/cloudinary");

const User = require("../model/user");
const Email = require("../model/emailSchema");
const imageCleaner = require("../utils/fileCleaner");
const sendEmail = require("../utils/sendEmail");

class dashboardController {
  async loginPage(req, res) {
    res.render("loginPage");
  }

  async register(req, res) {
    try {
      const { name, email, password, role } = req.body;

      if (!name || !email || !password) {
        await imageCleaner(req.file);
        req.flash("error", "All fields required");
        return res.redirect("/dashboard/login");
      }

      const userExists = await User.findOne({ email });
      if (userExists) {
        await imageCleaner(req.file);
        req.flash("error", "Email already registered");
        return res.redirect("/dashboard/login");
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const userData = {
        name,
        email,
        password: hashedPassword,
        role: role || "user",
      };

      if (req.file) {
        userData.avatar = req.file.path;
        userData.public_id = req.file.filename;
      }

      const newUser = new User(userData);
      const savedUser = await newUser.save();

      try {
        await sendEmail({
          user: savedUser,
          type: "verify-email",
        });
      } catch (emailError) {
        console.log("Email sending failed:", emailError.message);
      }

      return res.redirect(
        `/dashboard/verify-email?email=${encodeURIComponent(savedUser.email)}`,
      );
    } catch (error) {
      await imageCleaner(req.file);
      req.flash("error", error.message);
      return res.redirect("/dashboard/login");
    }
  }

  async verifyEmailPage(req, res) {
    const email = req.query.email || "";

    if (!email) {
      req.flash("error", "Email is required for verification.");
      return res.redirect("/dashboard/login");
    }

    res.render("verifyEmail", {
      user: req.user,
      email,
    });
  }

  async verifyEmail(req, res) {
    try {
      const { email, otp } = req.body;

      if (!email || !otp) {
        req.flash("error", "Email and OTP are required.");
        return res.redirect(
          `/dashboard/verify-email?email=${encodeURIComponent(email || "")}`,
        );
      }

      const user = await User.findOne({ email });
      if (!user) {
        req.flash("error", "Email is not valid.");
        return res.redirect("/dashboard/login");
      }

      if (user.isVerified) {
        req.flash("success", "Email is already verified. Please login.");
        return res.redirect("/dashboard/login");
      }

      const verifyEmail = await Email.findOne({
        userId: user._id,
        otp,
      });

      if (!verifyEmail) {
        req.flash("error", "Invalid OTP.");
        return res.redirect(
          `/dashboard/verify-email?email=${encodeURIComponent(email)}`,
        );
      }

      user.isVerified = true;
      await user.save();
      await Email.deleteMany({ userId: user._id });

      const token = jwt.sign(
        {
          id: user._id,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
          role: user.role,
        },
        process.env.JWT_SECRET,
        { expiresIn: "1d" },
      );

      res.cookie("token", token, {
        httpOnly: true,
        path: "/",
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000,
      });

      if (user.role === "super-admin") {
        return res.redirect("/dashboard/super-admin");
      }
      if (user.role === "admin") {
        return res.redirect("/dashboard/admin");
      }
      return res.redirect("/dashboard/user");
    } catch (error) {
      req.flash("error", error.message);
      return res.redirect(
        `/dashboard/verify-email?email=${encodeURIComponent(req.body.email || "")}`,
      );
    }
  }

  async resendVerificationOTP(req, res) {
    try {
      const { email } = req.body;

      if (!email) {
        req.flash("error", "Email is required to resend OTP.");
        return res.redirect("/dashboard/login");
      }

      const user = await User.findOne({ email });
      if (!user) {
        req.flash("error", "Email is not valid.");
        return res.redirect("/dashboard/login");
      }

      if (user.isVerified) {
        req.flash("success", "Email already verified. Please login.");
        return res.redirect("/dashboard/login");
      }

      try {
        await sendEmail({ user, type: "verify-email" });
        req.flash("success", "A new OTP has been sent to your email.");
      } catch (sendError) {
        console.log("OTP resend failed:", sendError.message);
        req.flash("error", "Unable to resend OTP. Please try again later.");
      }

      return res.redirect(
        `/dashboard/verify-email?email=${encodeURIComponent(email)}`,
      );
    } catch (error) {
      req.flash("error", error.message);
      return res.redirect("/dashboard/login");
    }
  }

  async login(req, res) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        req.flash("error", "All fields required");

        return res.redirect("/dashboard/login");
      }

      const user = await User.findOne({ email });

      if (!user) {
        req.flash("error", "Invalid email");

        return res.redirect("/dashboard/login");
      }

      if (!user.isVerified) {
        req.flash("error", "User not verified");

        return res.redirect("/dashboard/login");
      }

      if (!user.isActive || user.isDelete) {
        req.flash("error", "User inactive or deleted");

        return res.redirect("/dashboard/login");
      }

      const isMatch = await bcrypt.compare(password, user.password);

      if (!isMatch) {
        req.flash("error", "Incorrect password");

        return res.redirect("/dashboard/login");
      }

      const token = jwt.sign(
        {
          id: user._id,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
          role: user.role,
        },
        process.env.JWT_SECRET,
        {
          expiresIn: "1d",
        },
      );

      res.cookie("token", token, {
        httpOnly: true,
        path: "/",
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000,
      });

      if (user.role === "super-admin") {
        return res.redirect("/dashboard/super-admin");
      }

      if (user.role === "admin") {
        return res.redirect("/dashboard/admin");
      }

      return res.redirect("/dashboard/user");
    } catch (error) {
      req.flash("error", error.message);

      return res.redirect("/dashboard/login");
    }
  }

  async userDashboard(req, res) {
    const user = await User.findById(req.user.id).select(
      "-password -refreshToken",
    );
    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/dashboard/login");
    }

    res.render("userDashboard", {
      user,
    });
  }

  async adminDashboard(req, res) {
    const user = await User.findById(req.user.id).select(
      "-password -refreshToken",
    );
    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/dashboard/login");
    }

    res.render("adminDashboard", {
      user,
    });
  }

  async superAdminDashboard(req, res) {
    const user = await User.findById(req.user.id).select(
      "-password -refreshToken",
    );
    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/dashboard/login");
    }

    if (!user.role) {
      user.role = req.user.role;
    }

    res.render("superAdminDashboard", {
      user,
    });
  }

  async logout(req, res) {
    res.clearCookie("token", {
      httpOnly: true,
    });

    req.flash("success", "Logged out successfully");
    return res.redirect("/dashboard/login");
  }

  async forgotPasswordPage(req, res) {
    res.render("forgotPassword");
  }

  async forgotPassword(req, res) {
    try {
      const { email } = req.body;

      if (!email) {
        req.flash("error", "Email is required");
        return res.redirect("/dashboard/forgot-password");
      }

      const user = await User.findOne({ email });

      if (!user) {
        req.flash("error", "Email not found");
        return res.redirect("/dashboard/forgot-password");
      }

      const resetToken = jwt.sign(
        { id: user._id },
        process.env.JWT_RESET_SECRET,
        { expiresIn: "30m" },
      );

      user.resetToken = resetToken;
      await user.save();

      try {
        await sendEmail({
          user,
          type: "reset-password",
          resetLink: `http://localhost:${process.env.PORT || 4500}/dashboard/reset-password/${resetToken}`,
        });
      } catch (emailError) {
        console.log("Email sending failed:", emailError.message);
      }

      req.flash("success", "Reset link sent to your email. Check your inbox.");
      return res.redirect("/dashboard/login");
    } catch (error) {
      req.flash("error", error.message);
      return res.redirect("/dashboard/forgot-password");
    }
  }

  async resetPasswordPage(req, res) {
    const { token } = req.params;

    try {
      jwt.verify(token, process.env.JWT_RESET_SECRET);
      res.render("resetPassword", { token });
    } catch (error) {
      req.flash("error", "Invalid or expired reset link");
      return res.redirect("/dashboard/login");
    }
  }

  async resetPassword(req, res) {
    try {
      const { token } = req.params;
      const { password, confirmPassword } = req.body;

      if (!password || !confirmPassword) {
        req.flash("error", "All fields required");
        return res.redirect(`/dashboard/reset-password/${token}`);
      }

      if (password !== confirmPassword) {
        req.flash("error", "Passwords do not match");
        return res.redirect(`/dashboard/reset-password/${token}`);
      }

      const decoded = jwt.verify(token, process.env.JWT_RESET_SECRET);
      const user = await User.findById(decoded.id);

      if (!user || user.resetToken !== token) {
        req.flash("error", "Invalid or expired reset link");
        return res.redirect("/dashboard/login");
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      user.password = hashedPassword;
      user.resetToken = null;
      await user.save();

      req.flash("success", "Password reset successfully. Please login.");
      return res.redirect("/dashboard/login");
    } catch (error) {
      req.flash("error", error.message);
      return res.redirect("/dashboard/login");
    }
  }
  async allUsers(req, res) {
    const users = await User.find({
      isDelete: false,
      isActive: true,
    });

    res.render("allUsers", {
      users,
      user: req.user,
    });
  }

  async inactiveUsers(req, res) {
    const users = await User.find({
      isActive: false,
      isDelete: false,
    });

    res.render("inactiveUsers", {
      users,
      user: req.user,
    });
  }

  async deletedUsers(req, res) {
    const users = await User.find({
      isDelete: true,
    });

    res.render("deletedUsers", {
      users,
      user: req.user,
    });
  }

  async createUserPage(req, res) {
    res.render("createUser", {
      user: req.user,
    });
  }

  async createAdmin(req, res) {
    try {
      const { name, email, password, role } = req.body;

      if (!name || !email || !password) {
        req.flash("error", "Name, email, and password are required");
        return res.redirect("/dashboard/create-admin");
      }

      const existingUser = await User.findOne({ email });
      if (existingUser) {
        req.flash("error", "Email is already registered");
        return res.redirect("/dashboard/create-admin");
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const newRole =
        role && (role === "admin" || role === "user") ? role : "user";

      await User.create({
        name,
        email,
        password: hashedPassword,
        role: newRole,
        isVerified: true,
      });

      req.flash(
        "success",
        `${newRole.charAt(0).toUpperCase() + newRole.slice(1)} created successfully`,
      );
      return res.redirect("/dashboard/all-users");
    } catch (error) {
      req.flash("error", error.message);
      return res.redirect("/dashboard/create-admin");
    }
  }

  async editUserPage(req, res) {
    try {
      const userData = await User.findById(req.params.id);
      if (!userData) {
        req.flash("error", "User not found");
        return res.redirect("/dashboard/all-users");
      }

      res.render("editUser", {
        user: req.user,
        editUser: userData,
      });
    } catch (error) {
      req.flash("error", error.message);
      return res.redirect("/dashboard/all-users");
    }
  }

  async updateUserPage(req, res) {
    try {
      const { name, email, role } = req.body;
      const id = req.params.id;
      const userData = await User.findById(id);

      if (!userData) {
        req.flash("error", "User not found");
        return res.redirect("/dashboard/all-users");
      }

      if (!name || !email || !role) {
        req.flash("error", "All fields are required");
        return res.redirect(`/dashboard/edit-user/${id}`);
      }

      const existingEmail = await User.findOne({
        email,
        _id: { $ne: id },
      });
      if (existingEmail) {
        req.flash("error", "Email is already used by another user");
        return res.redirect(`/dashboard/edit-user/${id}`);
      }

      userData.name = name;
      userData.email = email;
      userData.role = role;

      if (req.file) {
        if (userData.public_id) {
          try {
            await cloudinary.uploader.destroy(userData.public_id);
          } catch (destroyError) {
            console.log("Cloudinary destroy failed:", destroyError.message);
          }
        }

        userData.avatar = req.file.path;
        userData.public_id = req.file.filename;
      }

      await userData.save();

      req.flash("success", "User updated successfully");
      return res.redirect("/dashboard/all-users");
    } catch (error) {
      req.flash("error", error.message);
      return res.redirect(`/dashboard/edit-user/${req.params.id}`);
    }
  }

  async inactiveUserPage(req, res) {
    try {
      const userData = await User.findOne({
        _id: req.params.id,
        role: { $ne: "super-admin" },
        isDelete: false,
        isActive: true,
      });
      if (!userData) {
        req.flash("error", "User not found or already inactive");
        return res.redirect("/dashboard/all-users");
      }

      userData.isActive = false;
      await userData.save();

      req.flash("success", "User marked inactive");
      return res.redirect("/dashboard/all-users");
    } catch (error) {
      req.flash("error", error.message);
      return res.redirect("/dashboard/all-users");
    }
  }

  async deleteUserPage(req, res) {
    try {
      const userData = await User.findOne({
        _id: req.params.id,
        role: { $ne: "super-admin" },
        isDelete: false,
      });
      if (!userData) {
        req.flash("error", "User not found or already deleted");
        return res.redirect("/dashboard/all-users");
      }

      userData.isDelete = true;
      userData.deletedAt = new Date();
      await userData.save();

      req.flash("success", "User deleted successfully");
      return res.redirect("/dashboard/all-users");
    } catch (error) {
      req.flash("error", error.message);
      return res.redirect("/dashboard/all-users");
    }
  }

  async recoverInactivePage(req, res) {
    try {
      const userData = await User.findOne({
        _id: req.params.id,
        isActive: false,
        isDelete: false,
      });
      if (!userData) {
        req.flash("error", "Inactive user not found");
        return res.redirect("/dashboard/inactive-users");
      }

      userData.isActive = true;
      await userData.save();

      req.flash("success", "User recovered successfully");
      return res.redirect("/dashboard/inactive-users");
    } catch (error) {
      req.flash("error", error.message);
      return res.redirect("/dashboard/inactive-users");
    }
  }

  async recoverDeletedPage(req, res) {
    try {
      const userData = await User.findOne({
        _id: req.params.id,
        isDelete: true,
      });
      if (!userData) {
        req.flash("error", "Deleted user not found");
        return res.redirect("/dashboard/deleted-users");
      }

      userData.isDelete = false;
      userData.deletedAt = null;
      await userData.save();

      req.flash("success", "User recovered successfully");
      return res.redirect("/dashboard/deleted-users");
    } catch (error) {
      req.flash("error", error.message);
      return res.redirect("/dashboard/deleted-users");
    }
  }

  async profilePage(req, res) {
    try {
      const user = await User.findById(req.user.id).select(
        "-password -refreshToken",
      );
      if (!user) {
        req.flash("error", "User not found");
        return res.redirect("/dashboard/login");
      }

      res.render("profile", {
        user: user,
      });
    } catch (error) {
      req.flash("error", error.message);
      return res.redirect("/dashboard/login");
    }
  }

  async editProfilePage(req, res) {
    try {
      const user = await User.findById(req.user.id).select(
        "-password -refreshToken",
      );
      if (!user) {
        req.flash("error", "User not found");
        return res.redirect("/dashboard/login");
      }

      res.render("editProfile", {
        user: req.user,
        editUser: user,
      });
    } catch (error) {
      req.flash("error", error.message);
      return res.redirect("/dashboard/login");
    }
  }

  async updateProfile(req, res) {
    try {
      const id = req.user.id;
      const { name, email, password } = req.body;

      const userData = await User.findById(id);
      if (!userData) {
        if (req.file) await imageCleaner(req.file);
        req.flash("error", "User not found");
        return res.redirect("/dashboard/edit-profile");
      }

      if (email && email !== userData.email) {
        const existing = await User.findOne({ email, _id: { $ne: id } });
        if (existing) {
          if (req.file) await imageCleaner(req.file);
          req.flash("error", "Email is already in use");
          return res.redirect("/dashboard/edit-profile");
        }
        userData.isVerified = false;
        // send verification email
        try {
          await sendEmail({ user: userData, type: "verify-email" });
        } catch (e) {
          console.log("Email send failed:", e.message);
        }
      }

      if (password) {
        const salt = await bcrypt.genSalt(10);
        userData.password = await bcrypt.hash(password, salt);
      }

      userData.name = name || userData.name;
      userData.email = email || userData.email;

      if (req.file) {
        if (userData.public_id) {
          try {
            await cloudinary.uploader.destroy(userData.public_id);
          } catch (e) {
            console.log("Cloudinary destroy failed:", e.message);
          }
        }
        userData.avatar = req.file.path;
        userData.public_id = req.file.filename;
      }

      await userData.save();

      req.flash("success", "Profile updated successfully");
      return res.redirect("/dashboard/profile");
    } catch (error) {
      if (req.file) await imageCleaner(req.file);
      req.flash("error", error.message);
      return res.redirect("/dashboard/edit-profile");
    }
  }
}

module.exports = new dashboardController();
