/* Smart Expense Tracker — Dashboard Controller */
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

  let activeRequestId = 0;

  function formatMonthLabel(monthStr) {
    if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) {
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

  function renderKpis(summary) {
    const incomeEl = document.getElementById('kpiTotalIncome');
    const expensesEl = document.getElementById('kpiTotalExpenses');
    const balanceEl = document.getElementById('kpiAvailableBalance');
    const countEl = document.getElementById('kpiTransactionCount');

    const totalIncome = Number(summary.totalIncome) || 0;
    const totalExpenses = Number(summary.totalExpenses) || 0;
    const availableBalance = Number(summary.availableBalance) || 0;
    const txCount = Number(summary.transactionCount) || 0;

    if (incomeEl) incomeEl.textContent = formatCurrency(totalIncome);
    if (expensesEl) expensesEl.textContent = formatCurrency(totalExpenses);
    if (balanceEl) {
      balanceEl.textContent = formatCurrency(availableBalance);
      balanceEl.classList.toggle('is-negative', availableBalance < 0);
    }
    if (countEl) {
      countEl.textContent = String(txCount);
    }
  }

  function renderCurrentMonth(currentMonth) {
    const cm = currentMonth || {};
    const labelEl = document.getElementById('monthSummaryTitle');
    const incomeEl = document.getElementById('monthIncome');
    const expensesEl = document.getElementById('monthExpenses');
    const balanceEl = document.getElementById('monthBalance');
    const countEl = document.getElementById('monthCount');

    const monthLabel = formatMonthLabel(cm.month);
    if (labelEl) {
      labelEl.textContent = monthLabel
        ? `Overview — ${monthLabel}`
        : 'Selected Month Overview';
    }
    if (incomeEl) incomeEl.textContent = formatCurrency(cm.income || 0);
    if (expensesEl) expensesEl.textContent = formatCurrency(cm.expenses || 0);
    if (balanceEl) {
      const bal = Number(cm.balance) || 0;
      balanceEl.textContent = formatCurrency(bal);
      balanceEl.classList.toggle('is-negative', bal < 0);
    }
    if (countEl) countEl.textContent = String(Number(cm.transactionCount) || 0);
  }

  function renderTopCategory(expensesByCategory) {
    const contentEl = document.getElementById('topCategoryContent');
    const emptyEl = document.getElementById('topCategoryEmpty');
    const nameEl = document.getElementById('topCategoryName');
    const amountEl = document.getElementById('topCategoryAmount');
    const barEl = document.getElementById('topCategoryBar');
    const metaEl = document.getElementById('topCategoryMeta');

    const list = Array.isArray(expensesByCategory) ? expensesByCategory : [];
    if (list.length === 0) {
      if (contentEl) contentEl.classList.add('hidden');
      if (emptyEl) emptyEl.classList.remove('hidden');
      return;
    }

    const top = list[0];
    const pct = Math.min(100, Math.max(0, Number(top.percentage) || 0));
    const count = Number(top.count) || 0;

    if (emptyEl) emptyEl.classList.add('hidden');
    if (contentEl) contentEl.classList.remove('hidden');
    if (nameEl) nameEl.textContent = top.category || 'Other';
    if (amountEl) amountEl.textContent = formatCurrency(top.total || 0);
    if (barEl) {
      barEl.style.width = `${pct}%`;
      barEl.setAttribute('aria-valuenow', String(pct.toFixed(1)));
    }
    if (metaEl) {
      const txWord = count === 1 ? 'transaction' : 'transactions';
      metaEl.textContent = `${pct.toFixed(1)}% of total expenses across ${count} ${txWord}`;
    }
  }

  function renderRecentTransactions(transactions) {
    const tableWrap = document.getElementById('recentTableWrap');
    const tbody = document.getElementById('recentTransactionsBody');
    const emptyEl = document.getElementById('recentEmpty');

    if (!tbody) {
      return;
    }

    tbody.textContent = '';

    const list = Array.isArray(transactions) ? transactions : [];
    if (list.length === 0) {
      if (tableWrap) tableWrap.classList.add('hidden');
      if (emptyEl) emptyEl.classList.remove('hidden');
      return;
    }

    if (emptyEl) emptyEl.classList.add('hidden');
    if (tableWrap) tableWrap.classList.remove('hidden');

    list.forEach((tx) => {
      const row = document.createElement('tr');
      const isIncome = tx.type === 'income';

      const dateTd = document.createElement('td');
      dateTd.textContent = formatDate(tx.date);

      const titleTd = document.createElement('td');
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
      const catBadge = document.createElement('span');
      catBadge.className = 'badge badge-neutral';
      catBadge.textContent = tx.category || 'Other';
      categoryTd.appendChild(catBadge);

      const typeTd = document.createElement('td');
      const typeBadge = document.createElement('span');
      typeBadge.className = isIncome
        ? 'type-badge type-badge--income'
        : 'type-badge type-badge--expense';
      typeBadge.textContent = isIncome ? 'Income' : 'Expense';
      typeTd.appendChild(typeBadge);

      const amountTd = document.createElement('td');
      amountTd.className = isIncome
        ? 'text-right amount-cell amount-cell--income'
        : 'text-right amount-cell amount-cell--expense';
      const prefix = isIncome ? '+' : '-';
      amountTd.textContent = `${prefix}${formatCurrency(tx.amount || 0)}`;

      row.appendChild(dateTd);
      row.appendChild(titleTd);
      row.appendChild(categoryTd);
      row.appendChild(typeTd);
      row.appendChild(amountTd);

      tbody.appendChild(row);
    });
  }

  function showLoadingState() {
    const loadingEl = document.getElementById('dashboardLoading');
    const errorEl = document.getElementById('dashboardError');
    const contentEl = document.getElementById('dashboardContent');

    if (loadingEl) loadingEl.classList.remove('hidden');
    if (errorEl) errorEl.classList.add('hidden');
    if (contentEl) contentEl.classList.add('hidden');
  }

  function showErrorState(message) {
    const loadingEl = document.getElementById('dashboardLoading');
    const errorEl = document.getElementById('dashboardError');
    const errorMsgEl = document.getElementById('dashboardErrorMessage');
    const contentEl = document.getElementById('dashboardContent');

    if (loadingEl) loadingEl.classList.add('hidden');
    if (contentEl) contentEl.classList.add('hidden');
    if (errorMsgEl) {
      errorMsgEl.textContent = message || 'Unable to load dashboard data.';
    }
    if (errorEl) errorEl.classList.remove('hidden');
  }

  function showContentState() {
    const loadingEl = document.getElementById('dashboardLoading');
    const errorEl = document.getElementById('dashboardError');
    const contentEl = document.getElementById('dashboardContent');

    if (loadingEl) loadingEl.classList.add('hidden');
    if (errorEl) errorEl.classList.add('hidden');
    if (contentEl) contentEl.classList.remove('hidden');
  }

  async function loadDashboard(month) {
    const requestId = ++activeRequestId;
    const alertSlot = document.getElementById('dashboardAlert');
    const refreshBtn = document.getElementById('refreshDashboardBtn');
    const selectedMonth = month || getCurrentMonth();

    clearAlert(alertSlot);
    setButtonLoading(refreshBtn, true, 'Loading...');

    const contentEl = document.getElementById('dashboardContent');
    const isFirstLoad = !contentEl || contentEl.classList.contains('hidden');
    if (isFirstLoad) {
      showLoadingState();
    }

    try {
      const data = await global.AppApi.get(ENDPOINTS.DASHBOARD_SUMMARY, {
        params: { month: selectedMonth },
      });

      if (requestId !== activeRequestId) {
        return;
      }

      const summary = data && data.summary ? data.summary : null;
      if (!summary) {
        throw new Error('Dashboard response did not include summary data.');
      }

      renderKpis(summary);
      renderCurrentMonth(summary.currentMonth);
      renderTopCategory(summary.expensesByCategory);
      renderRecentTransactions(summary.recentTransactions);

      showContentState();

      // Render Chart.js canvases after content is visible so sizing is accurate
      global.AppCharts.renderExpenseCategoryChart(
        document.getElementById('categoryChart'),
        document.getElementById('categoryChartEmpty'),
        summary.expensesByCategory
      );
      global.AppCharts.renderIncomeExpenseChart(
        document.getElementById('comparisonChart'),
        document.getElementById('comparisonChartEmpty'),
        summary
      );

      global.AppNav.setSubtitle(
        `Financial overview for ${formatMonthLabel(selectedMonth)}`
      );
    } catch (error) {
      if (requestId !== activeRequestId) {
        return;
      }

      if (error && error.status === 401) {
        return;
      }

      const msg = error.message || 'Failed to load dashboard summary.';
      if (isFirstLoad) {
        showErrorState(msg);
      } else {
        showAlert(alertSlot, msg, 'error');
      }
    } finally {
      if (requestId === activeRequestId) {
        setButtonLoading(refreshBtn, false);
      }
    }
  }

  function init() {
    if (!global.AppAuth.requireAuth()) {
      return;
    }

    const user = global.AppAuth.getCurrentUser();
    const initialMonth = getCurrentMonth();

    global.AppNav.init({
      activePage: 'dashboard',
      title: 'Dashboard',
      subtitle: user && user.name ? `Welcome back, ${user.name}` : 'Financial overview',
    });

    const monthInput = document.getElementById('monthSelector');
    const refreshBtn = document.getElementById('refreshDashboardBtn');
    const retryBtn = document.getElementById('retryDashboardBtn');

    if (monthInput) {
      monthInput.value = initialMonth;
      monthInput.addEventListener('change', () => {
        if (monthInput.value && /^\d{4}-\d{2}$/.test(monthInput.value)) {
          loadDashboard(monthInput.value);
        }
      });
    }

    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        loadDashboard(monthInput ? monthInput.value : initialMonth);
      });
    }

    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        loadDashboard(monthInput ? monthInput.value : initialMonth);
      });
    }

    loadDashboard(initialMonth);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
