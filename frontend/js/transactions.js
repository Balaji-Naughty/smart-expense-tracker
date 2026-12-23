/* Smart Expense Tracker — Transactions & Categories Controller */
(function (global) {
  'use strict';

  const {
    formatCurrency,
    formatDate,
    showAlert,
    clearAlert,
    setFieldError,
    clearFormErrors,
    setButtonLoading,
  } = global.AppUtils;

  const { ENDPOINTS } = global.AppConfig;

  const state = {
    page: 1,
    limit: 10,
    totalPages: 1,
    total: 0,
    editingTxId: null,
    pendingDelete: null, // { kind: 'transaction' | 'category', id, label }
    lastFocusedEl: null,
    activeTxRequestId: 0,
    searchTimer: null,
    isSubmittingTx: false,
    isSubmittingCat: false,
    isDeleting: false,
    categories: {
      defaults: { expense: [], income: [] },
      custom: [],
      merged: { expense: [], income: [] },
    },
  };

  const els = {};

  function cacheElements() {
    const ids = [
      'pageAlert',
      'openCategoriesBtn',
      'openAddTransactionBtn',
      'summaryTotalIncome',
      'summaryTotalExpenses',
      'summaryMatchingCount',
      'filterSearch',
      'filterType',
      'filterCategory',
      'filterStartDate',
      'filterEndDate',
      'filterStatus',
      'filterError',
      'pageLimitSelect',
      'clearFiltersBtn',
      'refreshTransactionsBtn',
      'txListSubtitle',
      'txLoading',
      'txError',
      'txErrorMessage',
      'retryTransactionsBtn',
      'txEmpty',
      'txEmptyTitle',
      'txEmptyMessage',
      'emptyActionBtn',
      'txTableWrap',
      'txTableBody',
      'paginationBar',
      'paginationInfo',
      'prevPageBtn',
      'pageIndicator',
      'nextPageBtn',
      'txModal',
      'txModalTitle',
      'txModalSubtitle',
      'closeTxModalBtn',
      'cancelTxModalBtn',
      'txModalAlert',
      'txForm',
      'typeBtnExpense',
      'typeBtnIncome',
      'txType',
      'txTypeError',
      'txTitle',
      'txTitleError',
      'txAmount',
      'txAmountError',
      'txDate',
      'txDateError',
      'txCategory',
      'txCategoryError',
      'txDescription',
      'txDescriptionError',
      'txDescCount',
      'saveTxBtn',
      'catModal',
      'closeCatModalBtn',
      'doneCatModalBtn',
      'catModalAlert',
      'catForm',
      'catName',
      'catNameError',
      'catType',
      'addCatBtn',
      'customCategoriesList',
      'customCategoriesEmpty',
      'defaultExpenseList',
      'defaultIncomeList',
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

  function getTodayDateString() {
    return new Date().toISOString().slice(0, 10);
  }

  function toDateInputValue(dateValue) {
    if (!dateValue) {
      return getTodayDateString();
    }
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) {
      return getTodayDateString();
    }
    return date.toISOString().slice(0, 10);
  }

  function isValidDateString(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }
    const [year, month, day] = value.split('-').map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return (
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day
    );
  }

  function syncBodyModalLock() {
    const anyOpen =
      (els.txModal && !els.txModal.classList.contains('hidden')) ||
      (els.catModal && !els.catModal.classList.contains('hidden')) ||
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

  function setPageNotice(message, type) {
    showAlert(els.pageAlert, message, type);
  }

  /* ================= Summary ================= */

  async function loadSummaryTotals() {
    try {
      const data = await global.AppApi.get(ENDPOINTS.DASHBOARD_SUMMARY);
      const summary = data && data.summary ? data.summary : null;
      if (!summary) return;
      if (els.summaryTotalIncome) {
        els.summaryTotalIncome.textContent = formatCurrency(summary.totalIncome || 0);
      }
      if (els.summaryTotalExpenses) {
        els.summaryTotalExpenses.textContent = formatCurrency(summary.totalExpenses || 0);
      }
    } catch (error) {
      if (error && error.status === 401) {
        return;
      }
      if (els.summaryTotalIncome) els.summaryTotalIncome.textContent = '—';
      if (els.summaryTotalExpenses) els.summaryTotalExpenses.textContent = '—';
    }
  }

  /* ================= Categories ================= */

  async function loadCategories() {
    try {
      const data = await global.AppApi.get(ENDPOINTS.CATEGORIES);
      if (!data) return;

      const defaults = data.defaults || { expense: [], income: [] };
      const custom = Array.isArray(data.custom) ? data.custom : [];
      const merged = data.categories || { expense: [], income: [] };

      state.categories = {
        defaults: {
          expense: Array.isArray(defaults.expense) ? defaults.expense : [],
          income: Array.isArray(defaults.income) ? defaults.income : [],
        },
        custom,
        merged: {
          expense: Array.isArray(merged.expense) ? merged.expense : [],
          income: Array.isArray(merged.income) ? merged.income : [],
        },
      };

      populateFilterCategoryOptions();
      renderCategoryManager();
    } catch (error) {
      if (error && error.status === 401) {
        return;
      }
      setPageNotice(error.message || 'Unable to load categories.', 'error');
    }
  }

  function populateFilterCategoryOptions() {
    if (!els.filterCategory) return;
    const previousValue = els.filterCategory.value;
    const selectedType = els.filterType ? els.filterType.value : '';

    let names = [];
    if (selectedType === 'expense' || selectedType === 'income') {
      names = [...state.categories.merged[selectedType]];
    } else {
      const seen = new Set();
      [...state.categories.merged.expense, ...state.categories.merged.income].forEach(
        (name) => {
          const key = name.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            names.push(name);
          }
        }
      );
    }

    els.filterCategory.textContent = '';
    const defaultOpt = document.createElement('option');
    defaultOpt.value = '';
    defaultOpt.textContent = 'All categories';
    els.filterCategory.appendChild(defaultOpt);

    names.forEach((name) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      els.filterCategory.appendChild(opt);
    });

    const stillExists = names.some(
      (name) => name.toLowerCase() === previousValue.toLowerCase()
    );
    els.filterCategory.value = stillExists ? previousValue : '';
  }

  function populateModalCategoryOptions(type, selectedCategory) {
    if (!els.txCategory) return;
    const safeType = type === 'income' ? 'income' : 'expense';
    const list = [...(state.categories.merged[safeType] || [])];

    // Preserve a transaction's existing category even if it was later removed from custom categories
    if (
      selectedCategory &&
      !list.some((name) => name.toLowerCase() === selectedCategory.toLowerCase())
    ) {
      list.unshift(selectedCategory);
    }

    els.txCategory.textContent = '';
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Select a category';
    els.txCategory.appendChild(placeholder);

    list.forEach((name) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      els.txCategory.appendChild(opt);
    });

    if (selectedCategory) {
      const match = list.find(
        (name) => name.toLowerCase() === selectedCategory.toLowerCase()
      );
      els.txCategory.value = match || '';
    } else {
      els.txCategory.value = '';
    }
  }

  function renderChipList(container, names) {
    if (!container) return;
    container.textContent = '';
    names.forEach((name) => {
      const chip = document.createElement('span');
      chip.className = 'cat-chip';
      chip.textContent = name;
      container.appendChild(chip);
    });
  }

  function renderCategoryManager() {
    renderChipList(els.defaultExpenseList, state.categories.defaults.expense);
    renderChipList(els.defaultIncomeList, state.categories.defaults.income);

    if (!els.customCategoriesList || !els.customCategoriesEmpty) return;
    els.customCategoriesList.textContent = '';

    const custom = state.categories.custom;
    if (custom.length === 0) {
      els.customCategoriesEmpty.classList.remove('hidden');
      return;
    }

    els.customCategoriesEmpty.classList.add('hidden');
    custom.forEach((cat) => {
      const row = document.createElement('div');
      row.className = 'cat-custom-item';

      const meta = document.createElement('div');
      meta.className = 'cat-custom-meta';

      const badge = document.createElement('span');
      badge.className =
        cat.type === 'income'
          ? 'type-badge type-badge--income'
          : 'type-badge type-badge--expense';
      badge.textContent = cat.type === 'income' ? 'Income' : 'Expense';

      const nameEl = document.createElement('span');
      nameEl.className = 'cat-custom-name';
      nameEl.textContent = cat.name;

      meta.appendChild(badge);
      meta.appendChild(nameEl);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-delete-outline btn-sm';
      delBtn.textContent = 'Delete';
      delBtn.setAttribute('aria-label', `Delete custom category ${cat.name}`);
      delBtn.addEventListener('click', () => {
        openDeleteConfirm({
          kind: 'category',
          id: cat._id,
          label: cat.name,
        });
      });

      row.appendChild(meta);
      row.appendChild(delBtn);
      els.customCategoriesList.appendChild(row);
    });
  }

  async function handleAddCategory(event) {
    event.preventDefault();
    if (state.isSubmittingCat) return;

    clearAlert(els.catModalAlert);
    setFieldError(els.catName, els.catNameError, '');

    const name = els.catName.value.trim();
    const type = els.catType.value === 'income' ? 'income' : 'expense';

    if (!name) {
      setFieldError(els.catName, els.catNameError, 'Category name is required.');
      return;
    }
    if (name.length > 50) {
      setFieldError(
        els.catName,
        els.catNameError,
        'Category name cannot exceed 50 characters.'
      );
      return;
    }

    state.isSubmittingCat = true;
    setButtonLoading(els.addCatBtn, true, 'Adding...');

    try {
      const data = await global.AppApi.post(ENDPOINTS.CATEGORIES, { name, type });
      els.catName.value = '';
      showAlert(
        els.catModalAlert,
        (data && data.message) || 'Category added successfully.',
        'success'
      );
      await loadCategories();
      // Keep transaction modal dropdown updated if open
      if (els.txModal && !els.txModal.classList.contains('hidden')) {
        populateModalCategoryOptions(els.txType.value, els.txCategory.value);
      }
    } catch (error) {
      if (error && error.status === 401) return;
      showAlert(
        els.catModalAlert,
        error.message || 'Could not add category.',
        'error'
      );
    } finally {
      state.isSubmittingCat = false;
      setButtonLoading(els.addCatBtn, false);
    }
  }

  /* ================= Filtering & Transactions List ================= */

  function hasActiveFilters() {
    return Boolean(
      (els.filterSearch && els.filterSearch.value.trim()) ||
        (els.filterType && els.filterType.value) ||
        (els.filterCategory && els.filterCategory.value) ||
        (els.filterStartDate && els.filterStartDate.value) ||
        (els.filterEndDate && els.filterEndDate.value)
    );
  }

  function updateFilterStatusText(total) {
    if (!els.filterStatus) return;
    if (hasActiveFilters()) {
      const word = total === 1 ? 'transaction' : 'transactions';
      els.filterStatus.textContent = `Filtered results: ${total} matching ${word}`;
    } else {
      els.filterStatus.textContent = 'Showing all recorded transactions';
    }
  }

  function getActiveQueryParams() {
    const startDate = els.filterStartDate ? els.filterStartDate.value : '';
    const endDate = els.filterEndDate ? els.filterEndDate.value : '';

    if (els.filterError) {
      els.filterError.textContent = '';
    }

    if (startDate && endDate && startDate > endDate) {
      if (els.filterError) {
        els.filterError.textContent = 'Start date cannot be after end date.';
      }
      return null;
    }

    return {
      search: els.filterSearch ? els.filterSearch.value.trim() : '',
      type: els.filterType ? els.filterType.value : '',
      category: els.filterCategory ? els.filterCategory.value : '',
      startDate,
      endDate,
      page: state.page,
      limit: state.limit,
    };
  }

  function showListState(mode, errorMessage) {
    if (els.txLoading) els.txLoading.classList.toggle('hidden', mode !== 'loading');
    if (els.txError) els.txError.classList.toggle('hidden', mode !== 'error');
    if (els.txEmpty) els.txEmpty.classList.toggle('hidden', mode !== 'empty');
    if (els.txTableWrap) els.txTableWrap.classList.toggle('hidden', mode !== 'table');
    if (els.paginationBar) {
      els.paginationBar.classList.toggle('hidden', mode !== 'table');
    }

    if (mode === 'error' && els.txErrorMessage) {
      els.txErrorMessage.textContent =
        errorMessage || 'Unable to load transactions.';
    }

    if (mode === 'empty') {
      const filtered = hasActiveFilters();
      if (els.txEmptyTitle) {
        els.txEmptyTitle.textContent = filtered
          ? 'No matching transactions found'
          : 'No transactions yet';
      }
      if (els.txEmptyMessage) {
        els.txEmptyMessage.textContent = filtered
          ? 'Try adjusting or clearing your search and filter criteria.'
          : 'Click "+ Add Transaction" to record your first income or expense.';
      }
      if (els.emptyActionBtn) {
        els.emptyActionBtn.textContent = filtered
          ? 'Clear filters'
          : '+ Add Transaction';
      }
    }
  }

  function renderTransactionsTable(transactions) {
    if (!els.txTableBody) return;
    els.txTableBody.textContent = '';

    transactions.forEach((tx) => {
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

      const actionsTd = document.createElement('td');
      actionsTd.setAttribute('data-label', 'Actions');
      actionsTd.className = 'text-right';
      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'row-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-secondary btn-sm';
      editBtn.textContent = 'Edit';
      editBtn.setAttribute('aria-label', `Edit transaction ${tx.title || ''}`);
      editBtn.addEventListener('click', () => openEditTransactionModal(tx._id));

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn-delete-outline btn-sm';
      deleteBtn.textContent = 'Delete';
      deleteBtn.setAttribute('aria-label', `Delete transaction ${tx.title || ''}`);
      deleteBtn.addEventListener('click', () => {
        openDeleteConfirm({
          kind: 'transaction',
          id: tx._id,
          label: tx.title || 'this transaction',
        });
      });

      actionsWrap.appendChild(editBtn);
      actionsWrap.appendChild(deleteBtn);
      actionsTd.appendChild(actionsWrap);

      row.appendChild(dateTd);
      row.appendChild(titleTd);
      row.appendChild(categoryTd);
      row.appendChild(typeTd);
      row.appendChild(amountTd);
      row.appendChild(actionsTd);

      els.txTableBody.appendChild(row);
    });
  }

  function renderPagination(count, total, page, totalPages) {
    if (!els.paginationInfo || !els.pageIndicator || !els.prevPageBtn || !els.nextPageBtn) {
      return;
    }

    const start = total === 0 ? 0 : (page - 1) * state.limit + 1;
    const end = Math.min(total, start + count - 1);
    const word = total === 1 ? 'transaction' : 'transactions';

    els.paginationInfo.textContent = `Showing ${start}–${end} of ${total} ${word}`;
    els.pageIndicator.textContent = `Page ${page} of ${totalPages}`;
    els.prevPageBtn.disabled = page <= 1;
    els.nextPageBtn.disabled = page >= totalPages;
  }

  async function loadTransactions() {
    const params = getActiveQueryParams();
    if (!params) {
      return;
    }

    const requestId = ++state.activeTxRequestId;
    showListState('loading');

    try {
      const data = await global.AppApi.get(ENDPOINTS.TRANSACTIONS, { params });
      if (requestId !== state.activeTxRequestId) {
        return;
      }

      const list = Array.isArray(data && data.transactions) ? data.transactions : [];
      const total = Number(data && data.total) || 0;
      const page = Number(data && data.page) || 1;
      const totalPages = Math.max(1, Number(data && data.totalPages) || 1);

      state.total = total;
      state.page = page;
      state.totalPages = totalPages;

      if (els.summaryMatchingCount) {
        els.summaryMatchingCount.textContent = String(total);
      }
      updateFilterStatusText(total);

      if (els.txListSubtitle) {
        els.txListSubtitle.textContent = hasActiveFilters()
          ? `${total} matching result${total === 1 ? '' : 's'}`
          : 'Manage your income and expense entries';
      }

      if (list.length === 0) {
        if (page > 1 && total > 0) {
          state.page = totalPages;
          await loadTransactions();
          return;
        }
        showListState('empty');
        return;
      }

      renderTransactionsTable(list);
      renderPagination(list.length, total, page, totalPages);
      showListState('table');
    } catch (error) {
      if (requestId !== state.activeTxRequestId) {
        return;
      }
      if (error && error.status === 401) {
        return;
      }
      showListState('error', error.message || 'Unable to load transactions.');
    }
  }

  function clearFilters() {
    if (els.filterSearch) els.filterSearch.value = '';
    if (els.filterType) els.filterType.value = '';
    populateFilterCategoryOptions();
    if (els.filterCategory) els.filterCategory.value = '';
    if (els.filterStartDate) els.filterStartDate.value = '';
    if (els.filterEndDate) els.filterEndDate.value = '';
    if (els.filterError) els.filterError.textContent = '';
    state.page = 1;
    loadTransactions();
  }

  /* ================= Transaction Add / Edit Modal ================= */

  function setModalType(type, selectedCategory) {
    const safeType = type === 'income' ? 'income' : 'expense';
    els.txType.value = safeType;

    const isExpense = safeType === 'expense';
    els.typeBtnExpense.classList.toggle('is-active-expense', isExpense);
    els.typeBtnExpense.setAttribute('aria-pressed', isExpense ? 'true' : 'false');
    els.typeBtnIncome.classList.toggle('is-active-income', !isExpense);
    els.typeBtnIncome.setAttribute('aria-pressed', !isExpense ? 'true' : 'false');

    populateModalCategoryOptions(safeType, selectedCategory || '');
  }

  function updateDescCounter() {
    if (!els.txDescription || !els.txDescCount) return;
    els.txDescCount.textContent = `${els.txDescription.value.length} / 500`;
  }

  function openAddTransactionModal() {
    state.editingTxId = null;
    clearAlert(els.txModalAlert);
    clearFormErrors(els.txForm);
    els.txForm.reset();

    els.txModalTitle.textContent = 'Add Transaction';
    els.txModalSubtitle.textContent = 'Record a new income or expense entry';
    els.saveTxBtn.textContent = 'Save Transaction';
    els.txDate.value = getTodayDateString();
    setModalType('expense', '');
    updateDescCounter();

    openModal(els.txModal, els.txTitle);
  }

  async function openEditTransactionModal(id) {
    if (!id) return;
    state.editingTxId = id;
    clearAlert(els.txModalAlert);
    clearFormErrors(els.txForm);
    els.txForm.reset();

    els.txModalTitle.textContent = 'Edit Transaction';
    els.txModalSubtitle.textContent = 'Loading transaction details...';
    els.saveTxBtn.textContent = 'Update Transaction';
    setButtonLoading(els.saveTxBtn, true, 'Loading...');
    openModal(els.txModal, els.txTitle);

    try {
      const data = await global.AppApi.get(`${ENDPOINTS.TRANSACTIONS}/${encodeURIComponent(id)}`);
      const tx = data && data.transaction ? data.transaction : null;
      if (!tx) {
        throw new Error('Transaction details could not be loaded.');
      }

      els.txModalSubtitle.textContent = 'Update the details for this entry';
      setModalType(tx.type, tx.category || '');
      els.txTitle.value = tx.title || '';
      els.txAmount.value = tx.amount !== undefined ? String(tx.amount) : '';
      els.txDate.value = toDateInputValue(tx.date);
      els.txDescription.value = tx.description || '';
      updateDescCounter();
    } catch (error) {
      if (error && error.status === 401) return;
      showAlert(
        els.txModalAlert,
        error.message || 'Unable to load transaction for editing.',
        'error'
      );
      els.txModalSubtitle.textContent = 'Failed to load transaction';
    } finally {
      setButtonLoading(els.saveTxBtn, false);
    }
  }

  function validateTransactionForm() {
    clearFormErrors(els.txForm);
    let hasError = false;

    const type = els.txType.value;
    const title = els.txTitle.value.trim();
    const amountRaw = els.txAmount.value.trim();
    const amount = Number(amountRaw);
    const category = els.txCategory.value.trim();
    const date = els.txDate.value.trim();
    const description = els.txDescription.value.trim();

    if (type !== 'income' && type !== 'expense') {
      els.txTypeError.textContent = 'Type must be either income or expense.';
      hasError = true;
    }

    if (title.length < 2) {
      setFieldError(els.txTitle, els.txTitleError, 'Title must be at least 2 characters long.');
      hasError = true;
    } else if (title.length > 100) {
      setFieldError(els.txTitle, els.txTitleError, 'Title cannot exceed 100 characters.');
      hasError = true;
    }

    if (!amountRaw || !Number.isFinite(amount) || amount <= 0) {
      setFieldError(els.txAmount, els.txAmountError, 'Amount must be a positive number greater than 0.');
      hasError = true;
    }

    if (!category) {
      setFieldError(els.txCategory, els.txCategoryError, 'Please select a category.');
      hasError = true;
    }

    if (!isValidDateString(date)) {
      setFieldError(els.txDate, els.txDateError, 'Please provide a valid date.');
      hasError = true;
    }

    if (description.length > 500) {
      setFieldError(els.txDescription, els.txDescriptionError, 'Description cannot exceed 500 characters.');
      hasError = true;
    }

    if (hasError) {
      return null;
    }

    return {
      title,
      amount,
      type,
      category,
      date,
      description,
    };
  }

  async function handleTransactionSubmit(event) {
    event.preventDefault();
    if (state.isSubmittingTx) return;

    clearAlert(els.txModalAlert);
    const payload = validateTransactionForm();
    if (!payload) {
      return;
    }

    state.isSubmittingTx = true;
    const isEdit = Boolean(state.editingTxId);
    setButtonLoading(els.saveTxBtn, true, isEdit ? 'Updating...' : 'Saving...');

    try {
      let data;
      if (isEdit) {
        data = await global.AppApi.put(
          `${ENDPOINTS.TRANSACTIONS}/${encodeURIComponent(state.editingTxId)}`,
          payload
        );
      } else {
        data = await global.AppApi.post(ENDPOINTS.TRANSACTIONS, payload);
      }

      closeModal(els.txModal);
      setPageNotice(
        (data && data.message) ||
          (isEdit ? 'Transaction updated successfully.' : 'Transaction added successfully.'),
        'success'
      );

      await Promise.all([loadTransactions(), loadSummaryTotals()]);
    } catch (error) {
      if (error && error.status === 401) return;
      showAlert(
        els.txModalAlert,
        error.message || 'Unable to save transaction.',
        'error'
      );
    } finally {
      state.isSubmittingTx = false;
      setButtonLoading(els.saveTxBtn, false);
    }
  }

  /* ================= Delete Confirmation ================= */

  function openDeleteConfirm(target) {
    state.pendingDelete = target;
    clearAlert(els.confirmAlert);

    if (target.kind === 'category') {
      els.confirmTitle.textContent = 'Delete custom category';
      els.confirmMessage.textContent = `Are you sure you want to delete the category "${target.label}"? Existing transactions using this name will not be deleted.`;
    } else {
      els.confirmTitle.textContent = 'Delete transaction';
      els.confirmMessage.textContent = `Are you sure you want to delete "${target.label}"? This action cannot be undone.`;
    }

    openModal(els.confirmModal, els.cancelConfirmBtn);
  }

  async function handleConfirmDelete() {
    if (!state.pendingDelete || state.isDeleting) return;

    const target = state.pendingDelete;
    state.isDeleting = true;
    clearAlert(els.confirmAlert);
    setButtonLoading(els.confirmDeleteBtn, true, 'Deleting...');

    try {
      if (target.kind === 'category') {
        const data = await global.AppApi.delete(
          `${ENDPOINTS.CATEGORIES}/${encodeURIComponent(target.id)}`
        );
        closeModal(els.confirmModal);
        state.pendingDelete = null;
        showAlert(
          els.catModalAlert,
          (data && data.message) || 'Category deleted successfully.',
          'success'
        );
        await loadCategories();
      } else {
        const data = await global.AppApi.delete(
          `${ENDPOINTS.TRANSACTIONS}/${encodeURIComponent(target.id)}`
        );
        closeModal(els.confirmModal);
        state.pendingDelete = null;
        setPageNotice(
          (data && data.message) || 'Transaction deleted successfully.',
          'success'
        );
        await Promise.all([loadTransactions(), loadSummaryTotals()]);
      }
    } catch (error) {
      if (error && error.status === 401) return;
      showAlert(
        els.confirmAlert,
        error.message || 'Deletion failed. Please try again.',
        'error'
      );
    } finally {
      state.isDeleting = false;
      setButtonLoading(els.confirmDeleteBtn, false);
    }
  }

  /* ================= Event Binding ================= */

  function bindEvents() {
    els.openAddTransactionBtn.addEventListener('click', openAddTransactionModal);
    els.openCategoriesBtn.addEventListener('click', () => {
      clearAlert(els.catModalAlert);
      setFieldError(els.catName, els.catNameError, '');
      openModal(els.catModal, els.catName);
    });

    els.emptyActionBtn.addEventListener('click', () => {
      if (hasActiveFilters()) {
        clearFilters();
      } else {
        openAddTransactionModal();
      }
    });

    els.refreshTransactionsBtn.addEventListener('click', () => {
      clearAlert(els.pageAlert);
      loadTransactions();
      loadSummaryTotals();
    });

    els.retryTransactionsBtn.addEventListener('click', loadTransactions);
    els.clearFiltersBtn.addEventListener('click', clearFilters);

    els.filterSearch.addEventListener('input', () => {
      clearTimeout(state.searchTimer);
      state.searchTimer = setTimeout(() => {
        state.page = 1;
        loadTransactions();
      }, 300);
    });

    els.filterType.addEventListener('change', () => {
      populateFilterCategoryOptions();
      state.page = 1;
      loadTransactions();
    });

    els.filterCategory.addEventListener('change', () => {
      state.page = 1;
      loadTransactions();
    });

    els.filterStartDate.addEventListener('change', () => {
      state.page = 1;
      loadTransactions();
    });

    els.filterEndDate.addEventListener('change', () => {
      state.page = 1;
      loadTransactions();
    });

    els.pageLimitSelect.addEventListener('change', () => {
      state.limit = Number(els.pageLimitSelect.value) || 10;
      state.page = 1;
      loadTransactions();
    });

    els.prevPageBtn.addEventListener('click', () => {
      if (state.page > 1) {
        state.page -= 1;
        loadTransactions();
      }
    });

    els.nextPageBtn.addEventListener('click', () => {
      if (state.page < state.totalPages) {
        state.page += 1;
        loadTransactions();
      }
    });

    // Transaction Modal
    els.closeTxModalBtn.addEventListener('click', () => closeModal(els.txModal));
    els.cancelTxModalBtn.addEventListener('click', () => closeModal(els.txModal));
    els.txModal.addEventListener('click', (e) => {
      if (e.target === els.txModal) closeModal(els.txModal);
    });
    els.typeBtnExpense.addEventListener('click', () => setModalType('expense', ''));
    els.typeBtnIncome.addEventListener('click', () => setModalType('income', ''));
    els.txDescription.addEventListener('input', updateDescCounter);
    els.txTitle.addEventListener('input', () => setFieldError(els.txTitle, els.txTitleError, ''));
    els.txAmount.addEventListener('input', () => setFieldError(els.txAmount, els.txAmountError, ''));
    els.txCategory.addEventListener('change', () => setFieldError(els.txCategory, els.txCategoryError, ''));
    els.txDate.addEventListener('change', () => setFieldError(els.txDate, els.txDateError, ''));
    els.txForm.addEventListener('submit', handleTransactionSubmit);

    // Categories Modal
    els.closeCatModalBtn.addEventListener('click', () => closeModal(els.catModal));
    els.doneCatModalBtn.addEventListener('click', () => closeModal(els.catModal));
    els.catModal.addEventListener('click', (e) => {
      if (e.target === els.catModal) closeModal(els.catModal);
    });
    els.catName.addEventListener('input', () => setFieldError(els.catName, els.catNameError, ''));
    els.catForm.addEventListener('submit', handleAddCategory);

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

    // Escape closes top-most open modal
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (!els.confirmModal.classList.contains('hidden')) {
        state.pendingDelete = null;
        closeModal(els.confirmModal);
      } else if (!els.txModal.classList.contains('hidden')) {
        closeModal(els.txModal);
      } else if (!els.catModal.classList.contains('hidden')) {
        closeModal(els.catModal);
      }
    });
  }

  function init() {
    if (!global.AppAuth.requireAuth()) {
      return;
    }

    global.AppNav.init({
      activePage: 'transactions',
      title: 'Transactions',
      subtitle: 'Add, edit, search, and categorize your income and expenses',
    });

    cacheElements();
    bindEvents();

    Promise.all([loadCategories(), loadSummaryTotals(), loadTransactions()]);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
