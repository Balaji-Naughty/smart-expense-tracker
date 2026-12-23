/* Smart Expense Tracker — Interactive Chart.js Helpers */
(function (global) {
  'use strict';

  const { formatCurrency } = global.AppUtils;

  const CATEGORY_PALETTE = [
    '#0f766e',
    '#0284c7',
    '#d97706',
    '#dc2626',
    '#7c3aed',
    '#059669',
    '#db2777',
    '#475569',
    '#14b8a6',
    '#ea580c',
  ];

  const chartInstances = {
    category: null,
    comparison: null,
  };

  function destroyChart(key) {
    if (chartInstances[key]) {
      chartInstances[key].destroy();
      chartInstances[key] = null;
    }
  }

  function destroyAll() {
    destroyChart('category');
    destroyChart('comparison');
  }

  function setChartVisibility(canvasEl, emptyEl, showCanvas, emptyTitle, emptyText) {
    if (canvasEl) {
      canvasEl.classList.toggle('hidden', !showCanvas);
    }
    if (emptyEl) {
      emptyEl.classList.toggle('hidden', showCanvas);
      if (!showCanvas && (emptyTitle || emptyText)) {
        const titleNode = emptyEl.querySelector('strong');
        const textNode = emptyEl.querySelector('span');
        if (titleNode && emptyTitle) titleNode.textContent = emptyTitle;
        if (textNode && emptyText) textNode.textContent = emptyText;
      }
    }
  }

  function renderExpenseCategoryChart(canvasEl, emptyEl, expensesByCategory) {
    destroyChart('category');

    if (!canvasEl) {
      return;
    }

    const categories = Array.isArray(expensesByCategory) ? expensesByCategory : [];
    if (categories.length === 0) {
      setChartVisibility(
        canvasEl,
        emptyEl,
        false,
        'No expense categories yet',
        'Add expense transactions to visualize your spending breakdown.'
      );
      return;
    }

    if (typeof global.Chart !== 'function') {
      setChartVisibility(
        canvasEl,
        emptyEl,
        false,
        'Chart library unavailable',
        'Unable to load Chart.js. Check your internet connection and refresh.'
      );
      return;
    }

    setChartVisibility(canvasEl, emptyEl, true);

    const labels = categories.map((item) => item.category);
    const values = categories.map((item) => Number(item.total) || 0);
    const percentages = categories.map((item) => Number(item.percentage) || 0);
    const colors = labels.map((_, idx) => CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length]);

    chartInstances.category = new global.Chart(canvasEl.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: colors,
            borderColor: '#ffffff',
            borderWidth: 2,
            hoverOffset: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              boxHeight: 12,
              padding: 14,
              color: '#334155',
              font: { size: 12, weight: '500' },
            },
          },
          tooltip: {
            backgroundColor: '#0f172a',
            titleColor: '#f8fafc',
            bodyColor: '#e2e8f0',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label(context) {
                const idx = context.dataIndex;
                const val = formatCurrency(context.parsed);
                const pct = percentages[idx].toFixed(1);
                return ` ${context.label}: ${val} (${pct}%)`;
              },
            },
          },
        },
      },
    });
  }

  function renderIncomeExpenseChart(canvasEl, emptyEl, summary) {
    destroyChart('comparison');

    if (!canvasEl) {
      return;
    }

    const totalIncome = Number(summary && summary.totalIncome) || 0;
    const totalExpenses = Number(summary && summary.totalExpenses) || 0;
    const current = (summary && summary.currentMonth) || {};
    const monthIncome = Number(current.income) || 0;
    const monthExpenses = Number(current.expenses) || 0;
    const monthLabel = current.month || 'Selected Month';

    if (totalIncome === 0 && totalExpenses === 0 && monthIncome === 0 && monthExpenses === 0) {
      setChartVisibility(
        canvasEl,
        emptyEl,
        false,
        'No income or expense data yet',
        'Record transactions to compare income against expenses.'
      );
      return;
    }

    if (typeof global.Chart !== 'function') {
      setChartVisibility(
        canvasEl,
        emptyEl,
        false,
        'Chart library unavailable',
        'Unable to load Chart.js. Check your internet connection and refresh.'
      );
      return;
    }

    setChartVisibility(canvasEl, emptyEl, true);

    chartInstances.comparison = new global.Chart(canvasEl.getContext('2d'), {
      type: 'bar',
      data: {
        labels: [monthLabel, 'All Time'],
        datasets: [
          {
            label: 'Income',
            data: [monthIncome, totalIncome],
            backgroundColor: '#059669',
            borderRadius: 6,
            maxBarThickness: 56,
          },
          {
            label: 'Expenses',
            data: [monthExpenses, totalExpenses],
            backgroundColor: '#dc2626',
            borderRadius: 6,
            maxBarThickness: 56,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              boxHeight: 12,
              padding: 14,
              color: '#334155',
              font: { size: 12, weight: '500' },
            },
          },
          tooltip: {
            backgroundColor: '#0f172a',
            titleColor: '#f8fafc',
            bodyColor: '#e2e8f0',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label(context) {
                return ` ${context.dataset.label}: ${formatCurrency(context.parsed.y)}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#475569', font: { size: 12, weight: '500' } },
          },
          y: {
            beginAtZero: true,
            grid: { color: '#e2e8f0' },
            ticks: {
              color: '#64748b',
              font: { size: 11 },
              callback(value) {
                return formatCurrency(value);
              },
            },
          },
        },
      },
    });
  }

  global.AppCharts = Object.freeze({
    renderExpenseCategoryChart,
    renderIncomeExpenseChart,
    destroyAll,
  });
})(window);
