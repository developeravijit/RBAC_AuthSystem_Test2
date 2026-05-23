const Email = require("../model/emailSchema");
const User = require("../model/user");
const imageCleaner = require("../utils/fileCleaner");
const httpCodes = require("../utils/httpCodes");
const sendEmail = require("../utils/sendEmail");
const { userToken, getRefreshToken } = require("../utils/token");
const { registerSchema } = require("../validation/authValidation");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const cloudinary = require("../config/cloudinary");

class authController {
  async create(req, res) {
    try {
      const { error, value } = registerSchema.validate(req.body);

      if (error) {
        await imageCleaner(req.file);
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: error.details[0].message,
        });
      }

      const { name, email, password, role } = value;

      const existingUser = await User.findOne({ email });

      if (existingUser) {
        await imageCleaner(req.file);
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "Email is already registered",
        });
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const data = new User({
        name,
        email,
        password: hashedPassword,
        role,
      });

      if (req.file) {
        data.avatar = req.file.path;
        data.public_id = req.file.filename;
      }

      const result = await data.save();

      const userData = await result.toObject();

      delete userData.password;

      try {
        await sendEmail({
          user: result,
          type: "verify-email",
        });
      } catch (error) {
        console.log(error.message);
      }

      return res.status(httpCodes.created).json({
        success: true,
        message:
          userData.role === "admin"
            ? "Admin Created Successfully"
            : "User Created Successfully",
        data: userData,
      });
    } catch (error) {
      await imageCleaner(req.file);
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async verifyUser(req, res) {
    try {
      const { email, otp } = req.body;

      if (!email || !otp) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "All fields are required",
        });
      }

      const user = await User.findOne({ email });

      if (!user) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "Email is not valid",
        });
      }

      if (user.isVerified) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "User is already verified",
        });
      }

      const verifyEmail = await Email.findOne({
        userId: user._id,
        otp,
      });

      if (!verifyEmail) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "Invalid OTP",
        });
      }

      user.isVerified = true;

      await user.save();

      await Email.deleteMany({
        userId: user._id,
      });

      return res.status(httpCodes.ok).json({
        success: true,
        message: "Email is verified successfully",
      });
    } catch (error) {
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async resendOTP(req, res) {
    try {
      const { email } = req.body;

      if (!email) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "Required Email id",
        });
      }

      const user = await User.findOne({ email });
      if (!user) {
        return res.status(httpCodes.not_found).json({
          success: false,
          message: "Invalid Email id",
        });
      }

      if (user.isVerified) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "User is already verified",
        });
      }

      try {
        await sendEmail({
          user,
          type: "verify-email",
        });
      } catch (error) {
        return res.status(httpCodes.server_error).json({
          success: false,
          message: `Failed to send otp ${error.message}`,
        });
      }

      return res.status(httpCodes.ok).json({
        success: true,
        message: "New otp has sent to your email id",
      });
    } catch (error) {
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async login(req, res) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "All fields are required",
        });
      }

      const user = await User.findOne({ email });

      if (!user) {
        return res.status(httpCodes.not_found).json({
          success: false,
          message: "Invalid email id",
        });
      }

      if (!user.isActive || user.isDelete) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "User is either inactive or deleted",
        });
      }

      const isMatch = await bcrypt.compare(password, user.password);

      if (!isMatch) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "Incorrect Password",
        });
      }

      if (!user.isVerified) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "User is not verified",
        });
      }

      const accessToken = userToken(user);
      const accessRefreshToken = getRefreshToken(user);

      user.refreshToken = accessRefreshToken;

      const result = await user.save();
      const userData = await result.toObject();

      delete userData.password;
      delete userData.refreshToken;

      return res.status(httpCodes.ok).json({
        success: true,
        message:
          user.role === "super-admin"
            ? "Super Admin Login Successfully"
            : user.role === "admin"
              ? "Admin Login Successfully"
              : "User Login Successfully",
        data: userData,
        token: {
          accessToken: accessToken,
          refreshToken: accessRefreshToken,
        },
      });
    } catch (error) {
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async forgotPassword(req, res) {
    try {
      const { email, frontendUrl } = req.body;

      if (!email || !frontendUrl) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "Email and frontend url are required",
        });
      }

      const data = await User.findOne({
        email,
        isDelete: false,
        isActive: true,
        isVerified: true,
      });

      if (!data) {
        return res.status(httpCodes.not_found).json({
          success: false,
          message: "User not found",
        });
      }

      const resetToken = jwt.sign(
        {
          id: data._id,
        },
        process.env.JWT_RESET_SECRET,
        {
          expiresIn: "30m",
        },
      );

      data.resetToken = resetToken;
      await data.save();

      const resetLink = `${frontendUrl}/api/user/reset-password/${resetToken}`;

      await sendEmail({
        user: data,
        type: "reset-password",
        resetLink,
      });

      return res.status(httpCodes.ok).json({
        success: true,
        message: "Reset password link sent to your email id",
      });
    } catch (error) {
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async resetPassword(req, res) {
    try {
      const { token } = req.params;

      const { password, confirmPassword } = req.body;

      if (!password || !confirmPassword) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "All fields are required",
        });
      }

      if (password !== confirmPassword) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "Passwords do not match",
        });
      }

      const decoded = jwt.verify(token, process.env.JWT_RESET_SECRET);

      const data = await User.findOne({
        _id: decoded.id,
        resetToken: token,
      });

      if (!data) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "Invalid or expired token",
        });
      }

      const isOldPassword = await bcrypt.compare(password, data.password);

      if (isOldPassword) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "Current password and previous password cannot be same",
        });
      }

      const salt = await bcrypt.genSalt(10);

      const hashedPassword = await bcrypt.hash(password, salt);

      data.password = hashedPassword;
      data.resetToken = null;

      await data.save();

      return res.status(httpCodes.ok).json({
        success: true,
        message: "Password reset successfully",
      });
    } catch (error) {
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async newTokenGenerate(req, res) {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "Required refresh token",
        });
      }

      const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

      const data = await User.findById(decoded.id);

      if (!data) {
        return res.status(httpCodes.not_found).json({
          success: false,
          message: "User not found",
        });
      }

      if (data.refreshToken !== refreshToken) {
        return res.status(httpCodes.forbidden).json({
          success: false,
          message: "Invalid refresh token",
        });
      }

      const newAccessToken = userToken(data);

      return res.status(httpCodes.ok).json({
        success: true,
        message: "New access token generated",
        data: {
          name: data.name,
          role: data.role,
          newToken: newAccessToken,
        },
      });
    } catch (error) {
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async showUser(req, res) {
    try {
      const data = await User.find({
        isActive: true,
        isDelete: false,
        isVerified: true,
        role: { $ne: "super-admin" },
      }).select("-password -refreshToken");

      if (!data || data.length === 0) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "No user found",
        });
      }

      return res.status(httpCodes.ok).json({
        success: true,
        message: "All active user list",
        totalUser: data.length,
        data: data,
      });
    } catch (error) {
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async singleUser(req, res) {
    try {
      const id = req.params.id;
      const data = await User.findOne({
        _id: id,
        isActive: true,
        isVerified: true,
        isDelete: false,
      }).select("-password -refreshToken");

      if (!data) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "User not found",
        });
      }

      return res.status(httpCodes.ok).json({
        success: true,
        message: "User data fetched successfully",
        data: data,
      });
    } catch (error) {
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async updateUser(req, res) {
    try {
      const id = req.params.id;
      const userData = req.body;

      const data = await User.findOne({
        _id: id,
        isActive: true,
        isDelete: false,
        isVerified: true,
      });

      if (!data) {
        await imageCleaner(req.file);
        return res.status(httpCodes.not_found).json({
          success: false,
          message: "User not found",
        });
      }

      if (userData.password) {
        const salt = await bcrypt.genSalt(10);
        userData.password = await bcrypt.hash(userData.password, salt);
      }

      if (req.file) {
        if (data.public_id) {
          await cloudinary.uploader.destroy(data.public_id);
        }
        userData.avatar = req.file.path;
        userData.public_id = req.file.filename;
      }

      let existingEmail;

      if (userData.email) {
        existingEmail = await User.findOne({
          email: userData.email,
          _id: { $ne: id },
        });
      }
      if (existingEmail) {
        await imageCleaner(req.file);

        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "Email is already exist",
        });
      }

      if (userData.email && userData.email !== data.email) {
        userData.isVerified = false;

        await Email.deleteMany({
          userId: data._id,
        });
      }

      const updateUser = await User.findByIdAndUpdate(id, userData, {
        new: true,
        runValidators: true,
      }).select("-password -refreshToken");

      if (userData.email && userData.email !== data.email) {
        await sendEmail({
          user: updateUser,
          type: "verify-email",
        });
      }

      return res.status(httpCodes.ok).json({
        success: true,
        message:
          data.role === "admin"
            ? "Admin data updated successfully"
            : "User Data updated successfully",
        data: updateUser,
      });
    } catch (error) {
      await imageCleaner(req.file);
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async inactiveUser(req, res) {
    try {
      const id = req.params.id;
      const data = await User.findOne({
        _id: id,
        isDelete: false,
        isActive: true,
      });

      if (!data) {
        return res.status(httpCodes.not_found).json({
          success: false,
          message: "User not found",
        });
      }

      const userInactive = await User.findByIdAndUpdate(
        id,
        { isActive: false },
        {
          new: true,
          runValidators: true,
        },
      ).select("-password -refreshToken");

      return res.status(httpCodes.ok).json({
        success: true,
        message:
          data.role === "admin"
            ? "Admin inactive successfully"
            : "User inactive successfully",
        data: userInactive,
      });
    } catch (error) {
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async showInactiveUser(req, res) {
    try {
      const data = await User.find({
        isActive: false,
        isDelete: false,
      }).select("-password -refreshToken");

      if (!data || data.length === 0) {
        return res.status(httpCodes.not_found).json({
          success: false,
          message: "No Inactive User Found",
        });
      }

      return res.status(httpCodes.ok).json({
        success: true,
        message: "All Inactive Users",
        totalInactiveUser: data.length,
        data: data,
      });
    } catch (error) {
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async recoverInactiveUser(req, res) {
    try {
      const id = req.params.id;

      const data = await User.findOne({
        _id: id,
        isDelete: false,
        isActive: false,
      });

      if (!data) {
        return res.status(httpCodes.not_found).json({
          success: false,
          message: "Inactive User not found",
        });
      }

      const recoverUser = await User.findByIdAndUpdate(
        id,
        {
          isActive: true,
        },
        {
          new: true,
          runValidators: true,
        },
      ).select("-password -refreshToken");

      return res.status(httpCodes.ok).json({
        success: true,
        message:
          data.role === "admin"
            ? "Admin data active successfully"
            : "User Data active successfully",
        data: recoverUser,
      });
    } catch (error) {
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async deleteUser(req, res) {
    try {
      const id = req.params.id;
      const data = await User.findOne({
        _id: id,
        isVerified: true,
        isDelete: false,
      });
      if (!data) {
        return res.status(httpCodes.not_found).json({
          success: false,
          message: "User not found",
        });
      }

      const userDelete = await User.findByIdAndUpdate(
        id,
        {
          isDelete: true,
          deletedAt: new Date(),
        },
        {
          new: true,
          runValidators: true,
        },
      );

      return res.status(httpCodes.ok).json({
        success: true,
        message:
          data.role === "admin"
            ? "Admin Deleted Successfully"
            : "User Deleted Successfully",
      });
    } catch (error) {
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async showDeleteUser(req, res) {
    try {
      const data = await User.find({
        isDelete: true,
      }).select("-password -refreshToken");

      if (!data || data.length === 0) {
        return res.status(httpCodes.bad_request).json({
          success: false,
          message: "No Deleted user found",
        });
      }

      return res.status(httpCodes.ok).json({
        success: true,
        message: "Deleted User list",
        totalDeletedUser: data.length,
        data: data,
      });
    } catch (error) {
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }

  async recoverDeletedUser(req, res) {
    try {
      const id = req.params.id;

      const data = await User.findOne({
        _id: id,
        isDelete: true,
        isVerified: true,
      }).select("-password -refreshToken");

      if (!data) {
        return res.status(httpCodes.not_found).json({
          success: false,
          message: "User not found",
        });
      }

      const recoverUser = await User.findByIdAndUpdate(
        id,
        {
          isDelete: false,
          deletedAt: null,
        },
        {
          new: true,
        },
      );

      return res.status(httpCodes.ok).json({
        success: true,
        message:
          data.role === "admin"
            ? "Admin Recover Successfully"
            : "User Recover Successfully",
        data: data,
      });
    } catch (error) {
      return res.status(httpCodes.server_error).json({
        success: false,
        message: error.message,
      });
    }
  }
}

module.exports = new authController();
