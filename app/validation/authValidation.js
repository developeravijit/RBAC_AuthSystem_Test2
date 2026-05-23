const Joi = require("joi");

const registerSchema = Joi.object({
  name: Joi.string().trim().min(3).max(20).required().messages({
    "string.empty": "Name is required",
    "string.min": "Name must be at least 3 characters",
    "string.max": "Name cannot exceed 20 characters",
  }),

  email: Joi.string().trim().lowercase().email().required().messages({
    "string.empty": "Email is required",
    "string.email": "Please enter a valid email",
  }),

  password: Joi.string()
    .pattern(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
    )
    .required()
    .messages({
      "string.empty": "Password is required",
      "string.pattern.base":
        "Password must be at least 8 characters and include uppercase, lowercase, number and special character",
    }),

  role: Joi.string().valid("admin", "user").optional().messages({
    "any.only": "Role must be admin or user",
  }),
});

module.exports = {
  registerSchema,
};
