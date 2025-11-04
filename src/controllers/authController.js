// authController
module.exports = {
  login: (req, res) => {
    res.status(200).json({ message: 'authController.login' });
  },
  logout: (req, res) => {
    res.status(200).json({ message: 'authController.logout' });
  }
};
