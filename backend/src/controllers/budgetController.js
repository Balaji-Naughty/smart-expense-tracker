const mongoose = require('mongoose');
const Budget = require('../models/Budget');
const { BUDGET_SCOPES } = Budget;
const Transaction = require('../models/Transaction');
const { getMonthDateRange, escapeRegex } = require('../utils/dateUtils');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const roundCurrency = (value) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

const validateAmount = (amount) => {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
    return 'Budget amount must be a positive number greater than 0';
  }
  return null;
};

const getMonthlyExpenseStats = async (userId, monthLabel) => {
  const monthRange = getMonthDateRange(monthLabel);
  if (!monthRange) {
    return { totalExpenses: 0, byCategoryLower: {} };
  }

  const rows = await Transaction.aggregate([
    {
      $match: {
        userId,
        type: 'expense',
        date: {
          $gte: monthRange.start,
          $lte: monthRange.end,
        },
      },
    },
    {
      $group: {
        _id: { $toLower: '$category' },
        total: { $sum: '$amount' },
      },
    },
  ]);

  let totalExpenses = 0;
  const byCategoryLower = {};

  for (const row of rows) {
    const key = row._id || '';
    const amount = roundCurrency(row.total);
    byCategoryLower[key] = amount;
    totalExpenses += row.total || 0;
  }

  return {
    totalExpenses: roundCurrency(totalExpenses),
    byCategoryLower,
  };
};

const enrichBudgetWithStats = (budgetDoc, stats) => {
  const budget =
    typeof budgetDoc.toJSON === 'function' ? budgetDoc.toJSON() : { ...budgetDoc };

  const spent =
    budget.scope === 'overall'
      ? stats.totalExpenses
      : stats.byCategoryLower[(budget.category || '').toLowerCase()] || 0;

  const limit = roundCurrency(budget.amount);
  const actualSpent = roundCurrency(spent);
  const remaining = roundCurrency(limit - actualSpent);
  const spendingPercentage =
    limit > 0 ? roundCurrency((actualSpent / limit) * 100) : 0;
  const isExceeded = actualSpent > limit;
  const exceededAmount = isExceeded ? roundCurrency(actualSpent - limit) : 0;

  const warning = isExceeded
    ? budget.scope === 'overall'
      ? `Overall monthly budget exceeded by ${exceededAmount.toFixed(2)} for ${budget.month}`
      : `Budget exceeded by ${exceededAmount.toFixed(2)} for ${budget.category} (${budget.month})`
    : null;

  return {
    ...budget,
    spent: actualSpent,
    remaining,
    spendingPercentage,
    isExceeded,
    exceededAmount,
    warning,
  };
};

const findDuplicateBudget = async ({ userId, month, scope, category, excludeId }) => {
  const filter = {
    userId,
    month,
    scope,
    ...(scope === 'overall'
      ? { category: null }
      : { category: { $regex: `^${escapeRegex(category)}$`, $options: 'i' } }),
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  };

  return Budget.findOne(filter);
};

const resolveScopeAndCategory = ({ scope, category }) => {
  const hasScope = scope !== undefined && scope !== null && String(scope).trim() !== '';
  const hasCategory =
    category !== undefined && category !== null && String(category).trim() !== '';

  if (scope !== undefined && scope !== null && typeof scope !== 'string') {
    return { error: 'Scope must be either "overall" or "category"' };
  }

  if (category !== undefined && category !== null && typeof category !== 'string') {
    return { error: 'Category must be a string or null' };
  }

  if (hasScope) {
    const normalizedScope = scope.trim().toLowerCase();
    if (!BUDGET_SCOPES.includes(normalizedScope)) {
      return { error: 'Scope must be either "overall" or "category"' };
    }

    if (normalizedScope === 'overall') {
      if (hasCategory) {
        return { error: 'Overall budget cannot specify a category' };
      }
      return { scope: 'overall', category: null };
    }

    if (!hasCategory) {
      return { error: 'Category is required for category-wise budgets' };
    }

    const trimmedCategory = category.trim();
    if (trimmedCategory.length > 50) {
      return { error: 'Category cannot exceed 50 characters' };
    }
    return { scope: 'category', category: trimmedCategory };
  }

  if (hasCategory) {
    const trimmedCategory = category.trim();
    if (trimmedCategory.length > 50) {
      return { error: 'Category cannot exceed 50 characters' };
    }
    return { scope: 'category', category: trimmedCategory };
  }

  return { scope: 'overall', category: null };
};

const handleBudgetError = (error, res, next) => {
  if (error.code === 11000) {
    return res.status(409).json({
      status: 'error',
      message: 'A budget for this month and scope already exists',
    });
  }

  if (error.name === 'ValidationError') {
    const messages = Object.values(error.errors).map((err) => err.message);
    return res.status(400).json({
      status: 'error',
      message: messages.join('. '),
    });
  }

  if (error.name === 'CastError') {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid identifier or field value',
    });
  }

  return next(error);
};

const createBudget = async (req, res, next) => {
  try {
    const { month, scope, category, amount } = req.body || {};

    if (month === undefined || month === null || String(month).trim() === '') {
      return res.status(400).json({
        status: 'error',
        message: 'Month is required in YYYY-MM format (e.g., 2026-12)',
      });
    }

    const monthRange = getMonthDateRange(month);
    if (!monthRange) {
      return res.status(400).json({
        status: 'error',
        message: 'Month must be in YYYY-MM format (e.g., 2026-12)',
      });
    }

    const amountError = validateAmount(amount);
    if (amountError) {
      return res.status(400).json({
        status: 'error',
        message: amountError,
      });
    }

    const resolved = resolveScopeAndCategory({ scope, category });
    if (resolved.error) {
      return res.status(400).json({
        status: 'error',
        message: resolved.error,
      });
    }

    const duplicate = await findDuplicateBudget({
      userId: req.user._id,
      month: monthRange.label,
      scope: resolved.scope,
      category: resolved.category,
    });

    if (duplicate) {
      return res.status(409).json({
        status: 'error',
        message:
          resolved.scope === 'overall'
            ? `An overall budget already exists for ${monthRange.label}`
            : `A budget for category "${resolved.category}" already exists for ${monthRange.label}`,
      });
    }

    const budget = await Budget.create({
      userId: req.user._id,
      month: monthRange.label,
      scope: resolved.scope,
      category: resolved.category,
      amount,
    });

    const stats = await getMonthlyExpenseStats(req.user._id, monthRange.label);
    const enriched = enrichBudgetWithStats(budget, stats);

    return res.status(201).json({
      status: 'success',
      message: 'Budget created successfully',
      budget: enriched,
      ...(enriched.warning ? { warning: enriched.warning } : {}),
    });
  } catch (error) {
    return handleBudgetError(error, res, next);
  }
};

const getBudgets = async (req, res, next) => {
  try {
    const monthRange = getMonthDateRange(req.query.month);
    if (!monthRange) {
      return res.status(400).json({
        status: 'error',
        message: 'month must be in YYYY-MM format (e.g., 2026-12)',
      });
    }

    const [budgets, stats] = await Promise.all([
      Budget.find({ userId: req.user._id, month: monthRange.label }).sort({
        scope: -1, // 'overall' before 'category'
        category: 1,
      }),
      getMonthlyExpenseStats(req.user._id, monthRange.label),
    ]);

    const enrichedBudgets = budgets.map((b) => enrichBudgetWithStats(b, stats));
    const overallBudget =
      enrichedBudgets.find((b) => b.scope === 'overall') || null;
    const categoryBudgets = enrichedBudgets.filter((b) => b.scope === 'category');
    const warnings = enrichedBudgets
      .filter((b) => b.isExceeded && b.warning)
      .map((b) => ({
        budgetId: b._id,
        scope: b.scope,
        category: b.category,
        exceededAmount: b.exceededAmount,
        message: b.warning,
      }));

    const totalCategoryBudgeted = roundCurrency(
      categoryBudgets.reduce((sum, b) => sum + b.amount, 0)
    );

    return res.status(200).json({
      status: 'success',
      month: monthRange.label,
      count: enrichedBudgets.length,
      summary: {
        month: monthRange.label,
        totalBudgets: enrichedBudgets.length,
        exceededCount: warnings.length,
        totalActualExpenses: stats.totalExpenses,
        totalCategoryBudgeted,
        overallBudget,
      },
      warnings,
      budgets: enrichedBudgets,
    });
  } catch (error) {
    return handleBudgetError(error, res, next);
  }
};

const getBudgetById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid budget ID',
      });
    }

    const budget = await Budget.findOne({ _id: id, userId: req.user._id });
    if (!budget) {
      return res.status(404).json({
        status: 'error',
        message: 'Budget not found',
      });
    }

    const stats = await getMonthlyExpenseStats(req.user._id, budget.month);
    const enriched = enrichBudgetWithStats(budget, stats);

    return res.status(200).json({
      status: 'success',
      budget: enriched,
      ...(enriched.warning ? { warning: enriched.warning } : {}),
    });
  } catch (error) {
    return handleBudgetError(error, res, next);
  }
};

const updateBudget = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid budget ID',
      });
    }

    const body = req.body || {};
    const allowedFields = ['month', 'scope', 'category', 'amount'];
    const hasEditableField = allowedFields.some((field) =>
      Object.prototype.hasOwnProperty.call(body, field)
    );

    if (!hasEditableField) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide at least one valid field to update',
      });
    }

    const existing = await Budget.findOne({ _id: id, userId: req.user._id });
    if (!existing) {
      return res.status(404).json({
        status: 'error',
        message: 'Budget not found',
      });
    }

    let nextMonth = existing.month;
    if (Object.prototype.hasOwnProperty.call(body, 'month')) {
      const monthRange = getMonthDateRange(body.month);
      if (!monthRange || body.month === undefined || body.month === null || String(body.month).trim() === '') {
        return res.status(400).json({
          status: 'error',
          message: 'Month must be in YYYY-MM format (e.g., 2026-12)',
        });
      }
      nextMonth = monthRange.label;
    }

    let nextAmount = existing.amount;
    if (Object.prototype.hasOwnProperty.call(body, 'amount')) {
      const amountError = validateAmount(body.amount);
      if (amountError) {
        return res.status(400).json({
          status: 'error',
          message: amountError,
        });
      }
      nextAmount = body.amount;
    }

    let nextScope = existing.scope;
    let nextCategory = existing.category;
    const scopeOrCategoryProvided =
      Object.prototype.hasOwnProperty.call(body, 'scope') ||
      Object.prototype.hasOwnProperty.call(body, 'category');

    if (scopeOrCategoryProvided) {
      const candidateScope = Object.prototype.hasOwnProperty.call(body, 'scope')
        ? body.scope
        : existing.scope;
      const candidateCategory = Object.prototype.hasOwnProperty.call(body, 'category')
        ? body.category
        : body.scope === 'overall'
          ? null
          : existing.category;

      const resolved = resolveScopeAndCategory({
        scope: candidateScope,
        category: candidateCategory,
      });

      if (resolved.error) {
        return res.status(400).json({
          status: 'error',
          message: resolved.error,
        });
      }

      nextScope = resolved.scope;
      nextCategory = resolved.category;
    }

    const duplicate = await findDuplicateBudget({
      userId: req.user._id,
      month: nextMonth,
      scope: nextScope,
      category: nextCategory,
      excludeId: existing._id,
    });

    if (duplicate) {
      return res.status(409).json({
        status: 'error',
        message:
          nextScope === 'overall'
            ? `An overall budget already exists for ${nextMonth}`
            : `A budget for category "${nextCategory}" already exists for ${nextMonth}`,
      });
    }

    existing.month = nextMonth;
    existing.scope = nextScope;
    existing.category = nextCategory;
    existing.amount = nextAmount;
    await existing.save();

    const stats = await getMonthlyExpenseStats(req.user._id, existing.month);
    const enriched = enrichBudgetWithStats(existing, stats);

    return res.status(200).json({
      status: 'success',
      message: 'Budget updated successfully',
      budget: enriched,
      ...(enriched.warning ? { warning: enriched.warning } : {}),
    });
  } catch (error) {
    return handleBudgetError(error, res, next);
  }
};

const deleteBudget = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid budget ID',
      });
    }

    const budget = await Budget.findOneAndDelete({
      _id: id,
      userId: req.user._id,
    });

    if (!budget) {
      return res.status(404).json({
        status: 'error',
        message: 'Budget not found',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Budget deleted successfully',
      deletedId: budget._id,
    });
  } catch (error) {
    return handleBudgetError(error, res, next);
  }
};

module.exports = {
  createBudget,
  getBudgets,
  getBudgetById,
  updateBudget,
  deleteBudget,
};
