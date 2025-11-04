import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const userSchema = new mongoose.Schema({
  firstName: { type: String, trim: true },
  lastName: { type: String, trim: true },
  email: { type: String, lowercase: true, trim: true, index: true },
  phone: { type: String, trim: true, index: true },
  password: { type: String, select: false },
  wallet: { type: mongoose.Schema.Types.ObjectId, ref: 'Wallet' },
  emailVerified: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  loginAttempts: { type: Number, default: 0, select: false },
  lockUntil: Date,
  twoFactorEnabled: { type: Boolean, default: false },
  twoFactorSecret: { type: String, select: false },
  passwordChangedAt: Date,
  emailVerificationToken: String,
  emailVerificationExpires: Date,
  passwordResetToken: String,
  passwordResetExpires: Date,
  createdAt: { type: Date, default: Date.now },
  loginHistory: [{ ipAddress: String, userAgent: String, timestamp: Date }],
}, { timestamps: true });

// Hash password before save if modified
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  this.passwordChangedAt = Date.now();
  next();
});

// Instance methods
userSchema.methods.correctPassword = async function(candidatePassword, userPassword) {
  if (!userPassword) return false;
  return bcrypt.compare(candidatePassword, userPassword);
};

userSchema.methods.createEmailVerificationToken = function() {
  const token = crypto.randomBytes(32).toString('hex');
  this.emailVerificationToken = crypto.createHash('sha256').update(token).digest('hex');
  this.emailVerificationExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
  return token;
};

userSchema.methods.createPasswordResetToken = function() {
  const token = crypto.randomBytes(32).toString('hex');
  this.passwordResetToken = crypto.createHash('sha256').update(token).digest('hex');
  this.passwordResetExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
  return token;
};

userSchema.methods.incrementLoginAttempts = async function() {
  this.loginAttempts = (this.loginAttempts || 0) + 1;
  // Lock after 5 attempts for 1 hour
  if (this.loginAttempts >= 5) {
    this.lockUntil = new Date(Date.now() + 60 * 60 * 1000);
    this.loginAttempts = 0;
  }
  await this.save();
};

userSchema.methods.isLocked = function() {
  return this.lockUntil && this.lockUntil > Date.now();
};

userSchema.methods.changedPasswordAfter = function(JWTTimestamp) {
  if (this.passwordChangedAt) {
    const changedTimestamp = parseInt(this.passwordChangedAt.getTime() / 1000, 10);
    return JWTTimestamp < changedTimestamp;
  }
  return false;
};

export default mongoose.model('User', userSchema);

/*
  NOTE: This is a lightweight placeholder User model created to allow the
  application to start during development. Replace or enhance this with
  your full production User model (validations, indexes, hooks, relations)
  when available.
*/
