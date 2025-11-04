export const BILL_PROVIDERS = {
  AIRTIME: {
    MTN: { code: 'MTN', name: 'MTN Nigeria', type: 'airtime' },
    AIRTEL: { code: 'AIRTEL', name: 'Airtel Nigeria', type: 'airtime' },
    GLO: { code: 'GLO', name: 'Glo Nigeria', type: 'airtime' },
    '9MOBILE': { code: '9MOBILE', name: '9mobile', type: 'airtime' }
  },
  DATA: {
    MTN_DATA: { code: 'MTN_DATA', name: 'MTN Data', type: 'data' },
    AIRTEL_DATA: { code: 'AIRTEL_DATA', name: 'Airtel Data', type: 'data' },
    GLO_DATA: { code: 'GLO_DATA', name: 'Glo Data', type: 'data' },
    '9MOBILE_DATA': { code: '9MOBILE_DATA', name: '9mobile Data', type: 'data' }
  },
  ELECTRICITY: {
    IKEDC: { code: 'IKEDC', name: 'Ikeja Electric', type: 'electricity' },
    EKEDC: { code: 'EKEDC', name: 'Eko Electric', type: 'electricity' },
    AEDC: { code: 'AEDC', name: 'Abuja Electric', type: 'electricity' },
    KEDCO: { code: 'KEDCO', name: 'Kano Electric', type: 'electricity' }
  },
  CABLE_TV: {
    DSTV: { code: 'DSTV', name: 'DStv', type: 'cable-tv' },
    GOTV: { code: 'GOTV', name: 'GOtv', type: 'cable-tv' },
    STARTIMES: { code: 'STARTIMES', name: 'StarTimes', type: 'cable-tv' }
  },
  INTERNET: {
    SPECTRANET: { code: 'SPECTRANET', name: 'Spectranet', type: 'internet' },
    SWIFT: { code: 'SWIFT', name: 'Swift Networks', type: 'internet' }
  }
};

export const BILL_CATEGORIES = {
  AIRTIME: 'airtime',
  DATA: 'data',
  ELECTRICITY: 'electricity',
  CABLE_TV: 'cable-tv',
  INTERNET: 'internet',
  WATER: 'water',
  EDUCATION: 'education'
};

export const TRANSACTION_FEES = {
  AIRTIME: 0, // 0% fee
  DATA: 0.5, // 0.5% fee
  ELECTRICITY: 1.0, // 1% fee
  CABLE_TV: 1.5, // 1.5% fee
  INTERNET: 1.0, // 1% fee
  DEFAULT: 1.0 // 1% default fee
};