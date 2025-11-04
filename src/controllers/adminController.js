// adminController
module.exports = {
  dashboard: (req, res) => {
    res.status(200).json({ message: 'adminController.dashboard' });
  }
};
