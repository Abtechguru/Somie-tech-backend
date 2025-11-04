import { BaseBillProvider } from './baseProvider.js';

export class InternetProvider extends BaseBillProvider {
  async validateAccount(accountNumber, phone = null) {
    // Validate internet account format
    const isValid = /^[A-Z0-9]{6,12}$/i.test(accountNumber);
    const customerName = isValid ? `Internet User ${accountNumber.substring(0, 4)}` : null;
    
    return {
      isValid,
      customerName,
      accountNumber,
      provider: this.name,
      type: 'internet'
    };
  }

  async makePayment(transactionData) {
    const { accountNumber, amount, phone, customData } = transactionData;
    
    const validation = await this.validateAccount(accountNumber, phone);
    if (!validation.isValid) {
      throw new Error('Invalid internet account number');
    }

    const result = await this.simulateProviderCall(transactionData);
    
    if (result.success) {
      return {
        success: true,
        providerReference: result.reference,
        accountNumber,
        amount,
        validity: this.calculateValidity(amount),
        message: 'Internet bill payment successful'
      };
    } else {
      throw new Error('Internet bill payment failed');
    }
  }

  calculateValidity(amount) {
    // Calculate validity period based on amount
    const plans = {
      1000: '7 days',
      2500: '15 days',
      5000: '30 days',
      8000: '60 days',
      15000: '90 days'
    };
    
    return plans[amount] || '30 days';
  }
}