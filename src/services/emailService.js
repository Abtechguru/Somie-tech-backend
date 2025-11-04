// emailService: placeholder for sending emails
// Replace with a real provider (SendGrid, SES, SMTP) integration later.
export const sendEmail = async ({ to, subject, _html, _text }) => {
  // simulate async send
  await new Promise((r) => setTimeout(r, 150));
  return {
    success: true,
    id: `email_${Date.now()}`,
    to,
    subject,
  };
};

export default { sendEmail };
