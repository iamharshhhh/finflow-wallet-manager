const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Wallet = require('../models/Wallet');

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const VALID_TYPES = ['income', 'expense', 'transfer'];

const createError = (message, statusCode) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

// GET /api/transactions?walletId=&type=&category=&month=YYYY-MM
const getTransactions = async (req, res, next) => {
  try {
    const { walletId, type, category, month } = req.query;
    const filter = {};

    if (walletId) {
      if (!mongoose.isValidObjectId(walletId)) {
        return next(createError('Invalid walletId format', 400));
      }
      filter.$or = [{ walletId }, { toWalletId: walletId }];
    }

    if (type) {
      if (!VALID_TYPES.includes(type)) {
        return next(
          createError('Invalid transaction type. Must be income, expense, or transfer', 400)
        );
      }
      filter.type = type;
    }

    if (category) {
      filter.category = category.trim();
    }

    if (month) {
      if (!MONTH_REGEX.test(month)) {
        return next(createError('Invalid month format. Expected YYYY-MM', 400));
      }
      const [year, mon] = month.split('-').map(Number);
      const startDate = new Date(Date.UTC(year, mon - 1, 1));
      const endDate = new Date(Date.UTC(year, mon, 1));
      filter.date = { $gte: startDate, $lt: endDate };
    }

    const transactions = await Transaction.find(filter)
      .populate('walletId', 'name type currency')
      .populate('toWalletId', 'name type currency')
      .sort({ date: -1, createdAt: -1 });

    res.json({ success: true, data: transactions });
  } catch (err) {
    next(err);
  }
};

// POST /api/transactions
const createTransaction = async (req, res, next) => {
  let sourceDebited = false;
  let destinationCredited = false;
  let sourceDelta = 0;
  let parsedAmount = 0;
  const {
    type,
    amount,
    category,
    walletId,
    toWalletId,
    date,
    note,
    isRecurring,
  } = req.body;

  try {
    parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return next(createError('Amount must be a positive number greater than 0', 400));
    }

    if (!walletId) {
      return next(createError('walletId is required', 400));
    }

    if (!mongoose.isValidObjectId(walletId)) {
      return next(createError('Invalid walletId format', 400));
    }

    if (type === 'transfer') {
      if (!toWalletId) {
        return next(createError('toWalletId is required for transfer transactions', 400));
      }
      if (!mongoose.isValidObjectId(toWalletId)) {
        return next(createError('Invalid toWalletId format', 400));
      }
      if (String(toWalletId) === String(walletId)) {
        return next(createError('Cannot transfer to the same wallet', 400));
      }
    }

    // Build and validate the transaction document before touching wallet balances
    const transaction = new Transaction({
      type,
      amount: parsedAmount,
      category,
      walletId,
      toWalletId: type === 'transfer' ? toWalletId : null,
      date: date || Date.now(),
      note,
      isRecurring,
    });
    await transaction.validate();

    // Verify source wallet exists
    const sourceWallet = await Wallet.findById(walletId);
    if (!sourceWallet) {
      return next(createError('Source wallet not found', 404));
    }

    // Verify destination wallet exists for transfers
    if (type === 'transfer') {
      const destWallet = await Wallet.findById(toWalletId);
      if (!destWallet) {
        return next(createError('Destination wallet not found', 404));
      }
    }

    // Apply balance updates atomically per wallet document
    if (type === 'income') {
      sourceDelta = parsedAmount;
    } else {
      sourceDelta = -parsedAmount;
    }

    const updatedSource = await Wallet.findByIdAndUpdate(
      walletId,
      { $inc: { balance: sourceDelta } },
      { returnDocument: 'after' }
    );
    if (!updatedSource) {
      return next(createError('Source wallet not found', 404));
    }
    sourceDebited = true;

    if (type === 'transfer') {
      const updatedDest = await Wallet.findByIdAndUpdate(
        toWalletId,
        { $inc: { balance: parsedAmount } },
        { returnDocument: 'after' }
      );
      if (!updatedDest) {
        // Revert source wallet before returning 404
        await Wallet.findByIdAndUpdate(walletId, { $inc: { balance: -sourceDelta } });
        sourceDebited = false;
        return next(createError('Destination wallet not found', 404));
      }
      destinationCredited = true;
    }

    await transaction.save();

    const populated = await Transaction.findById(transaction._id)
      .populate('walletId', 'name type currency')
      .populate('toWalletId', 'name type currency');

    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    // Roll back wallet balance updates if a later step failed
    try {
      if (destinationCredited) {
        await Wallet.findByIdAndUpdate(toWalletId, { $inc: { balance: -parsedAmount } });
      }
      if (sourceDebited) {
        await Wallet.findByIdAndUpdate(walletId, { $inc: { balance: -sourceDelta } });
      }
    } catch (rollbackErr) {
      console.error('Failed to roll back wallet balances:', rollbackErr);
    }
    next(err);
  }
};

// DELETE /api/transactions/:id
const deleteTransaction = async (req, res, next) => {
  try {
    const transaction = await Transaction.findById(req.params.id);

    if (!transaction) {
      return next(createError('Transaction not found', 404));
    }

    const { type, amount, walletId, toWalletId } = transaction;

    // Revert balance change(s) on the associated wallet(s)
    if (type === 'income') {
      await Wallet.findByIdAndUpdate(walletId, { $inc: { balance: -amount } });
    } else if (type === 'expense') {
      await Wallet.findByIdAndUpdate(walletId, { $inc: { balance: amount } });
    } else if (type === 'transfer') {
      await Wallet.findByIdAndUpdate(walletId, { $inc: { balance: amount } });
      if (toWalletId) {
        await Wallet.findByIdAndUpdate(toWalletId, { $inc: { balance: -amount } });
      }
    }

    await Transaction.findByIdAndDelete(transaction._id);

    res.json({
      success: true,
      message: 'Transaction deleted and wallet balance reverted',
      data: transaction,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getTransactions,
  createTransaction,
  deleteTransaction,
};
