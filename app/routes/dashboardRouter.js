const express = require("express");

const dashboardController = require("../controller/dashboardController");

const pageAuth = require("../middleware/pageAuth");

const uploadFile = require("../middleware/cloudinaryMiddleware");

const dashboardRouter = express.Router();

dashboardRouter.get("/login", dashboardController.loginPage);

dashboardRouter.post(
  "/register-user",
  uploadFile.single("avatar"),
  dashboardController.register,
);

dashboardRouter.post("/login-user", dashboardController.login);

dashboardRouter.get("/verify-email", dashboardController.verifyEmailPage);

dashboardRouter.post("/verify-email", dashboardController.verifyEmail);

dashboardRouter.post("/resend-otp", dashboardController.resendVerificationOTP);

dashboardRouter.get(
  "/user",
  pageAuth("user"),
  dashboardController.userDashboard,
);

dashboardRouter.post(
  "/inactive-user/:id",
  pageAuth("admin", "super-admin"),
  dashboardController.inactiveUserPage,
);

dashboardRouter.post(
  "/delete-user/:id",
  pageAuth("admin", "super-admin"),
  dashboardController.deleteUserPage,
);

dashboardRouter.get(
  "/admin",
  pageAuth("admin", "super-admin"),
  dashboardController.adminDashboard,
);

dashboardRouter.post(
  "/recover-inactive/:id",
  pageAuth("admin", "super-admin"),
  dashboardController.recoverInactivePage,
);

dashboardRouter.get(
  "/super-admin",
  pageAuth("super-admin"),
  dashboardController.superAdminDashboard,
);

dashboardRouter.post(
  "/recover-deleted/:id",
  pageAuth("admin", "super-admin"),
  dashboardController.recoverDeletedPage,
);

dashboardRouter.get(
  "/edit-user/:id",
  pageAuth("admin", "super-admin"),
  dashboardController.editUserPage,
);

dashboardRouter.post(
  "/update-user/:id",
  pageAuth("admin", "super-admin"),
  uploadFile.single("avatar"),
  dashboardController.updateUserPage,
);

dashboardRouter.get(
  "/create-user",
  pageAuth("super-admin"),
  dashboardController.createUserPage,
);

dashboardRouter.post(
  "/create-admin",
  pageAuth("super-admin"),
  dashboardController.createAdmin,
);

dashboardRouter.get("/profile", pageAuth(), dashboardController.profilePage);

dashboardRouter.get(
  "/edit-profile",
  pageAuth(),
  dashboardController.editProfilePage,
);

dashboardRouter.post(
  "/update-profile",
  pageAuth(),
  uploadFile.single("avatar"),
  dashboardController.updateProfile,
);

dashboardRouter.get(
  "/all-users",
  pageAuth("admin", "super-admin"),
  dashboardController.allUsers,
);

dashboardRouter.get(
  "/inactive-users",
  pageAuth("admin", "super-admin"),
  dashboardController.inactiveUsers,
);

dashboardRouter.get(
  "/deleted-users",
  pageAuth("admin", "super-admin"),
  dashboardController.deletedUsers,
);

dashboardRouter.get("/forgot-password", dashboardController.forgotPasswordPage);

dashboardRouter.post("/forgot-password", dashboardController.forgotPassword);

dashboardRouter.get(
  "/reset-password/:token",
  dashboardController.resetPasswordPage,
);

dashboardRouter.post(
  "/reset-password/:token",
  dashboardController.resetPassword,
);

dashboardRouter.get("/logout", dashboardController.logout);

module.exports = dashboardRouter;
