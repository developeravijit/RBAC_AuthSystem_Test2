const transporter = require("../config/email");
const Email = require("../model/emailSchema");

const sendEmail = async ({ user, type = "verify-email", resetLink = "" }) => {
  try {
    // ================= VERIFY EMAIL OTP =================

    if (type === "verify-email") {
      await Email.deleteMany({
        userId: user._id,
      });

      const otp = Math.floor(100000 + Math.random() * 900000);

      const email = new Email({
        userId: user._id,
        otp,
      });

      await email.save();

      await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: user.email,
        subject: "Verify Your Email Address | Secure OTP Verification",

        text: `Your OTP is ${otp}`,

        html: `
        <!DOCTYPE html>
        <html>

        <head>
          <meta charset="UTF-8" />
          <title>Email Verification</title>
        </head>

        <body style="
          margin:0;
          padding:0;
          background:#f4f7fb;
          font-family:Arial,sans-serif;
        ">

          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td align="center">

                <table
                  width="500"
                  cellpadding="0"
                  cellspacing="0"
                  style="
                    background:#ffffff;
                    margin:40px auto;
                    border-radius:14px;
                    overflow:hidden;
                    box-shadow:0 4px 20px rgba(0,0,0,0.08);
                  "
                >

                  <tr>
                    <td style="
                      background:#111827;
                      padding:30px;
                      text-align:center;
                      color:#ffffff;
                    ">
                      <h1>Email Verification</h1>
                    </td>
                  </tr>

                  <tr>
                    <td style="
                      padding:40px;
                      color:#374151;
                    ">

                      <h2>Hello ${user.name},</h2>

                      <p>
                        Please use the OTP below
                        to verify your email.
                      </p>

                      <div style="
                        margin:35px 0;
                        text-align:center;
                      ">

                        <span style="
                          display:inline-block;
                          padding:18px 40px;
                          background:#f3f4f6;
                          border-radius:12px;
                          font-size:34px;
                          font-weight:bold;
                          letter-spacing:10px;
                          color:#111827;
                        ">
                          ${otp}
                        </span>

                      </div>

                      <p>
                        This OTP is valid for
                        <strong>15 minutes</strong>.
                      </p>

                    </td>
                  </tr>

                </table>

              </td>
            </tr>
          </table>

        </body>
        </html>
        `,
      });

      return otp;
    }

    // ================= RESET PASSWORD =================

    if (type === "reset-password") {
      await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: user.email,
        subject: "Reset Your Password",

        text: `Reset your password: ${resetLink}`,

        html: `
        <!DOCTYPE html>
        <html>

        <head>
          <meta charset="UTF-8" />
          <title>Reset Password</title>
        </head>

        <body style="
          margin:0;
          padding:0;
          background:#f4f7fb;
          font-family:Arial,sans-serif;
        ">

          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td align="center">

                <table
                  width="500"
                  cellpadding="0"
                  cellspacing="0"
                  style="
                    background:#ffffff;
                    margin:40px auto;
                    border-radius:14px;
                    overflow:hidden;
                    box-shadow:0 4px 20px rgba(0,0,0,0.08);
                  "
                >

                  <tr>
                    <td style="
                      background:#111827;
                      padding:30px;
                      text-align:center;
                      color:#ffffff;
                    ">
                      <h1>Reset Password</h1>
                    </td>
                  </tr>

                  <tr>
                    <td style="
                      padding:40px;
                      color:#374151;
                    ">

                      <h2>Hello ${user.name},</h2>

                      <p>
                        Click the button below
                        to reset your password.
                      </p>

                      <div style="
                        margin:35px 0;
                        text-align:center;
                      ">

                        <a
                          href="${resetLink}"
                          style="
                            display:inline-block;
                            padding:14px 30px;
                            background:#111827;
                            color:#ffffff;
                            text-decoration:none;
                            border-radius:10px;
                            font-size:16px;
                            font-weight:bold;
                          "
                        >
                          Reset Password
                        </a>

                      </div>

                      <p>
                        This link is valid for
                        <strong>30 minutes</strong>.
                      </p>

                    </td>
                  </tr>

                </table>

              </td>
            </tr>
          </table>

        </body>
        </html>
        `,
      });

      return true;
    }
  } catch (error) {
    console.log(error.message);
  }
};

module.exports = sendEmail;
