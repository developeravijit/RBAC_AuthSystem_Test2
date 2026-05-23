const jwt = require("jsonwebtoken");

const pageAuth = (...roles) => {
  return (req, res, next) => {
    try {
      const token = req.cookies.token;

      if (!token) {
        return res.redirect("/dashboard/login");
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      if (roles.length && !roles.includes(decoded.role)) {
        return res.redirect("/dashboard/login");
      }

      req.user = decoded;

      next();
    } catch (error) {
      return res.redirect("/dashboard/login");
    }
  };
};

module.exports = pageAuth;
