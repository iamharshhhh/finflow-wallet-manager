const Wallet = require('../models/Wallet');

// Helper to create an Error with an HTTP status code
const createError = (message, statusCode) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

// GET /api/wallets
const getWallets = async (req, res, next) => {
  try {
    const wallets = await Wallet.find().sort({ createdAt: -1 });
    res.json({ success: true, data: wallets });
  } catch (err) {
    next(err);
  }
};

// POST /api/wallets
const createWallet = async (req, res, next) => {
  try {
    const { name, type, balance, currency } = req.body;

    const wallet = await Wallet.create({
      name,
      type,
      balance,
      currency,
    });

    res.status(201).json({ success: true, data: wallet });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/wallets/:id
const deleteWallet = async (req, res, next) => {
  try {
    const wallet = await Wallet.findByIdAndDelete(req.params.id);

    if (!wallet) {
      return next(createError('Wallet not found', 404));
    }

    res.json({
      success: true,
      message: 'Wallet deleted successfully',
      data: wallet,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getWallets,
  createWallet,
  deleteWallet,
};
