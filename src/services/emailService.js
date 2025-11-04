// emailService: placeholder for sending emails
// Replace with a real provider (SendGrid, SES, SMTP) integration later.
async function sendEmail({ to, subject, html, text }) {
  // simulate async send
  await new Promise((r) => setTimeout(r, 150));
  return {
    success: true,
    id: `email_${Date.now()}`,
    to,
    subject
  };
}

module.exports = { sendEmail };
