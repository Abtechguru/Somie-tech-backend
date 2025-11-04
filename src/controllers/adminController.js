// adminController (ESM)
const dashboard = (req, res) => {
  res.status(200).json({ message: 'adminController.dashboard' });
};

export default {
  dashboard,
};
