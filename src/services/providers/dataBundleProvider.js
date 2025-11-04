import { BaseBillProvider } from './baseProvider.js';

export class DataBundleProvider extends BaseBillProvider {
  constructor(providerConfig) {
    super(providerConfig);
    this.dataPlans = this.initializeDataPlans();
  }

  initializeDataPlans() {
    return {
      MTN_DATA: [
        { name: '500MB', validity: '1 day', amount: 200 },
        { name: '1GB', validity: '1 day', amount: 300 },
        { name: '2GB', validity: '2 days', amount: 500 },
        { name: '5GB', validity: '7 days', amount: 1500 },
        { name: '10GB', validity: '30 days', amount: 3000 }
      ],
      AIRTEL_DATA: [
        { name: '500MB', validity: '1 day', amount: 200 },
        { name: '1GB', validity: '1 day', amount: 300 },
        { name: '2GB', validity: '3 days', amount: 500 },
        { name: '5GB', validity: '14 days', amount: 1500 }
      ],
      GLO_DATA: [
        { name: '1.25GB', validity: '1 day', amount: 300 },
        { name: '2.5GB', validity: '2 days', amount: 500 },
        { name: '5.8GB', validity: '7 days', amount: 1500 }
      ],
      '9MOBILE_DATA': [
        { name: '1GB', validity: '1 day', amount: 300 },
        { name: '2.5GB', validity: '3 days', amount: 500 },
        { name: '4GB', validity: '7 days', amount: 1500 }
      ]
    };
  }

  async validateAccount(phoneNumber) {
    const isValid = /^(\\+234|0)[789][01]\\d{8}$/.test(phoneNumber);
    
    return {
      isValid,
      phoneNumber: this.normalizePhoneNumber(phoneNumber),
      provider: this.detectProvider(phoneNumber),
      type: 'data'
    };
  }

  async makePayment(transactionData) {
    const { phoneNumber, amount, planName, customData } = transactionData;
    
    const validation = await this.validateAccount(phoneNumber);
    if (!validation.isValid) {
      throw new Error('Invalid phone number');
    }

    // Validate data plan
    const selectedPlan = this.validateDataPlan(amount, planName);
    if (!selectedPlan) {
      throw new Error('Invalid data plan or amount');
    }

    const result = await this.simulateProviderCall(transactionData);
    
    if (result.success) {
      return {
        success: true,
        providerReference: result.reference,
        phoneNumber: validation.phoneNumber,
        plan: selectedPlan.name,
        amount: selectedPlan.amount,
        validity: selectedPlan.validity,
        message: 'Data bundle purchase successful'
      };
    } else {
      throw new Error('Data bundle purchase failed');
    }
  }

  validateDataPlan(amount, planName) {
    const plans = this.dataPlans[this.providerConfig.code] || [];
    return plans.find(plan => 
      plan.amount === amount && (!planName || plan.name === planName)
    );
  }

  async getDataPlans() {
    return this.dataPlans[this.providerConfig.code] || [];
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