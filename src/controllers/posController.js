// posController
module.exports = {
  status: (req, res) => {
    res.status(200).json({ message: 'posController.status' });
  },
  processPayment: (req, res) => {
    res.status(201).json({ message: 'posController.processPayment' });
  }
};
