// smsService: placeholder for sending SMS messages
// Replace with a real provider (Twilio, Nexmo) integration later.
async function sendSMS({ to, message }) {
  // simulate async send
  await new Promise((r) => setTimeout(r, 120));
  return {
    success: true,
    id: `sms_${Date.now()}`,
    to,
    message
  };
}

module.exports = { sendSMS };
