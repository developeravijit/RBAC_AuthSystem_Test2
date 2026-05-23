const express = require("express");
const userRouter = require("./userRouter");
const dashboardRouter = require("./dashboardRouter");

const router = express.Router();

// RBAC Auth API Router
router.use("/api/user", userRouter);

// Dashboard Router
router.use("/dashboard", dashboardRouter);



module.exports = router;
