// transactionController (ESM)
const listTransactions = (req, res) => {
  res.status(200).json({ message: 'transactionController.listTransactions' });
};

const createTransaction = (req, res) => {
  res.status(201).json({ message: 'transactionController.createTransaction' });
};

export default { listTransactions, createTransaction };
