// posController (ESM)
const status = (req, res) => {
  res.status(200).json({ message: 'posController.status' });
};

const processPayment = (req, res) => {
  res.status(201).json({ message: 'posController.processPayment' });
};

export default { status, processPayment };
