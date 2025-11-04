// transactionController
module.exports = {
  listTransactions: (req, res) => {
    res.status(200).json({ message: 'transactionController.listTransactions' });
  },
  createTransaction: (req, res) => {
    res.status(201).json({ message: 'transactionController.createTransaction' });
  }
};
