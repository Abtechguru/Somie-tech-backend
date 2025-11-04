// billController
module.exports = {
  listBills: (req, res) => {
    res.status(200).json({ message: 'billController.listBills' });
  },
  payBill: (req, res) => {
    res.status(200).json({ message: 'billController.payBill' });
  }
};
