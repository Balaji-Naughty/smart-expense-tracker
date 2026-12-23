const CSV_HEADERS = ['Date', 'Title', 'Type', 'Category', 'Amount', 'Description'];

const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

const sanitizeCsvCell = (value) => {
  if (value === undefined || value === null) {
    return '';
  }

  let str = String(value);

  if (FORMULA_PREFIX_REGEX.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
};

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const formatCsvDate = (dateValue) => {
  if (dateValue === undefined || dateValue === null || dateValue === '') {
    return '';
  }

  let candidate = dateValue;

  // Handle MongoDB Extended JSON date wrappers if ever passed
  if (
    typeof candidate === 'object' &&
    !(candidate instanceof Date) &&
    candidate.$date !== undefined
  ) {
    candidate =
      typeof candidate.$date === 'object' &&
      candidate.$date !== null &&
      candidate.$date.$numberLong !== undefined
        ? Number(candidate.$date.$numberLong)
        : candidate.$date;
  }

  if (candidate instanceof Date) {
    return Number.isNaN(candidate.getTime())
      ? ''
      : candidate.toISOString().slice(0, 10);
  }

  if (typeof candidate === 'string') {
    const trimmed = candidate.trim();
    if (!trimmed) {
      return '';
    }

    if (DATE_ONLY_REGEX.test(trimmed)) {
      const [year, month, day] = trimmed.split('-').map(Number);
      const parsed = new Date(Date.UTC(year, month - 1, day));
      if (
        parsed.getUTCFullYear() !== year ||
        parsed.getUTCMonth() !== month - 1 ||
        parsed.getUTCDate() !== day
      ) {
        return '';
      }
      return trimmed;
    }

    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime())
      ? ''
      : parsed.toISOString().slice(0, 10);
  }

  if (typeof candidate === 'number' && Number.isFinite(candidate)) {
    const parsed = new Date(candidate);
    return Number.isNaN(parsed.getTime())
      ? ''
      : parsed.toISOString().slice(0, 10);
  }

  return '';
};

const formatCsvAmount = (amount) => {
  const num = Number(amount);
  if (!Number.isFinite(num)) {
    return '0.00';
  }
  return num.toFixed(2);
};

const transactionsToCsv = (transactions = []) => {
  const lines = [CSV_HEADERS.join(',')];

  for (const tx of transactions) {
    const record = tx || {};
    const row = [
      formatCsvDate(record.date),
      record.title || '',
      record.type || '',
      record.category || '',
      formatCsvAmount(record.amount),
      record.description || '',
    ].map(sanitizeCsvCell);

    lines.push(row.join(','));
  }

  return `${lines.join('\r\n')}\r\n`;
};

module.exports = {
  CSV_HEADERS,
  sanitizeCsvCell,
  formatCsvDate,
  formatCsvAmount,
  transactionsToCsv,
};
