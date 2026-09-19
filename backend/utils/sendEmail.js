const nodemailer = require("nodemailer");

const sendEmail = async (options) => {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  const message = {
    from: `"OpportunityHub" <${process.env.EMAIL_USER}>`,
    to:      options.email,
    subject: options.subject,
    html:    options.html || `<p>${options.message}</p>`,
    text:    options.message || "",
  };

  await transporter.sendMail(message);
};

module.exports = sendEmail;