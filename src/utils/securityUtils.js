import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import validator from 'validator';

class SecurityUtils {
  // Generate cryptographically secure random string
  static generateSecureRandom(length = 32) {
    return crypto.randomBytes(length).toString('hex');
  }

  // Generate secure token for various purposes
  static generateSecureToken() {
    return crypto.randomBytes(64).toString('hex');
  }

  // Hash data with salt
  static async hashData(data, saltRounds = 12) {
    return await bcrypt.hash(data, saltRounds);
  }

  // Compare hashed data
  static async compareHashedData(data, hashed) {
    return await bcrypt.compare(data, hashed);
  }

  // Encrypt sensitive data
  static encryptData(text, key = process.env.CIPHER_KEY, iv = process.env.CIPHER_IV) {
    if (!key || !iv) {
      throw new Error('Encryption key and IV are required');
    }

    const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(key, 'hex'), Buffer.from(iv, 'hex'));
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
      encryptedData: encrypted,
      authTag: authTag.toString('hex')
    };
  }

  // Decrypt sensitive data
  static decryptData(encryptedData, authTag, key = process.env.CIPHER_KEY, iv = process.env.CIPHER_IV) {
    if (!key || !iv) {
      throw new Error('Decryption key and IV are required');
    }

    const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(key, 'hex'), Buffer.from(iv, 'hex'));
    decipher.setAuthTag(Buffer.from(authTag, 'hex'));
    
    let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }

  // Validate Nigerian phone number
  static validatePhoneNumber(phone) {
    const cleaned = phone.replace(/\s/g, '');
    const nigerianRegex = /^(\+234|0)[789][01]\d{8}$/;
    return nigerianRegex.test(cleaned);
  }

  // Format phone number to Nigerian standard
  static formatPhoneNumber(phone) {
    const cleaned = phone.replace(/\D/g, '');
    
    if (cleaned.startsWith('234') && cleaned.length === 13) {
      return `0${cleaned.slice(3)}`;
    } else if (cleaned.startsWith('+234') && cleaned.length === 14) {
      return `0${cleaned.slice(4)}`;
    } else if (cleaned.startsWith('0') && cleaned.length === 11) {
      return cleaned;
    }
    
    return phone;
  }

  // Validate email with additional checks
  static validateEmail(email) {
    if (!validator.isEmail(email)) {
      return false;
    }

    // Check for disposable email domains
    const disposableDomains = [
      'tempmail.com', 'guerrillamail.com', 'mailinator.com', 
      '10minutemail.com', 'throwaway.com', 'fake.com',
      'yopmail.com', 'trashmail.com', 'disposable.com'
    ];
    
    const domain = email.split('@')[1].toLowerCase();
    if (disposableDomains.includes(domain)) {
      return false;
    }

    return true;
  }

  // Password strength validation
  static validatePasswordStrength(password) {
    const requirements = {
      minLength: password.length >= 8,
      hasUpperCase: /[A-Z]/.test(password),
      hasLowerCase: /[a-z]/.test(password),
      hasNumbers: /\d/.test(password),
      hasSpecialChar: /[!@#$%^&*(),.?":{}|<>]/.test(password),
    };
    
    const strength = Object.values(requirements).filter(Boolean).length;
    const isStrong = strength >= 4;

    return {
      isValid: isStrong,
      score: strength,
      requirements,
      feedback: isStrong ? [] : this.getPasswordFeedback(requirements)
    };
  }

  static getPasswordFeedback(requirements) {
    const feedback = [];
    
    if (!requirements.minLength) feedback.push('Password must be at least 8 characters long');
    if (!requirements.hasUpperCase) feedback.push('Include at least one uppercase letter');
    if (!requirements.hasLowerCase) feedback.push('Include at least one lowercase letter');
    if (!requirements.hasNumbers) feedback.push('Include at least one number');
    if (!requirements.hasSpecialChar) feedback.push('Include at least one special character');
    
    return feedback;
  }

  // Sanitize input to prevent XSS
  static sanitizeInput(input) {
    if (typeof input !== 'string') return input;
    
    return input
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;')
      .replace(/\\/g, '&#x5C;')
      .replace(/`/g, '&#x60;');
  }

  // Validate and sanitize object inputs
  static sanitizeObject(obj) {
    const sanitized = {};
    
    for (const [key, value] of Object.entries(obj)) {
      if (typeof value === 'string') {
        sanitized[key] = this.sanitizeInput(value);
      } else if (Array.isArray(value)) {
        sanitized[key] = value.map(item => 
          typeof item === 'string' ? this.sanitizeInput(item) : item
        );
      } else {
        sanitized[key] = value;
      }
    }
    
    return sanitized;
  }

  // Generate transaction reference
  static generateTransactionRef(prefix = 'TXN') {
    const timestamp = Date.now().toString(36);
    const random = crypto.randomBytes(4).toString('hex');
    return `${prefix}-${timestamp}-${random}`.toUpperCase();
  }

  // Generate secure OTP
  static generateOTP(length = 6) {
    const digits = '0123456789';
    let OTP = '';
    
    for (let i = 0; i < length; i++) {
      OTP += digits[Math.floor(Math.random() * 10)];
    }
    
    return OTP;
  }

  // Check if IP address is suspicious (basic check)
  static isSuspiciousIP(ip) {
    // List of known VPN/Tor IP ranges (simplified example)
    const suspiciousRanges = [
      '185.107.56.0/24', // Example suspicious range
      '192.168.0.0/16',  // Private network
      '10.0.0.0/8',      // Private network
      '172.16.0.0/12',   // Private network
    ];
    
    // In production, integrate with IP reputation service
    return suspiciousRanges.some(range => this.isIPInRange(ip, range));
  }

  // Basic IP range check (simplified)
  static isIPInRange(ip, range) {
    // This is a simplified version - use proper IP range checking in production
    const [rangeIP, mask] = range.split('/');
    return ip.startsWith(rangeIP.split('.').slice(0, parseInt(mask) / 8).join('.'));
  }

  // Calculate password hash strength
  static calculateHashStrength(password) {
    const entropy = this.calculateEntropy(password);
    return {
      entropy,
      strength: entropy > 80 ? 'strong' : entropy > 60 ? 'medium' : 'weak',
      bits: Math.log2(Math.pow(95, password.length)) // 95 possible characters
    };
  }

  static calculateEntropy(password) {
    const charSet = new Set(password);
    const poolSize = charSet.size;
    return password.length * Math.log2(poolSize || 1);
  }
}

export default SecurityUtils;