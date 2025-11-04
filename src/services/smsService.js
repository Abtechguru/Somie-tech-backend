// smsService: placeholder for sending SMS messages
// Replace with a real provider (Twilio, Nexmo) integration later.
export const sendSMS = async ({ to, message }) => {
  // simulate async send
  await new Promise((r) => setTimeout(r, 120));
  return {
    success: true,
    id: `sms_${Date.now()}`,
    to,
    message,
  };
};

export default { sendSMS };
