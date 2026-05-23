const jwt = require("jsonwebtoken");

const httpCodes = require("../utils/httpCodes");

const authCheck = (req, res, next) => {
  let token;

  // ================= COOKIE TOKEN =================

  if (req.cookies.token) {
    token = req.cookies.token;
  }

  // ================= BODY TOKEN =================
  else if (req.body.token) {
    token = req.body.token;
  }

  // ================= HEADER TOKEN =================
  else if (req.headers.authorization) {
    const authHeader = req.headers.authorization;

    if (authHeader.startsWith("Bearer")) {
      token = authHeader.split(" ")[1];
    } else {
      token = authHeader;
    }
  }

  if (!token) {
    return res.status(httpCodes.unauthorized).json({
      success: false,
      message: "Access Token Required",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = decoded;

    next();
  } catch (error) {
    return res.status(httpCodes.unauthorized).json({
      success: false,
      message: "Invalid or Expired Token",
    });
  }
};

module.exports = authCheck;
