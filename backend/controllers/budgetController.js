const Budget = require('../models/Budget');

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const createError = (message, statusCode) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

// GET /api/budgets?month=YYYY-MM
const getBudgets = async (req, res, next) => {
  try {
    const { month } = req.query;
    const filter = {};

    if (month) {
      if (!MONTH_REGEX.test(month)) {
        return next(createError('Invalid month format. Expected YYYY-MM', 400));
      }
      filter.month = month;
    }

    const budgets = await Budget.find(filter).sort({ month: -1, category: 1 });
    res.json({ success: true, data: budgets });
  } catch (err) {
    next(err);
  }
};

// POST /api/budgets (upsert by category + month)
const upsertBudget = async (req, res, next) => {
  try {
    const { category, month, monthlyLimit } = req.body;

    if (!category || typeof category !== 'string' || !category.trim()) {
      return next(createError('category is required', 400));
    }

    if (!month || !MONTH_REGEX.test(month)) {
      return next(createError('month is required in YYYY-MM format', 400));
    }

    const parsedLimit = Number(monthlyLimit);
    if (!Number.isFinite(parsedLimit) || parsedLimit < 1) {
      return next(createError('monthlyLimit must be a number of at least 1', 400));
    }

    const trimmedCategory = category.trim();

    const budget = await Budget.findOneAndUpdate(
      { category: trimmedCategory, month },
      {
        $set: {
          category: trimmedCategory,
          month,
          monthlyLimit: parsedLimit,
        },
      },
      {
        returnDocument: 'after',
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    res.json({ success: true, data: budget });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/budgets/:id
const deleteBudget = async (req, res, next) => {
  try {
    const budget = await Budget.findByIdAndDelete(req.params.id);

    if (!budget) {
      return next(createError('Budget not found', 404));
    }

    res.json({
      success: true,
      message: 'Budget deleted successfully',
      data: budget,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getBudgets,
  upsertBudget,
  deleteBudget,
};
