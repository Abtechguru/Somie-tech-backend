export class BaseBillProvider {
  constructor(providerConfig) {
    this.providerConfig = providerConfig;
    this.name = providerConfig.name;
    this.type = providerConfig.type;
  }

  async validateAccount(accountNumber, phone = null) {
    throw new Error('validateAccount method must be implemented');
  }

  async makePayment(transactionData) {
    throw new Error('makePayment method must be implemented');
  }

  async checkStatus(transactionReference) {
    throw new Error('checkStatus method must be implemented');
  }

  calculateFee(amount, category) {
    const feePercentage = this.getFeePercentage(category);
    return (amount * feePercentage) / 100;
  }

  getFeePercentage(category) {
    const fees = {
      'airtime': 0,
      'data': 0.5,
      'electricity': 1.0,
      'cable-tv': 1.5,
      'internet': 1.0,
      'default': 1.0
    };
    return fees[category] || fees.default;
  }

  generateReference(prefix = 'BL') {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `${prefix}${timestamp}${random}`;
  }

  async simulateProviderCall(transactionData) {
    // Simulate API call to bill provider
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: Math.random() > 0.1, // 90% success rate
          reference: `PROV${Date.now()}${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
          message: 'Transaction processed successfully'
        });
      }, 2000);
    });
  }
}