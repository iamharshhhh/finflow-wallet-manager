const express = require('express');
const {
  getWallets,
  createWallet,
  deleteWallet,
} = require('../controllers/walletController');

const router = express.Router();

router.get('/', getWallets);
router.post('/', createWallet);
router.delete('/:id', deleteWallet);

module.exports = router;
