import { BaseBillProvider } from './baseProvider.js';

export class AirtimeProvider extends BaseBillProvider {
  async validateAccount(phoneNumber) {
    // Validate phone number format
    const isValid = /^(\\+234|0)[789][01]\\d{8}$/.test(phoneNumber);
    
    return {
      isValid,
      phoneNumber: this.normalizePhoneNumber(phoneNumber),
      provider: this.detectProvider(phoneNumber),
      type: 'airtime'
    };
  }

  async makePayment(transactionData) {
    const { phoneNumber, amount } = transactionData;
    
    const validation = await this.validateAccount(phoneNumber);
    if (!validation.isValid) {
      throw new Error('Invalid phone number');
    }

    const result = await this.simulateProviderCall(transactionData);
    
    if (result.success) {
      return {
        success: true,
        providerReference: result.reference,
        phoneNumber: validation.phoneNumber,
        amount: amount,
        message: 'Airtime top-up successful'
      };
    } else {
      throw new Error('Airtime top-up failed');
    }
  }

  normalizePhoneNumber(phone) {
    return phone.replace(/^0/, '+234');
  }

  detectProvider(phone) {
    const normalized = this.normalizePhoneNumber(phone);
    if (normalized.includes('+23470') || normalized.includes('+23480') || normalized.includes('+23490')) return 'MTN';
    if (normalized.includes('+23481') || normalized.includes('+23491')) return 'GLO';
    if (normalized.includes('+23482') || normalized.includes('+23492')) return 'AIRTEL';
    if (normalized.includes('+23483') || normalized.includes('+23493')) return '9MOBILE';
    return 'UNKNOWN';
  }
}