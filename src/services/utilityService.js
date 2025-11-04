// utilityService: miscellaneous helpers used across services/controllers
function formatCurrency(amount, currency = 'USD') {
  // Very small formatter; for production use Intl.NumberFormat
  return `${currency} ${Number(amount).toFixed(2)}`;
}

function generateReference(prefix = 'ref') {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 9000 + 1000)}`;
}

module.exports = { formatCurrency, generateReference };
