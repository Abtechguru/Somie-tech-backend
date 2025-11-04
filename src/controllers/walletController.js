// walletController
module.exports = {
  getWallet: (req, res) => {
    res.status(200).json({ message: 'walletController.getWallet' });
  },
  createWallet: (req, res) => {
    res.status(201).json({ message: 'walletController.createWallet' });
  }
};
