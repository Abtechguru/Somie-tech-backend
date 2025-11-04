// userController (ESM)
const getUsers = (req, res) => {
  res.status(200).json({ message: 'userController.getUsers' });
};

const getUserById = (req, res) => {
  res.status(200).json({ message: 'userController.getUserById', id: req.params.id });
};

const profile = (req, res) => {
  res.status(200).json({ message: 'userController.profile' });
};

const updateProfile = (req, res) => {
  res.status(200).json({ message: 'userController.updateProfile' });
};

export default {
  getUsers,
  getUserById,
  profile,
  updateProfile,
};
