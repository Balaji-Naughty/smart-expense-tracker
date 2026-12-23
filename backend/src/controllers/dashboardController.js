const Transaction = require('../models/Transaction');
const { getMonthDateRange } = require('../utils/dateUtils');

const roundCurrency = (value) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

const extractTotals = (rows = []) => {
  let income = 0;
  let expenses = 0;
  let count = 0;

  for (const row of rows) {
    if (row._id === 'income') {
      income = row.total || 0;
      count += row.count || 0;
    } else if (row._id === 'expense') {
      expenses = row.total || 0;
      count += row.count || 0;
    }
  }

  return {
    income: roundCurrency(income),
    expenses: roundCurrency(expenses),
    balance: roundCurrency(income - expenses),
    count,
  };
};

const getDashboardSummary = async (req, res, next) => {
  try {
    const monthRange = getMonthDateRange(req.query.month);
    if (!monthRange) {
      return res.status(400).json({
        status: 'error',
        message: 'month must be in YYYY-MM format (e.g., 2026-12)',
      });
    }

    const userId = req.user._id;

    const [result] = await Transaction.aggregate([
      { $match: { userId } },
      {
        $facet: {
          totalsByType: [
            {
              $group: {
                _id: '$type',
                total: { $sum: '$amount' },
                count: { $sum: 1 },
              },
            },
          ],
          expensesByCategory: [
            { $match: { type: 'expense' } },
            {
              $group: {
                _id: '$category',
                total: { $sum: '$amount' },
                count: { $sum: 1 },
              },
            },
            { $sort: { total: -1, _id: 1 } },
          ],
          currentMonthTotals: [
            {
              $match: {
                date: {
                  $gte: monthRange.start,
                  $lte: monthRange.end,
                },
              },
            },
            {
              $group: {
                _id: '$type',
                total: { $sum: '$amount' },
                count: { $sum: 1 },
              },
            },
          ],
          recentTransactions: [
            { $sort: { date: -1, createdAt: -1 } },
            { $limit: 5 },
            { $project: { __v: 0 } },
          ],
        },
      },
    ]);

    const allTime = extractTotals(result?.totalsByType);
    const currentMonth = extractTotals(result?.currentMonthTotals);

    const expensesByCategory = (result?.expensesByCategory || []).map((item) => {
      const total = roundCurrency(item.total);
      const percentage =
        allTime.expenses > 0
          ? roundCurrency((total / allTime.expenses) * 100)
          : 0;

      return {
        category: item._id,
        total,
        count: item.count || 0,
        percentage,
      };
    });

    const recentTransactions = result?.recentTransactions || [];

    return res.status(200).json({
      status: 'success',
      summary: {
        totalIncome: allTime.income,
        totalExpenses: allTime.expenses,
        availableBalance: allTime.balance,
        transactionCount: allTime.count,
        currentMonth: {
          month: monthRange.label,
          income: currentMonth.income,
          expenses: currentMonth.expenses,
          balance: currentMonth.balance,
          transactionCount: currentMonth.count,
        },
        expensesByCategory,
        recentTransactions,
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getDashboardSummary,
};
