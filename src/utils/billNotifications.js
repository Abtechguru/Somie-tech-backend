export class BillNotificationService {
  async sendBillPaymentSuccess(user, transaction, providerResponse) {
    const { email, phone } = user;
    const { type, provider, amount, reference } = transaction;

    const message = {
      email: {
        subject: `Bill Payment Successful - ${reference}`,
        body: this.generateSuccessEmail(user, transaction, providerResponse)
      },
      sms: this.generateSuccessSMS(transaction, providerResponse)
    };

    // Integrate with your email/SMS service
    await this.sendEmail(email, message.email);
    await this.sendSMS(phone, message.sms);
  }

  async sendBillPaymentFailure(user, transaction, error) {
    const { email, phone } = user;
    const { type, provider, amount, reference } = transaction;

    const message = {
      email: {
        subject: `Bill Payment Failed - ${reference}`,
        body: this.generateFailureEmail(user, transaction, error)
      },
      sms: this.generateFailureSMS(transaction, error)
    };

    await this.sendEmail(email, message.email);
    await this.sendSMS(phone, message.sms);
  }

  generateSuccessEmail(user, transaction, providerResponse) {
    return `
      <h2>Bill Payment Successful</h2>
      <p>Hello ${user.name},</p>
      <p>Your ${transaction.type} payment has been completed successfully.</p>
      
      <h3>Transaction Details:</h3>
      <ul>
        <li><strong>Reference:</strong> ${transaction.reference}</li>
        <li><strong>Provider:</strong> ${transaction.provider}</li>
        <li><strong>Amount:</strong> ₦${transaction.amount.toLocaleString()}</li>
        <li><strong>Recipient:</strong> ${transaction.recipient}</li>
        <li><strong>Provider Reference:</strong> ${providerResponse.providerReference}</li>
        <li><strong>Date:</strong> ${new Date().toLocaleString()}</li>
      </ul>
      
      <p>Thank you for using our service.</p>
    `;
  }

  generateSuccessSMS(transaction, providerResponse) {
    return `Bill payment successful. ${transaction.type} - ${transaction.provider}. Amount: ₦${transaction.amount}. Ref: ${transaction.reference}. Provider Ref: ${providerResponse.providerReference}`;
  }

  generateFailureEmail(user, transaction, error) {
    return `
      <h2>Bill Payment Failed</h2>
      <p>Hello ${user.name},</p>
      <p>Your ${transaction.type} payment could not be processed.</p>
      
      <h3>Transaction Details:</h3>
      <ul>
        <li><strong>Reference:</strong> ${transaction.reference}</li>
        <li><strong>Provider:</strong> ${transaction.provider}</li>
        <li><strong>Amount:</strong> ₦${transaction.amount.toLocaleString()}</li>
        <li><strong>Error:</strong> ${error.message}</li>
      </ul>
      
      <p>Your wallet has been refunded. Please try again or contact support.</p>
    `;
  }

  generateFailureSMS(transaction, error) {
    return `Bill payment failed. ${transaction.type} - ${transaction.provider}. Amount: ₦${transaction.amount}. Ref: ${transaction.reference}. Error: ${error.message}. Your wallet has been refunded.`;
  }

  async sendEmail(to, emailData) {
    // Integrate with your email service (SendGrid, AWS SES, etc.)
    console.log('Sending email to:', to, emailData);
    // Implementation depends on your email service
  }

  async sendSMS(to, message) {
    // Integrate with your SMS service (Twilio, etc.)
    console.log('Sending SMS to:', to, message);
    // Implementation depends on your SMS service
  }
}