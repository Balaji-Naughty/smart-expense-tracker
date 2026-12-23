const Transaction = require('../models/Transaction');
const { TRANSACTION_TYPES } = Transaction;
const {
  getMonthDateRange,
  parseDateInput,
  isValidDate,
  escapeRegex,
} = require('../utils/dateUtils');
const { transactionsToCsv } = require('../utils/csvExporter');

const roundCurrency = (value) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

const formatDateOnly = (date) => date.toISOString().slice(0, 10);

const buildReportFilter = (userId, query = {}) => {
  const { month, startDate, endDate, type, category } = query;

  const hasMonth = month !== undefined && String(month).trim() !== '';
  const hasStart = startDate !== undefined && String(startDate).trim() !== '';
  const hasEnd = endDate !== undefined && String(endDate).trim() !== '';

  let rangeStart = null;
  let rangeEnd = null;
  let monthLabel = null;

  if (hasMonth) {
    const monthRange = getMonthDateRange(String(month));
    if (!monthRange) {
      return { error: 'month must be in YYYY-MM format (e.g., 2026-12)' };
    }
    rangeStart = monthRange.start;
    rangeEnd = monthRange.end;
    monthLabel = monthRange.label;
  } else if (!hasStart && !hasEnd) {
    const currentMonth = getMonthDateRange();
    rangeStart = currentMonth.start;
    rangeEnd = currentMonth.end;
    monthLabel = currentMonth.label;
  }

  let parsedStart = null;
  let parsedEnd = null;

  if (hasStart) {
    parsedStart = parseDateInput(String(startDate));
    if (!isValidDate(parsedStart)) {
      return { error: 'startDate must be a valid date' };
    }
  }

  if (hasEnd) {
    parsedEnd = parseDateInput(String(endDate), { endOfDay: true });
    if (!isValidDate(parsedEnd)) {
      return { error: 'endDate must be a valid date' };
    }
  }

  if (parsedStart && parsedEnd && parsedStart > parsedEnd) {
    return { error: 'startDate cannot be after endDate' };
  }

  if (parsedStart) {
    rangeStart = rangeStart && rangeStart > parsedStart ? rangeStart : parsedStart;
  }

  if (parsedEnd) {
    rangeEnd = rangeEnd && rangeEnd < parsedEnd ? rangeEnd : parsedEnd;
  }

  if (rangeStart && rangeEnd && rangeStart > rangeEnd) {
    return { error: 'The provided date range does not overlap the selected month' };
  }

  const filter = { userId };
  const dateFilter = {};
  if (rangeStart) dateFilter.$gte = rangeStart;
  if (rangeEnd) dateFilter.$lte = rangeEnd;
  if (Object.keys(dateFilter).length > 0) {
    filter.date = dateFilter;
  }

  if (type !== undefined && String(type).trim() !== '') {
    const normalizedType = String(type).trim().toLowerCase();
    if (!TRANSACTION_TYPES.includes(normalizedType)) {
      return { error: 'type must be either "income" or "expense"' };
    }
    filter.type = normalizedType;
  }

  if (category !== undefined && String(category).trim() !== '') {
    const escapedCategory = escapeRegex(String(category).trim());
    filter.category = { $regex: `^${escapedCategory}$`, $options: 'i' };
  }

  const label =
    monthLabel && !hasStart && !hasEnd
      ? monthLabel
      : rangeStart && rangeEnd
        ? `${formatDateOnly(rangeStart)}_to_${formatDateOnly(rangeEnd)}`
        : rangeStart
          ? `from_${formatDateOnly(rangeStart)}`
          : rangeEnd
            ? `until_${formatDateOnly(rangeEnd)}`
            : 'all';

  return {
    filter,
    meta: {
      month: monthLabel,
      startDate: rangeStart ? formatDateOnly(rangeStart) : null,
      endDate: rangeEnd ? formatDateOnly(rangeEnd) : null,
      label,
    },
  };
};

const getMonthlyReport = async (req, res, next) => {
  try {
    const built = buildReportFilter(req.user._id, req.query);
    if (built.error) {
      return res.status(400).json({
        status: 'error',
        message: built.error,
      });
    }

    const { filter, meta } = built;

    const [result] = await Transaction.aggregate([
      { $match: filter },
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
          transactions: [
            { $sort: { date: -1, createdAt: -1 } },
            { $project: { __v: 0 } },
          ],
        },
      },
    ]);

    let totalIncome = 0;
    let totalExpenses = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const row of result?.totalsByType || []) {
      if (row._id === 'income') {
        totalIncome = row.total || 0;
        incomeCount = row.count || 0;
      } else if (row._id === 'expense') {
        totalExpenses = row.total || 0;
        expenseCount = row.count || 0;
      }
    }

    const roundedIncome = roundCurrency(totalIncome);
    const roundedExpenses = roundCurrency(totalExpenses);
    const availableBalance = roundCurrency(roundedIncome - roundedExpenses);
    const transactionCount = incomeCount + expenseCount;
    const savingsRate =
      roundedIncome > 0
        ? roundCurrency((availableBalance / roundedIncome) * 100)
        : 0;

    const expensesByCategory = (result?.expensesByCategory || []).map((item) => {
      const total = roundCurrency(item.total);
      const percentage =
        roundedExpenses > 0
          ? roundCurrency((total / roundedExpenses) * 100)
          : 0;

      return {
        category: item._id,
        total,
        count: item.count || 0,
        percentage,
      };
    });

    return res.status(200).json({
      status: 'success',
      report: {
        period: {
          month: meta.month,
          startDate: meta.startDate,
          endDate: meta.endDate,
        },
        summary: {
          totalIncome: roundedIncome,
          totalExpenses: roundedExpenses,
          availableBalance,
          transactionCount,
          incomeCount,
          expenseCount,
          savingsRate,
        },
        expensesByCategory,
        transactions: result?.transactions || [],
      },
    });
  } catch (error) {
    return next(error);
  }
};

const exportReportCsv = async (req, res, next) => {
  try {
    const built = buildReportFilter(req.user._id, req.query);
    if (built.error) {
      return res.status(400).json({
        status: 'error',
        message: built.error,
      });
    }

    const { filter, meta } = built;

    const transactions = await Transaction.find(filter)
      .sort({ date: 1, createdAt: 1 })
      .lean();

    const csvContent = transactionsToCsv(transactions);
    const safeFilename = `expense-report-${meta.label}.csv`.replace(
      /[^a-zA-Z0-9._-]/g,
      '_'
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeFilename}"`
    );

    return res.status(200).send(csvContent);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  buildReportFilter,
  getMonthlyReport,
  exportReportCsv,
};
