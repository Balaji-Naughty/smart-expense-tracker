/* Smart Expense Tracker — Monthly Budgets Controller */
(function (global) {
  'use strict';

  const {
    formatCurrency,
    getCurrentMonth,
    showAlert,
    clearAlert,
    setFieldError,
    clearFormErrors,
    setButtonLoading,
  } = global.AppUtils;

  const { ENDPOINTS } = global.AppConfig;

  const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

  const state = {
    selectedMonth: getCurrentMonth(),
    expenseCategories: [],
    editingBudget: null, // original budget object from GET /api/budgets/:id
    pendingDelete: null, // { id, label }
    lastFocusedEl: null,
    activeRequestId: 0,
    isSubmitting: false,
    isDeleting: false,
  };

  const els = {};

  function cacheElements() {
    const ids = [
      'monthSelector',
      'openAddBudgetBtn',
      'pageAlert',
      'warningsSlot',
      'budgetsLoading',
      'budgetsError',
      'budgetsErrorMessage',
      'retryBudgetsBtn',
      'budgetsContent',
      'kpiTotalSpent',
      'kpiSpentMeta',
      'kpiCategoryBudgeted',
      'kpiTotalBudgets',
      'kpiExceededCount',
      'quickSetOverallBtn',
      'overallBudgetContainer',
      'overallEmpty',
      'emptySetOverallBtn',
      'quickAddCategoryBtn',
      'categoryBudgetsGrid',
      'categoryEmpty',
      'emptyAddCategoryBtn',
      'budgetModal',
      'budgetModalTitle',
      'budgetModalSubtitle',
      'closeBudgetModalBtn',
      'cancelBudgetModalBtn',
      'budgetModalAlert',
      'budgetForm',
      'scopeBtnOverall',
      'scopeBtnCategory',
      'budgetScope',
      'budgetScopeError',
      'budgetMonth',
      'budgetMonthError',
      'budgetCategoryGroup',
      'budgetCategory',
      'budgetCategoryError',
      'budgetAmount',
      'budgetAmountError',
      'saveBudgetBtn',
      'confirmModal',
      'confirmTitle',
      'confirmMessage',
      'confirmAlert',
      'closeConfirmBtn',
      'cancelConfirmBtn',
      'confirmDeleteBtn',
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

  function syncBodyModalLock() {
    const anyOpen =
      (els.budgetModal && !els.budgetModal.classList.contains('hidden')) ||
      (els.confirmModal && !els.confirmModal.classList.contains('hidden'));
    document.body.classList.toggle('modal-open', anyOpen);
  }

  function openModal(modalEl, focusEl) {
    if (!modalEl) return;
    if (!document.body.classList.contains('modal-open')) {
      state.lastFocusedEl = document.activeElement;
    }
    modalEl.classList.remove('hidden');
    syncBodyModalLock();
    if (focusEl && typeof focusEl.focus === 'function') {
      focusEl.focus();
    }
  }

  function closeModal(modalEl) {
    if (!modalEl) return;
    modalEl.classList.add('hidden');
    syncBodyModalLock();
    if (
      !document.body.classList.contains('modal-open') &&
      state.lastFocusedEl &&
      typeof state.lastFocusedEl.focus === 'function'
    ) {
      state.lastFocusedEl.focus();
      state.lastFocusedEl = null;
    }
  }

  function showPageState(mode, errorMessage) {
    if (els.budgetsLoading) els.budgetsLoading.classList.toggle('hidden', mode !== 'loading');
    if (els.budgetsError) els.budgetsError.classList.toggle('hidden', mode !== 'error');
    if (els.budgetsContent) els.budgetsContent.classList.toggle('hidden', mode !== 'content');

    if (mode === 'error' && els.budgetsErrorMessage) {
      els.budgetsErrorMessage.textContent =
        errorMessage || 'Unable to load budgets for the selected month.';
    }
  }

  function getStatusMeta(budget) {
    const pct = Number(budget.spendingPercentage) || 0;
    if (budget.isExceeded) {
      return { key: 'exceeded', label: 'Exceeded' };
    }
    if (pct >= 80) {
      return { key: 'near', label: 'Near Limit' };
    }
    return { key: 'ok', label: 'On Track' };
  }

  /* ================= Categories for Modal ================= */

  async function loadExpenseCategories() {
    try {
      const data = await global.AppApi.get(ENDPOINTS.CATEGORIES, {
        params: { type: 'expense' },
      });
      if (data && Array.isArray(data.categories)) {
        state.expenseCategories = data.categories;
      }
    } catch (error) {
      if (error && error.status === 401) {
        return;
      }
      state.expenseCategories = [];
    }
  }

  function populateCategoryOptions(selectedCategory) {
    if (!els.budgetCategory) return;
    const list = [...state.expenseCategories];

    // Preserve existing category on edit even if it was later removed
    if (
      selectedCategory &&
      !list.some((name) => name.toLowerCase() === selectedCategory.toLowerCase())
    ) {
      list.unshift(selectedCategory);
    }

    els.budgetCategory.textContent = '';
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Select a category';
    els.budgetCategory.appendChild(placeholder);

    list.forEach((name) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      els.budgetCategory.appendChild(opt);
    });

    if (selectedCategory) {
      const match = list.find(
        (name) => name.toLowerCase() === selectedCategory.toLowerCase()
      );
      els.budgetCategory.value = match || '';
    } else {
      els.budgetCategory.value = '';
    }
  }

  /* ================= Rendering ================= */

  function renderSummary(summary, monthLabel) {
    const s = summary || {};
    const totalSpent = Number(s.totalActualExpenses) || 0;
    const categoryBudgeted = Number(s.totalCategoryBudgeted) || 0;
    const totalBudgets = Number(s.totalBudgets) || 0;
    const exceededCount = Number(s.exceededCount) || 0;

    if (els.kpiTotalSpent) els.kpiTotalSpent.textContent = formatCurrency(totalSpent);
    if (els.kpiSpentMeta) {
      els.kpiSpentMeta.textContent = monthLabel
        ? `Total expenses in ${monthLabel}`
        : 'Total expenses this month';
    }
    if (els.kpiCategoryBudgeted) {
      els.kpiCategoryBudgeted.textContent = formatCurrency(categoryBudgeted);
    }
    if (els.kpiTotalBudgets) {
      els.kpiTotalBudgets.textContent = String(totalBudgets);
    }
    if (els.kpiExceededCount) {
      els.kpiExceededCount.textContent = String(exceededCount);
      els.kpiExceededCount.classList.toggle('is-danger', exceededCount > 0);
    }
  }

  function formatExceededWarning(item, fallbackMonth) {
    if (!item) return '';
    const monthText = formatMonthLabel(item.month || fallbackMonth || state.selectedMonth);
    const exceeded = Number(item.exceededAmount);
    if (Number.isFinite(exceeded) && exceeded > 0) {
      const formatted = formatCurrency(exceeded);
      return item.scope === 'overall'
        ? `Overall monthly budget exceeded by ${formatted} for ${monthText}`
        : `Budget exceeded by ${formatted} for ${item.category || 'Other'} (${monthText})`;
    }
    return item.warning || item.message || '';
  }

  function renderWarnings(warnings) {
    if (!els.warningsSlot) return;
    els.warningsSlot.textContent = '';

    const list = Array.isArray(warnings) ? warnings : [];
    if (list.length === 0) {
      return;
    }

    const message =
      list.length === 1
        ? formatExceededWarning(list[0], state.selectedMonth)
        : `${list.length} budgets exceeded for ${formatMonthLabel(state.selectedMonth)}: ${list
            .map((w) =>
              w.scope === 'overall'
                ? `Overall (${formatCurrency(w.exceededAmount || 0)} over)`
                : `${w.category} (${formatCurrency(w.exceededAmount || 0)} over)`
            )
            .join(', ')}.`;

    showAlert(els.warningsSlot, message, 'warning');
  }

  function createMetricBox(labelText, valueText, valueClass) {
    const box = document.createElement('div');
    box.className = 'budget-metric';

    const label = document.createElement('p');
    label.className = 'budget-metric-label';
    label.textContent = labelText;

    const value = document.createElement('p');
    value.className = valueClass
      ? `budget-metric-value ${valueClass}`
      : 'budget-metric-value';
    value.textContent = valueText;

    box.appendChild(label);
    box.appendChild(value);
    return box;
  }

  function createProgressBlock(budget, isLarge) {
    const status = getStatusMeta(budget);
    const pct = Number(budget.spendingPercentage) || 0;
    const clampedPct = Math.min(100, Math.max(0, pct));

    const group = document.createElement('div');
    group.className = 'progress-group';

    const header = document.createElement('div');
    header.className = 'progress-header';

    const leftText = document.createElement('span');
    leftText.textContent = `${pct.toFixed(1)}% of budget used`;

    const rightText = document.createElement('span');
    rightText.textContent = budget.isExceeded
      ? `Over by ${formatCurrency(budget.exceededAmount || 0)}`
      : `${formatCurrency(budget.remaining || 0)} left`;

    header.appendChild(leftText);
    header.appendChild(rightText);

    const track = document.createElement('div');
    track.className = isLarge ? 'progress-track progress-track--lg' : 'progress-track';

    const fill = document.createElement('div');
    fill.className = `progress-fill progress-fill--${status.key}`;
    fill.style.width = `${clampedPct}%`;
    fill.setAttribute('role', 'progressbar');
    fill.setAttribute('aria-valuemin', '0');
    fill.setAttribute('aria-valuemax', '100');
    fill.setAttribute('aria-valuenow', String(pct.toFixed(1)));
    fill.setAttribute(
      'aria-label',
      budget.scope === 'overall'
        ? 'Overall monthly budget progress'
        : `${budget.category} budget progress`
    );

    track.appendChild(fill);
    group.appendChild(header);
    group.appendChild(track);
    return group;
  }

  function buildBudgetActions(budget) {
    const wrap = document.createElement('div');
    wrap.className = 'budget-card-actions';

    const labelTarget =
      budget.scope === 'overall'
        ? `overall budget for ${budget.month}`
        : `${budget.category} budget for ${budget.month}`;

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-secondary btn-sm';
    editBtn.textContent = 'Edit';
    editBtn.setAttribute('aria-label', `Edit ${labelTarget}`);
    editBtn.addEventListener('click', () => openEditBudgetModal(budget._id));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn btn-delete-outline btn-sm';
    deleteBtn.textContent = 'Delete';
    deleteBtn.setAttribute('aria-label', `Delete ${labelTarget}`);
    deleteBtn.addEventListener('click', () =>
      openDeleteConfirm({ id: budget._id, label: labelTarget })
    );

    wrap.appendChild(editBtn);
    wrap.appendChild(deleteBtn);
    return wrap;
  }

  function renderOverallBudget(overallBudget) {
    if (!els.overallBudgetContainer || !els.overallEmpty) return;
    els.overallBudgetContainer.textContent = '';

    if (!overallBudget) {
      els.overallEmpty.classList.remove('hidden');
      if (els.quickSetOverallBtn) els.quickSetOverallBtn.classList.add('hidden');
      return;
    }

    els.overallEmpty.classList.add('hidden');
    if (els.quickSetOverallBtn) els.quickSetOverallBtn.classList.add('hidden');

    const status = getStatusMeta(overallBudget);
    const card = document.createElement('article');
    card.className =
      status.key === 'exceeded'
        ? 'card overall-card is-exceeded'
        : status.key === 'near'
          ? 'card overall-card is-warning'
          : 'card overall-card';

    const top = document.createElement('div');
    top.className = 'budget-card-top';

    const heading = document.createElement('div');
    heading.className = 'budget-card-heading';

    const nameEl = document.createElement('h3');
    nameEl.className = 'budget-card-name';
    nameEl.textContent = `Overall Limit — ${formatMonthLabel(overallBudget.month)}`;

    const badge = document.createElement('span');
    badge.className = `status-badge status-badge--${status.key}`;
    badge.textContent = status.label;

    heading.appendChild(nameEl);
    heading.appendChild(badge);
    top.appendChild(heading);
    top.appendChild(buildBudgetActions(overallBudget));

    const remainingVal = Number(overallBudget.remaining) || 0;
    const metrics = document.createElement('div');
    metrics.className = 'budget-metrics-row';
    metrics.appendChild(createMetricBox('Budget Amount', formatCurrency(overallBudget.amount || 0)));
    metrics.appendChild(createMetricBox('Actual Spending', formatCurrency(overallBudget.spent || 0)));
    metrics.appendChild(
      createMetricBox(
        'Remaining',
        formatCurrency(remainingVal),
        remainingVal < 0 ? 'is-negative' : 'is-positive'
      )
    );
    metrics.appendChild(
      createMetricBox(
        'Spending %',
        `${(Number(overallBudget.spendingPercentage) || 0).toFixed(1)}%`,
        overallBudget.isExceeded ? 'is-negative' : ''
      )
    );

    card.appendChild(top);
    card.appendChild(createProgressBlock(overallBudget, true));
    card.appendChild(metrics);

    if (overallBudget.isExceeded && overallBudget.warning) {
      const warn = document.createElement('div');
      warn.className = 'budget-warning-note';
      warn.setAttribute('role', 'alert');
      warn.textContent = `Warning: ${formatExceededWarning(overallBudget, overallBudget.month)}`;
      card.appendChild(warn);
    }

    els.overallBudgetContainer.appendChild(card);
  }

  function renderCategoryBudgets(categoryBudgets) {
    if (!els.categoryBudgetsGrid || !els.categoryEmpty) return;
    els.categoryBudgetsGrid.textContent = '';

    const list = Array.isArray(categoryBudgets) ? categoryBudgets : [];
    if (list.length === 0) {
      els.categoryEmpty.classList.remove('hidden');
      if (els.quickAddCategoryBtn) els.quickAddCategoryBtn.classList.add('hidden');
      return;
    }

    els.categoryEmpty.classList.add('hidden');
    if (els.quickAddCategoryBtn) els.quickAddCategoryBtn.classList.remove('hidden');

    list.forEach((budget) => {
      const status = getStatusMeta(budget);
      const card = document.createElement('article');
      card.className = budget.isExceeded
        ? 'card category-budget-card is-exceeded'
        : 'card category-budget-card';

      const top = document.createElement('div');
      top.className = 'budget-card-top';

      const heading = document.createElement('div');
      heading.className = 'budget-card-heading';

      const nameEl = document.createElement('h3');
      nameEl.className = 'budget-card-name';
      nameEl.textContent = budget.category || 'Other';

      const badge = document.createElement('span');
      badge.className = `status-badge status-badge--${status.key}`;
      badge.textContent = status.label;

      heading.appendChild(nameEl);
      heading.appendChild(badge);
      top.appendChild(heading);
      top.appendChild(buildBudgetActions(budget));

      const remainingVal = Number(budget.remaining) || 0;
      const metrics = document.createElement('div');
      metrics.className = 'budget-metrics-row budget-metrics-row--compact';
      metrics.appendChild(createMetricBox('Budget', formatCurrency(budget.amount || 0)));
      metrics.appendChild(createMetricBox('Spent', formatCurrency(budget.spent || 0)));
      metrics.appendChild(
        createMetricBox(
          'Remaining',
          formatCurrency(remainingVal),
          remainingVal < 0 ? 'is-negative' : 'is-positive'
        )
      );

      card.appendChild(top);
      card.appendChild(createProgressBlock(budget, false));
      card.appendChild(metrics);

      if (budget.isExceeded && budget.warning) {
        const warn = document.createElement('div');
        warn.className = 'budget-warning-note';
        warn.setAttribute('role', 'alert');
        warn.textContent = `Warning: ${formatExceededWarning(budget, budget.month)}`;
        card.appendChild(warn);
      }

      els.categoryBudgetsGrid.appendChild(card);
    });
  }

  /* ================= API Load ================= */

  async function loadBudgets(month) {
    const selectedMonth = month || state.selectedMonth || getCurrentMonth();
    state.selectedMonth = selectedMonth;

    const requestId = ++state.activeRequestId;
    const isFirstLoad =
      !els.budgetsContent || els.budgetsContent.classList.contains('hidden');

    if (isFirstLoad) {
      showPageState('loading');
    }

    try {
      const data = await global.AppApi.get(ENDPOINTS.BUDGETS, {
        params: { month: selectedMonth },
      });

      if (requestId !== state.activeRequestId) {
        return;
      }

      const budgets = Array.isArray(data && data.budgets) ? data.budgets : [];
      const overallBudget =
        (data && data.summary && data.summary.overallBudget) ||
        budgets.find((b) => b.scope === 'overall') ||
        null;
      const categoryBudgets = budgets.filter((b) => b.scope === 'category');
      const monthLabel = formatMonthLabel((data && data.month) || selectedMonth);

      renderSummary(data && data.summary, monthLabel);
      renderWarnings(data && data.warnings);
      renderOverallBudget(overallBudget);
      renderCategoryBudgets(categoryBudgets);

      global.AppNav.setSubtitle(`Manage spending limits for ${monthLabel}`);
      showPageState('content');
    } catch (error) {
      if (requestId !== state.activeRequestId) {
        return;
      }
      if (error && error.status === 401) {
        return;
      }

      const msg = error.message || 'Unable to load budgets.';
      if (isFirstLoad) {
        showPageState('error', msg);
      } else {
        showAlert(els.pageAlert, msg, 'error');
      }
    }
  }

  /* ================= Add / Edit Modal ================= */

  function setModalScope(scope, selectedCategory) {
    const safeScope = scope === 'category' ? 'category' : 'overall';
    els.budgetScope.value = safeScope;

    const isOverall = safeScope === 'overall';
    els.scopeBtnOverall.classList.toggle('is-active', isOverall);
    els.scopeBtnOverall.setAttribute('aria-pressed', isOverall ? 'true' : 'false');
    els.scopeBtnCategory.classList.toggle('is-active', !isOverall);
    els.scopeBtnCategory.setAttribute('aria-pressed', !isOverall ? 'true' : 'false');

    els.budgetCategoryGroup.classList.toggle('hidden', isOverall);
    if (!isOverall) {
      populateCategoryOptions(selectedCategory || '');
    } else {
      setFieldError(els.budgetCategory, els.budgetCategoryError, '');
    }
  }

  function openAddBudgetModal(defaultScope) {
    state.editingBudget = null;
    clearAlert(els.budgetModalAlert);
    clearFormErrors(els.budgetForm);
    els.budgetForm.reset();

    els.budgetModalTitle.textContent = 'Set Budget';
    els.budgetModalSubtitle.textContent = 'Create a monthly spending limit';
    els.saveBudgetBtn.textContent = 'Save Budget';
    els.budgetMonth.value = state.selectedMonth;
    setModalScope(defaultScope || 'overall', '');

    openModal(els.budgetModal, els.budgetAmount);
  }

  async function openEditBudgetModal(id) {
    if (!id) return;
    state.editingBudget = null;
    clearAlert(els.budgetModalAlert);
    clearFormErrors(els.budgetForm);
    els.budgetForm.reset();

    els.budgetModalTitle.textContent = 'Edit Budget';
    els.budgetModalSubtitle.textContent = 'Loading budget details...';
    els.saveBudgetBtn.textContent = 'Update Budget';
    setButtonLoading(els.saveBudgetBtn, true, 'Loading...');
    openModal(els.budgetModal, els.budgetAmount);

    try {
      const data = await global.AppApi.get(
        `${ENDPOINTS.BUDGETS}/${encodeURIComponent(id)}`
      );
      const budget = data && data.budget ? data.budget : null;
      if (!budget) {
        throw new Error('Budget details could not be loaded.');
      }

      state.editingBudget = budget;
      els.budgetModalSubtitle.textContent = 'Update the limit, scope, or month';
      els.budgetMonth.value = budget.month || state.selectedMonth;
      setModalScope(budget.scope, budget.category || '');
      els.budgetAmount.value =
        budget.amount !== undefined ? String(budget.amount) : '';

      if (budget.warning) {
        showAlert(els.budgetModalAlert, formatExceededWarning(budget, budget.month), 'warning');
      }
    } catch (error) {
      if (error && error.status === 401) return;
      showAlert(
        els.budgetModalAlert,
        error.message || 'Unable to load budget for editing.',
        'error'
      );
      els.budgetModalSubtitle.textContent = 'Failed to load budget';
    } finally {
      setButtonLoading(els.saveBudgetBtn, false);
    }
  }

  function validateBudgetForm() {
    clearFormErrors(els.budgetForm);
    let hasError = false;

    const scope = els.budgetScope.value;
    const month = els.budgetMonth.value.trim();
    const category = els.budgetCategory.value.trim();
    const amountRaw = els.budgetAmount.value.trim();
    const amount = Number(amountRaw);

    if (scope !== 'overall' && scope !== 'category') {
      els.budgetScopeError.textContent = 'Scope must be either overall or category.';
      hasError = true;
    }

    if (!MONTH_REGEX.test(month)) {
      setFieldError(
        els.budgetMonth,
        els.budgetMonthError,
        'Please select a valid month (YYYY-MM).'
      );
      hasError = true;
    }

    if (scope === 'category' && !category) {
      setFieldError(
        els.budgetCategory,
        els.budgetCategoryError,
        'Please select an expense category.'
      );
      hasError = true;
    }

    if (!amountRaw || !Number.isFinite(amount) || amount <= 0) {
      setFieldError(
        els.budgetAmount,
        els.budgetAmountError,
        'Budget amount must be a positive number greater than 0.'
      );
      hasError = true;
    }

    if (hasError) {
      return null;
    }

    return scope === 'overall'
      ? { month, scope: 'overall', amount }
      : { month, scope: 'category', category, amount };
  }

  async function handleBudgetSubmit(event) {
    event.preventDefault();
    if (state.isSubmitting) return;

    clearAlert(els.budgetModalAlert);
    const payload = validateBudgetForm();
    if (!payload) return;

    state.isSubmitting = true;
    const isEdit = Boolean(state.editingBudget);
    setButtonLoading(els.saveBudgetBtn, true, isEdit ? 'Updating...' : 'Saving...');

    try {
      let data;
      if (isEdit) {
        const orig = state.editingBudget;
        const onlyAmountChanged =
          payload.month === orig.month &&
          payload.scope === orig.scope &&
          (payload.scope === 'overall' || payload.category === orig.category);

        const endpoint = `${ENDPOINTS.BUDGETS}/${encodeURIComponent(orig._id)}`;
        if (onlyAmountChanged) {
          data = await global.AppApi.patch(endpoint, { amount: payload.amount });
        } else {
          data = await global.AppApi.put(endpoint, payload);
        }
      } else {
        data = await global.AppApi.post(ENDPOINTS.BUDGETS, payload);
      }

      closeModal(els.budgetModal);

      const savedMonth =
        (data && data.budget && data.budget.month) || payload.month;
      state.selectedMonth = savedMonth;
      if (els.monthSelector) {
        els.monthSelector.value = savedMonth;
      }

      const savedBudget = data && data.budget;
      const noticeMsg =
        data && data.warning
          ? `${data.message || 'Budget saved.'} — ${formatExceededWarning(savedBudget, savedMonth)}`
          : (data && data.message) ||
            (isEdit ? 'Budget updated successfully.' : 'Budget created successfully.');
      showAlert(els.pageAlert, noticeMsg, data && data.warning ? 'warning' : 'success');

      await loadBudgets(savedMonth);
    } catch (error) {
      if (error && error.status === 401) return;
      showAlert(
        els.budgetModalAlert,
        error.message || 'Unable to save budget.',
        'error'
      );
    } finally {
      state.isSubmitting = false;
      setButtonLoading(els.saveBudgetBtn, false);
    }
  }

  /* ================= Delete Confirmation ================= */

  function openDeleteConfirm(target) {
    state.pendingDelete = target;
    clearAlert(els.confirmAlert);
    els.confirmTitle.textContent = 'Delete budget';
    els.confirmMessage.textContent = `Are you sure you want to delete the ${target.label}? Your transactions will not be affected.`;
    openModal(els.confirmModal, els.cancelConfirmBtn);
  }

  async function handleConfirmDelete() {
    if (!state.pendingDelete || state.isDeleting) return;

    const target = state.pendingDelete;
    state.isDeleting = true;
    clearAlert(els.confirmAlert);
    setButtonLoading(els.confirmDeleteBtn, true, 'Deleting...');

    try {
      const data = await global.AppApi.delete(
        `${ENDPOINTS.BUDGETS}/${encodeURIComponent(target.id)}`
      );
      closeModal(els.confirmModal);
      state.pendingDelete = null;
      showAlert(
        els.pageAlert,
        (data && data.message) || 'Budget deleted successfully.',
        'success'
      );
      await loadBudgets(state.selectedMonth);
    } catch (error) {
      if (error && error.status === 401) return;
      showAlert(
        els.confirmAlert,
        error.message || 'Could not delete budget.',
        'error'
      );
    } finally {
      state.isDeleting = false;
      setButtonLoading(els.confirmDeleteBtn, false);
    }
  }

  /* ================= Event Binding ================= */

  function bindEvents() {
    els.monthSelector.addEventListener('change', () => {
      if (MONTH_REGEX.test(els.monthSelector.value)) {
        clearAlert(els.pageAlert);
        loadBudgets(els.monthSelector.value);
      }
    });

    els.openAddBudgetBtn.addEventListener('click', () => openAddBudgetModal('overall'));
    els.emptySetOverallBtn.addEventListener('click', () => openAddBudgetModal('overall'));
    els.quickSetOverallBtn.addEventListener('click', () => openAddBudgetModal('overall'));
    els.emptyAddCategoryBtn.addEventListener('click', () => openAddBudgetModal('category'));
    els.quickAddCategoryBtn.addEventListener('click', () => openAddBudgetModal('category'));
    els.retryBudgetsBtn.addEventListener('click', () => loadBudgets(state.selectedMonth));

    // Budget Modal
    els.closeBudgetModalBtn.addEventListener('click', () => closeModal(els.budgetModal));
    els.cancelBudgetModalBtn.addEventListener('click', () => closeModal(els.budgetModal));
    els.budgetModal.addEventListener('click', (e) => {
      if (e.target === els.budgetModal) closeModal(els.budgetModal);
    });
    els.scopeBtnOverall.addEventListener('click', () => setModalScope('overall', ''));
    els.scopeBtnCategory.addEventListener('click', () =>
      setModalScope('category', els.budgetCategory.value)
    );
    els.budgetMonth.addEventListener('change', () =>
      setFieldError(els.budgetMonth, els.budgetMonthError, '')
    );
    els.budgetCategory.addEventListener('change', () =>
      setFieldError(els.budgetCategory, els.budgetCategoryError, '')
    );
    els.budgetAmount.addEventListener('input', () =>
      setFieldError(els.budgetAmount, els.budgetAmountError, '')
    );
    els.budgetForm.addEventListener('submit', handleBudgetSubmit);

    // Confirm Modal
    els.closeConfirmBtn.addEventListener('click', () => {
      state.pendingDelete = null;
      closeModal(els.confirmModal);
    });
    els.cancelConfirmBtn.addEventListener('click', () => {
      state.pendingDelete = null;
      closeModal(els.confirmModal);
    });
    els.confirmModal.addEventListener('click', (e) => {
      if (e.target === els.confirmModal) {
        state.pendingDelete = null;
        closeModal(els.confirmModal);
      }
    });
    els.confirmDeleteBtn.addEventListener('click', handleConfirmDelete);

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (!els.confirmModal.classList.contains('hidden')) {
        state.pendingDelete = null;
        closeModal(els.confirmModal);
      } else if (!els.budgetModal.classList.contains('hidden')) {
        closeModal(els.budgetModal);
      }
    });
  }

  function init() {
    if (!global.AppAuth.requireAuth()) {
      return;
    }

    const initialMonth = getCurrentMonth();
    state.selectedMonth = initialMonth;

    global.AppNav.init({
      activePage: 'budgets',
      title: 'Monthly Budgets',
      subtitle: `Manage spending limits for ${formatMonthLabel(initialMonth)}`,
    });

    cacheElements();
    els.monthSelector.value = initialMonth;
    bindEvents();

    Promise.all([loadExpenseCategories(), loadBudgets(initialMonth)]);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
