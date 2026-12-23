const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const parseDateInput = (value, { endOfDay = false } = {}) => {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) {
      return null;
    }

    if (DATE_ONLY_REGEX.test(trimmed)) {
      const [year, month, day] = trimmed.split('-').map(Number);
      const parsed = endOfDay
        ? new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999))
        : new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));

      if (
        parsed.getUTCFullYear() !== year ||
        parsed.getUTCMonth() !== month - 1 ||
        parsed.getUTCDate() !== day
      ) {
        return NaN;
      }

      return parsed;
    }
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return NaN;
  }

  return parsed;
};

const isValidDate = (date) => date instanceof Date && !Number.isNaN(date.getTime());

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const getMonthDateRange = (monthInput) => {
  let year;
  let month;

  if (monthInput === undefined || monthInput === null || monthInput === '') {
    const now = new Date();
    year = now.getUTCFullYear();
    month = now.getUTCMonth() + 1;
  } else {
    if (typeof monthInput !== 'string') {
      return null;
    }
    const trimmed = monthInput.trim();
    if (!MONTH_REGEX.test(trimmed)) {
      return null;
    }
    const parts = trimmed.split('-').map(Number);
    year = parts[0];
    month = parts[1];
  }

  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  const label = `${year}-${String(month).padStart(2, '0')}`;

  return { year, month, label, start, end };
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = {
  DATE_ONLY_REGEX,
  MONTH_REGEX,
  parseDateInput,
  isValidDate,
  getMonthDateRange,
  escapeRegex,
};
