import { BaseBillProvider } from './baseProvider.js';

export class CableTvProvider extends BaseBillProvider {
  constructor(providerConfig) {
    super(providerConfig);
    this.packages = this.initializePackages();
  }

  initializePackages() {
    return {
      DSTV: {
        'Yanga': 1800,
        'Confam': 3600,
        'Compact': 7900,
        'Compact Plus': 12900,
        'Premium': 20900
      },
      GOTV: {
        'Lite': 900,
        'Jinja': 2100,
        'Jolli': 3300,
        'Max': 4300
      },
      STARTIMES: {
        'Nova': 900,
        'Basic': 1800,
        'Smart': 2600,
        'Classic': 3500
      }
    };
  }

  async validateAccount(smartCardNumber, phone = null) {
    const isValid = /^[0-9]{10,16}$/.test(smartCardNumber);
    const customerName = isValid ? `TV Subscriber ${smartCardNumber.substring(8)}` : null;
    
    // Validate package if provided
    let packageInfo = null;
    if (this.packages[this.providerConfig.code]) {
      packageInfo = Object.keys(this.packages[this.providerConfig.code])[0]; // Default package
    }
    
    return {
      isValid,
      customerName,
      smartCardNumber,
      package: packageInfo,
      provider: this.name,
      type: 'cable-tv'
    };
  }

  async makePayment(transactionData) {
    const { smartCardNumber, amount, package: packageName, customData } = transactionData;
    
    const validation = await this.validateAccount(smartCardNumber);
    if (!validation.isValid) {
      throw new Error('Invalid smart card number');
    }

    // Validate package and amount
    if (packageName && !this.validatePackage(packageName, amount)) {
      throw new Error('Invalid package or amount');
    }

    const result = await this.simulateProviderCall(transactionData);
    
    if (result.success) {
      return {
        success: true,
        providerReference: result.reference,
        smartCardNumber,
        package: packageName || validation.package,
        amount,
        validity: '30 days',
        message: 'Cable TV subscription successful'
      };
    } else {
      throw new Error('Cable TV subscription failed');
    }
  }

  validatePackage(packageName, amount) {
    const providerPackages = this.packages[this.providerConfig.code];
    return providerPackages && providerPackages[packageName] === amount;
  }

  async getPackages() {
    return this.packages[this.providerConfig.code] || {};
  }
}