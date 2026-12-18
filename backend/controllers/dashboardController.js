const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const Wallet = require('../models/Wallet');

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const createError = (message, statusCode) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const getDashboardSummary = async (req, res, next) => {
  try {
    const month =
      req.query.month === undefined ? new Date().toISOString().slice(0, 7) : req.query.month;
    if (typeof month !== 'string' || !MONTH_REGEX.test(month)) {
      return next(createError('Invalid month format. Expected YYYY-MM', 400));
    }

    const [year, monthNumber] = month.split('-').map(Number);
    const startOfMonth = new Date(Date.UTC(year, monthNumber - 1, 1));
    const startOfNextMonth = new Date(Date.UTC(year, monthNumber, 1));
    const monthFilter = {
      date: { $gte: startOfMonth, $lt: startOfNextMonth },
    };

    const [walletTotals, transactionSummary, budgets, upcomingRecurring] = await Promise.all([
      Wallet.aggregate([
        {
          $group: {
            _id: null,
            totalBalance: { $sum: '$balance' },
            walletCount: { $sum: 1 },
          },
        },
      ]),
      Transaction.aggregate([
        { $match: monthFilter },
        {
          $facet: {
            totals: [
              { $match: { type: { $in: ['income', 'expense'] } } },
              {
                $group: {
                  _id: null,
                  monthlyIncome: {
                    $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0] },
                  },
                  monthlyExpense: {
                    $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0] },
                  },
                },
              },
            ],
            categoryBreakdown: [
              { $match: { type: 'expense' } },
              {
                $group: {
                  _id: '$category',
                  total: { $sum: '$amount' },
                },
              },
              { $sort: { total: -1 } },
              { $project: { _id: 0, category: '$_id', total: 1 } },
            ],
          },
        },
      ]),
      Budget.find({ month }).lean(),
      Transaction.find({ ...monthFilter, isRecurring: true })
        .populate('walletId', 'name')
        .sort({ date: 1, createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    const totals = transactionSummary[0]?.totals[0] || {
      monthlyIncome: 0,
      monthlyExpense: 0,
    };
    const categoryBreakdown = transactionSummary[0]?.categoryBreakdown || [];
    const spendingByCategory = new Map(
      categoryBreakdown.map(({ category, total }) => [category, total])
    );
    const budgetComparison = budgets.map((budget) => {
      const spent = spendingByCategory.get(budget.category) || 0;
      return {
        category: budget.category,
        monthlyLimit: budget.monthlyLimit,
        spent,
        remaining: budget.monthlyLimit - spent,
        percentUsed: (spent / budget.monthlyLimit) * 100,
      };
    });

    res.json({
      success: true,
      data: {
        month,
        totalBalance: walletTotals[0]?.totalBalance || 0,
        walletCount: walletTotals[0]?.walletCount || 0,
        monthlyIncome: totals.monthlyIncome,
        monthlyExpense: totals.monthlyExpense,
        netCashFlow: totals.monthlyIncome - totals.monthlyExpense,
        categoryBreakdown,
        budgetComparison,
        upcomingRecurring,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDashboardSummary,
};
