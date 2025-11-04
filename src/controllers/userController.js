// userController
module.exports = {
  getUsers: (req, res) => {
    res.status(200).json({ message: 'userController.getUsers' });
  },
  getUserById: (req, res) => {
    res.status(200).json({ message: 'userController.getUserById', id: req.params.id });
  }
};
