require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const router = require("./app/routes");
const DbConnect = require("./app/config/db");
const superAdmin = require("./app/utils/superAdmin");
const path = require("path");
require("./app/cron/deleteFakeUser");

const app = express();

// Database Connected
DbConnect();

// Create Super Admin
superAdmin();

// Security Middleware
app.use(
  helmet({
    contentSecurityPolicy: false,
  }),
);

// Cookie and session support
const cookieParser = require("cookie-parser");

const session = require("express-session");

const flash = require("connect-flash");

// CORS
app.use(cors());

app.use(cookieParser());

app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
  }),
);

app.use(flash());

app.use((req, res, next) => {
  res.locals.success = req.flash("success");

  res.locals.error = req.flash("error");

  next();
});

// EJS Setup
app.set("view engine", "ejs");
app.set("views", "views");
app.set("views", path.join(__dirname, "views"));

// Static Folder
app.use(express.static("public"));
app.use(express.urlencoded({ extended: true }));

// Body Parser
app.use(express.json());

// Router config
app.use(router);

const PORT = process.env.PORT || 4500;

app.listen(PORT, () => {
  console.log(`Port is running on ${PORT}`);
});
