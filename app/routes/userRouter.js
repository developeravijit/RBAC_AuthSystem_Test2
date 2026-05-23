const express = require("express");
const authController = require("../controller/authController");
const uploadFile = require("../middleware/cloudinaryMiddleware");
const authCheck = require("../middleware/auth");
const permission = require("../middleware/permission");

const userRouter = express.Router();

userRouter.post("/create", uploadFile.single("avatar"), authController.create);

userRouter.post("/verify", authController.verifyUser);

userRouter.post("/resend-otp", authController.resendOTP);

userRouter.post("/login", authController.login);

userRouter.post("/forgot-password", authController.forgotPassword);

userRouter.post("/reset-password/:token", authController.resetPassword);

userRouter.post("/new-token", authController.newTokenGenerate);

userRouter.get(
  "/user-list",
  authCheck,
  permission("admin", "super-admin"),
  authController.showUser,
);

userRouter.get(
  "/single-user/:id",
  authCheck,
  permission("admin", "super-admin"),
  authController.singleUser,
);

userRouter.put(
  "/update-user/:id",
  uploadFile.single("avatar"),
  authController.updateUser,
);

userRouter.patch(
  "/inactive-user/:id",
  authCheck,
  permission("admin", "super-admin"),
  authController.inactiveUser,
);

userRouter.get(
  "/show-inactiveUser",
  authCheck,
  permission("admin", "super-admin"),
  authController.showInactiveUser,
);

userRouter.patch(
  "/recover-inactiveUser/:id",
  authCheck,
  permission("admin", "super-admin"),
  authController.recoverInactiveUser,
);

userRouter.delete(
  "/delete-user/:id",
  authCheck,
  permission("admin", "super-admin"),
  authController.deleteUser,
);

userRouter.get(
  "/show/deleted-user",
  authCheck,
  permission("admin", "super-admin"),
  authController.showDeleteUser,
);

userRouter.patch(
  "/recover/deleted-user/:id",
  authCheck,
  permission("admin", "super-admin"),
  authController.recoverDeletedUser,
);

module.exports = userRouter;
