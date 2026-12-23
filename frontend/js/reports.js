/* Smart Expense Tracker — Monthly Reports & CSV Export Controller */
(function (global) {
  'use strict';

  const {
    formatCurrency,
    formatDate,
    getCurrentMonth,
    showAlert,
    clearAlert,
    setButtonLoading,
  } = global.AppUtils;

  const { ENDPOINTS } = global.AppConfig;

  const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

  const state = {
    activeRequestId: 0,
    isExporting: false,
    categories: { expense: [], income: [] },
  };

  const els = {};

  function cacheElements() {
    const ids = [
      'refreshReportBtn',
      'exportCsvBtn',
      'pageAlert',
      'filterMonth',
      'filterStartDate',
      'filterEndDate',
      'filterType',
      'filterCategory',
      'clearFiltersBtn',
      'applyFiltersBtn',
      'filterError',
      'reportLoading',
      'reportError',
      'reportErrorMessage',
      'retryReportBtn',
      'reportContent',
      'periodLabel',
      'periodTags',
      'kpiTotalIncome',
      'kpiTotalExpenses',
      'kpiAvailableBalance',
      'kpiSavingsRate',
      'kpiTransactionCount',
      'kpiIncomeCount',
      'kpiExpenseCount',
      'reportCategoryChart',
      'reportCategoryChartEmpty',
      'categoryTableWrap',
      'categoryTableBody',
      'categoryTableEmpty',
      'reportTxSubtitle',
      'reportTxWrap',
      'reportTxBody',
      'reportTxEmpty',
    ];

    ids.forEach((id) => {
      els[id] = document.getElementById(id);
    });
  }

  function formatMonthLabel(monthStr) {
    if (!monthStr || !MONTH_REGEX.test(monthStr)) {
      return monthStr || '';
    }
    const [year, month] = monthStr.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, 1));
    return new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(date);
  }

  function showPageState(mode, errorMessage) {
    if (els.reportLoading) els.reportLoading.classList.toggle('hidden', mode !== 'loading');
    if (els.reportError) els.reportError.classList.toggle('hidden', mode !== 'error');
    if (els.reportContent) els.reportContent.classList.toggle('hidden', mode !== 'content');

    if (mode === 'error' && els.reportErrorMessage) {
      els.reportErrorMessage.textContent =
        errorMessage || 'Unable to load report data.';
    }
  }

  /* ================= Categories Filter ================= */

  async function loadCategories() {
    try {
      const data = await global.AppApi.get(ENDPOINTS.CATEGORIES);
      if (data && data.categories) {
        state.categories = {
          expense: Array.isArray(data.categories.expense) ? data.categories.expense : [],
          income: Array.isArray(data.categories.income) ? data.categories.income : [],
        };
        populateCategoryFilter();
      }
    } catch (error) {
      if (error && error.status === 401) return;
      // Non-fatal: report still loads without category list
    }
  }

  function populateCategoryFilter() {
    if (!els.filterCategory) return;
    const prevValue = els.filterCategory.value;
    const selectedType = els.filterType ? els.filterType.value : '';

    let names = [];
    if (selectedType === 'expense' || selectedType === 'income') {
      names = [...state.categories[selectedType]];
    } else {
      const seen = new Set();
      [...state.categories.expense, ...state.categories.income].forEach((name) => {
        const key = name.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          names.push(name);
        }
      });
    }

    els.filterCategory.textContent = '';
    const allOpt = document.createElement('option');
    allOpt.value = '';
    allOpt.textContent = 'All categories';
    els.filterCategory.appendChild(allOpt);

    names.forEach((name) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      els.filterCategory.appendChild(opt);
    });

    const stillExists = names.some(
      (name) => name.toLowerCase() === prevValue.toLowerCase()
    );
    els.filterCategory.value = stillExists ? prevValue : '';
  }

  /* ================= Filter Validation & Query Params ================= */

  function getMonthBounds(monthStr) {
    const [year, month] = monthStr.split('-').map(Number);
    const start = new Date(Date.UTC(year, month - 1, 1)).toISOString().slice(0, 10);
    const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    return { start, end };
  }

  function buildValidatedParams() {
    if (els.filterError) {
      els.filterError.textContent = '';
    }

    const month = els.filterMonth ? els.filterMonth.value.trim() : '';
    const startDate = els.filterStartDate ? els.filterStartDate.value.trim() : '';
    const endDate = els.filterEndDate ? els.filterEndDate.value.trim() : '';
    const type = els.filterType ? els.filterType.value.trim() : '';
    const category = els.filterCategory ? els.filterCategory.value.trim() : '';

    if (month && !MONTH_REGEX.test(month)) {
      if (els.filterError) {
        els.filterError.textContent = 'Month must be in YYYY-MM format.';
      }
      return null;
    }

    if (startDate && endDate && startDate > endDate) {
      if (els.filterError) {
        els.filterError.textContent = 'Start date cannot be after end date.';
      }
      return null;
    }

    if (month && (startDate || endDate)) {
      const bounds = getMonthBounds(month);
      const effectiveStart = startDate && startDate > bounds.start ? startDate : bounds.start;
      const effectiveEnd = endDate && endDate < bounds.end ? endDate : bounds.end;
      if (effectiveStart > effectiveEnd) {
        if (els.filterError) {
          els.filterError.textContent =
            'Selected date range does not overlap the chosen month. Clear Month or adjust the dates.';
        }
        return null;
      }
    }

    return {
      month,
      startDate,
      endDate,
      type,
      category,
    };
  }

  function buildFallbackFilename(params) {
    let label = 'report';
    if (params.month && !params.startDate && !params.endDate) {
      label = params.month;
    } else if (params.startDate && params.endDate) {
      label = `${params.startDate}_to_${params.endDate}`;
    } else if (params.startDate) {
      label = `from_${params.startDate}`;
    } else if (params.endDate) {
      label = `until_${params.endDate}`;
    } else {
      label = getCurrentMonth();
    }
    return `expense-report-${label}.csv`.replace(/[^a-zA-Z0-9._-]/g, '_');
  }

  /* ================= Rendering ================= */

  function renderPeriod(period, params) {
    const p = period || {};
    let labelText = 'Selected Period';

    if (p.month && !params.startDate && !params.endDate) {
      labelText = `${formatMonthLabel(p.month)} (${p.startDate} to ${p.endDate})`;
    } else if (p.startDate && p.endDate) {
      labelText = `${p.startDate} to ${p.endDate}`;
    } else if (p.startDate) {
      labelText = `From ${p.startDate}`;
    } else if (p.endDate) {
      labelText = `Through ${p.endDate}`;
    }

    if (els.periodLabel) {
      els.periodLabel.textContent = labelText;
    }

    if (!els.periodTags) return;
    els.periodTags.textContent = '';

    const tags = [];
    if (params.type) {
      tags.push(`Type: ${params.type === 'income' ? 'Income' : 'Expense'}`);
    }
    if (params.category) {
      tags.push(`Category: ${params.category}`);
    }
    if (tags.length === 0) {
      tags.push('All types & categories');
    }

    tags.forEach((text) => {
      const badge = document.createElement('span');
      badge.className = 'badge badge-neutral';
      badge.textContent = text;
      els.periodTags.appendChild(badge);
    });
  }

  function renderSummary(summary) {
    const s = summary || {};
    const totalIncome = Number(s.totalIncome) || 0;
    const totalExpenses = Number(s.totalExpenses) || 0;
    const availableBalance = Number(s.availableBalance) || 0;
    const savingsRate = Number(s.savingsRate) || 0;
    const transactionCount = Number(s.transactionCount) || 0;
    const incomeCount = Number(s.incomeCount) || 0;
    const expenseCount = Number(s.expenseCount) || 0;

    if (els.kpiTotalIncome) els.kpiTotalIncome.textContent = formatCurrency(totalIncome);
    if (els.kpiTotalExpenses) els.kpiTotalExpenses.textContent = formatCurrency(totalExpenses);
    if (els.kpiAvailableBalance) {
      els.kpiAvailableBalance.textContent = formatCurrency(availableBalance);
      els.kpiAvailableBalance.classList.toggle('is-negative', availableBalance < 0);
    }
    if (els.kpiSavingsRate) {
      els.kpiSavingsRate.textContent = `${savingsRate.toFixed(1)}%`;
      els.kpiSavingsRate.classList.toggle('is-negative', savingsRate < 0);
      els.kpiSavingsRate.classList.toggle('is-accent', savingsRate >= 0);
    }
    if (els.kpiTransactionCount) els.kpiTransactionCount.textContent = String(transactionCount);
    if (els.kpiIncomeCount) els.kpiIncomeCount.textContent = String(incomeCount);
    if (els.kpiExpenseCount) els.kpiExpenseCount.textContent = String(expenseCount);
  }

  function renderCategoryBreakdownTable(categories) {
    if (!els.categoryTableBody || !els.categoryTableWrap || !els.categoryTableEmpty) {
      return;
    }

    els.categoryTableBody.textContent = '';
    const list = Array.isArray(categories) ? categories : [];

    if (list.length === 0) {
      els.categoryTableWrap.classList.add('hidden');
      els.categoryTableEmpty.classList.remove('hidden');
      return;
    }

    els.categoryTableEmpty.classList.add('hidden');
    els.categoryTableWrap.classList.remove('hidden');

    list.forEach((item) => {
      const row = document.createElement('tr');
      const pct = Number(item.percentage) || 0;
      const clampedPct = Math.min(100, Math.max(0, pct));

      const catTd = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = 'badge badge-neutral';
      badge.textContent = item.category || 'Other';
      catTd.appendChild(badge);

      const countTd = document.createElement('td');
      countTd.className = 'text-right';
      countTd.textContent = String(Number(item.count) || 0);

      const totalTd = document.createElement('td');
      totalTd.className = 'text-right amount-cell amount-cell--expense';
      totalTd.textContent = formatCurrency(item.total || 0);

      const shareTd = document.createElement('td');
      shareTd.className = 'share-cell';

      const shareRow = document.createElement('div');
      shareRow.className = 'share-row';

      const track = document.createElement('div');
      track.className = 'share-track';

      const fill = document.createElement('div');
      fill.className = 'share-fill';
      fill.style.width = `${clampedPct}%`;
      fill.setAttribute('role', 'progressbar');
      fill.setAttribute('aria-valuemin', '0');
      fill.setAttribute('aria-valuemax', '100');
      fill.setAttribute('aria-valuenow', String(pct.toFixed(1)));
      fill.setAttribute('aria-label', `${item.category || 'Category'} expense share`);
      track.appendChild(fill);

      const pctText = document.createElement('span');
      pctText.className = 'share-pct';
      pctText.textContent = `${pct.toFixed(1)}%`;

      shareRow.appendChild(track);
      shareRow.appendChild(pctText);
      shareTd.appendChild(shareRow);

      row.appendChild(catTd);
      row.appendChild(countTd);
      row.appendChild(totalTd);
      row.appendChild(shareTd);

      els.categoryTableBody.appendChild(row);
    });
  }

  function renderTransactionsTable(transactions) {
    if (!els.reportTxBody || !els.reportTxWrap || !els.reportTxEmpty) {
      return;
    }

    els.reportTxBody.textContent = '';
    const list = Array.isArray(transactions) ? transactions : [];

    if (els.reportTxSubtitle) {
      const word = list.length === 1 ? 'entry' : 'entries';
      els.reportTxSubtitle.textContent = `${list.length} ${word} included in this report and CSV export`;
    }

    if (list.length === 0) {
      els.reportTxWrap.classList.add('hidden');
      els.reportTxEmpty.classList.remove('hidden');
      return;
    }

    els.reportTxEmpty.classList.add('hidden');
    els.reportTxWrap.classList.remove('hidden');

    list.forEach((tx) => {
      const row = document.createElement('tr');
      const isIncome = tx.type === 'income';

      const dateTd = document.createElement('td');
      dateTd.setAttribute('data-label', 'Date');
      dateTd.textContent = formatDate(tx.date);

      const titleTd = document.createElement('td');
      titleTd.setAttribute('data-label', 'Title');
      const titleDiv = document.createElement('div');
      titleDiv.className = 'tx-title-cell';
      titleDiv.textContent = tx.title || 'Untitled';
      titleTd.appendChild(titleDiv);

      if (tx.description) {
        const descDiv = document.createElement('div');
        descDiv.className = 'tx-desc';
        descDiv.textContent = tx.description;
        titleTd.appendChild(descDiv);
      }

      const categoryTd = document.createElement('td');
      categoryTd.setAttribute('data-label', 'Category');
      const catBadge = document.createElement('span');
      catBadge.className = 'badge badge-neutral';
      catBadge.textContent = tx.category || 'Other';
      categoryTd.appendChild(catBadge);

      const typeTd = document.createElement('td');
      typeTd.setAttribute('data-label', 'Type');
      const typeBadge = document.createElement('span');
      typeBadge.className = isIncome
        ? 'type-badge type-badge--income'
        : 'type-badge type-badge--expense';
      typeBadge.textContent = isIncome ? 'Income' : 'Expense';
      typeTd.appendChild(typeBadge);

      const amountTd = document.createElement('td');
      amountTd.setAttribute('data-label', 'Amount');
      amountTd.className = isIncome
        ? 'text-right amount-cell amount-cell--income'
        : 'text-right amount-cell amount-cell--expense';
      amountTd.textContent = `${isIncome ? '+' : '-'}${formatCurrency(tx.amount || 0)}`;

      row.appendChild(dateTd);
      row.appendChild(titleTd);
      row.appendChild(categoryTd);
      row.appendChild(typeTd);
      row.appendChild(amountTd);

      els.reportTxBody.appendChild(row);
    });
  }

  /* ================= API Calls ================= */

  async function loadReport() {
    const params = buildValidatedParams();
    if (!params) {
      return;
    }

    const requestId = ++state.activeRequestId;
    clearAlert(els.pageAlert);
    setButtonLoading(els.refreshReportBtn, true, 'Loading...');

    const isFirstLoad =
      !els.reportContent || els.reportContent.classList.contains('hidden');
    if (isFirstLoad) {
      showPageState('loading');
    }

    try {
      const data = await global.AppApi.get(ENDPOINTS.REPORTS_MONTHLY, { params });
      if (requestId !== state.activeRequestId) {
        return;
      }

      const report = data && data.report ? data.report : null;
      if (!report) {
        throw new Error('Report response did not include report data.');
      }

      renderPeriod(report.period, params);
      renderSummary(report.summary);
      renderCategoryBreakdownTable(report.expensesByCategory);
      renderTransactionsTable(report.transactions);

      showPageState('content');

      global.AppCharts.renderExpenseCategoryChart(
        els.reportCategoryChart,
        els.reportCategoryChartEmpty,
        report.expensesByCategory
      );

      if (report.period && report.period.month && !params.startDate && !params.endDate) {
        global.AppNav.setSubtitle(`Financial report for ${formatMonthLabel(report.period.month)}`);
      } else if (report.period && report.period.startDate && report.period.endDate) {
        global.AppNav.setSubtitle(
          `Financial report (${report.period.startDate} to ${report.period.endDate})`
        );
      } else {
        global.AppNav.setSubtitle('Monthly summaries and CSV export');
      }
    } catch (error) {
      if (requestId !== state.activeRequestId) {
        return;
      }
      if (error && error.status === 401) {
        return;
      }

      const msg = error.message || 'Failed to load monthly report.';
      if (isFirstLoad) {
        showPageState('error', msg);
      } else {
        showAlert(els.pageAlert, msg, 'error');
      }
    } finally {
      if (requestId === state.activeRequestId) {
        setButtonLoading(els.refreshReportBtn, false);
      }
    }
  }

  async function handleExportCsv() {
    if (state.isExporting) return;

    const params = buildValidatedParams();
    if (!params) {
      return;
    }

    state.isExporting = true;
    clearAlert(els.pageAlert);
    setButtonLoading(els.exportCsvBtn, true, 'Exporting...');

    try {
      const fallbackFilename = buildFallbackFilename(params);
      const savedName = await global.AppApi.downloadFile(
        ENDPOINTS.REPORTS_CSV,
        params,
        fallbackFilename
      );
      showAlert(
        els.pageAlert,
        `CSV report exported successfully (${savedName}).`,
        'success'
      );
    } catch (error) {
      if (error && error.status === 401) {
        return;
      }
      showAlert(
        els.pageAlert,
        error.message || 'Failed to export CSV report.',
        'error'
      );
    } finally {
      state.isExporting = false;
      setButtonLoading(els.exportCsvBtn, false);
    }
  }

  function clearFilters() {
    if (els.filterMonth) els.filterMonth.value = getCurrentMonth();
    if (els.filterStartDate) els.filterStartDate.value = '';
    if (els.filterEndDate) els.filterEndDate.value = '';
    if (els.filterType) els.filterType.value = '';
    populateCategoryFilter();
    if (els.filterCategory) els.filterCategory.value = '';
    if (els.filterError) els.filterError.textContent = '';
    loadReport();
  }

  function bindEvents() {
    els.refreshReportBtn.addEventListener('click', loadReport);
    els.retryReportBtn.addEventListener('click', loadReport);
    els.applyFiltersBtn.addEventListener('click', loadReport);
    els.clearFiltersBtn.addEventListener('click', clearFilters);
    els.exportCsvBtn.addEventListener('click', handleExportCsv);

    els.filterMonth.addEventListener('change', loadReport);
    els.filterStartDate.addEventListener('change', loadReport);
    els.filterEndDate.addEventListener('change', loadReport);
    els.filterType.addEventListener('change', () => {
      populateCategoryFilter();
      loadReport();
    });
    els.filterCategory.addEventListener('change', loadReport);
  }

  function init() {
    if (!global.AppAuth.requireAuth()) {
      return;
    }

    const initialMonth = getCurrentMonth();

    global.AppNav.init({
      activePage: 'reports',
      title: 'Reports & Export',
      subtitle: `Financial report for ${formatMonthLabel(initialMonth)}`,
    });

    cacheElements();
    if (els.filterMonth) {
      els.filterMonth.value = initialMonth;
    }
    bindEvents();

    Promise.all([loadCategories(), loadReport()]);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
