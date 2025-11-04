import { BaseBillProvider } from './baseProvider.js';

export class ElectricityProvider extends BaseBillProvider {
  constructor(providerConfig) {
    super(providerConfig);
    this.meterTypes = ['prepaid', 'postpaid'];
  }

  async validateAccount(meterNumber, phone = null) {
    // Simulate meter validation
    const isValid = /^\d{11}$/.test(meterNumber); // Basic validation
    const customerName = isValid ? `Customer ${meterNumber.substring(7)}` : null;
    
    return {
      isValid,
      customerName,
      meterNumber,
      provider: this.name,
      type: 'electricity'
    };
  }

  async makePayment(transactionData) {
    const { meterNumber, amount, phone, customData } = transactionData;
    
    // Validate meter
    const validation = await this.validateAccount(meterNumber, phone);
    if (!validation.isValid) {
      throw new Error('Invalid meter number');
    }

    // Simulate payment processing
    const result = await this.simulateProviderCall(transactionData);
    
    if (result.success) {
      return {
        success: true,
        providerReference: result.reference,
        token: this.generateToken(amount),
        units: this.calculateUnits(amount),
        customerName: validation.customerName,
        message: 'Electricity payment successful'
      };
    } else {
      throw new Error('Electricity payment failed');
    }
  }

  generateToken(amount) {
    const randomToken = Math.random().toString(36).substring(2, 14).toUpperCase();
    return `${randomToken}${amount}`;
  }

  calculateUnits(amount) {
    // Simplified unit calculation
    const rate = 45; // Naira per unit
    return (amount / rate).toFixed(2);
  }
}