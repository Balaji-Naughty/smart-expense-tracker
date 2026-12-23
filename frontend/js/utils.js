/* Smart Expense Tracker — Shared UI & Formatting Utilities */
(function (global) {
  'use strict';

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const ALERT_ICONS = Object.freeze({
    error:
      '<svg class="alert-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
    success:
      '<svg class="alert-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
    warning:
      '<svg class="alert-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    info:
      '<svg class="alert-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
  });

  function escapeHtml(value) {
    if (value === null || value === undefined) {
      return '';
    }
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isValidEmail(email) {
    return typeof email === 'string' && EMAIL_REGEX.test(email.trim());
  }

  function showAlert(container, message, type) {
    if (!container) {
      return;
    }
    const safeType = Object.prototype.hasOwnProperty.call(ALERT_ICONS, type)
      ? type
      : 'info';

    container.textContent = '';
    const wrapper = document.createElement('div');
    wrapper.className = `alert alert-${safeType}`;
    wrapper.setAttribute('role', safeType === 'error' ? 'alert' : 'status');
    wrapper.setAttribute('aria-live', safeType === 'error' ? 'assertive' : 'polite');

    const iconHolder = document.createElement('span');
    iconHolder.innerHTML = ALERT_ICONS[safeType];

    const textNode = document.createElement('span');
    textNode.textContent = String(message || '');

    wrapper.appendChild(iconHolder);
    wrapper.appendChild(textNode);
    container.appendChild(wrapper);
  }

  function clearAlert(container) {
    if (container) {
      container.textContent = '';
    }
  }

  function setFieldError(inputEl, errorEl, message) {
    if (inputEl) {
      inputEl.classList.toggle('is-invalid', Boolean(message));
      inputEl.setAttribute('aria-invalid', message ? 'true' : 'false');
    }
    if (errorEl) {
      errorEl.textContent = message || '';
    }
  }

  function clearFormErrors(form) {
    if (!form) {
      return;
    }
    form.querySelectorAll('.is-invalid').forEach((el) => {
      el.classList.remove('is-invalid');
      el.setAttribute('aria-invalid', 'false');
    });
    form.querySelectorAll('.field-error').forEach((el) => {
      el.textContent = '';
    });
  }

  function setButtonLoading(button, isLoading, loadingLabel) {
    if (!button) {
      return;
    }

    if (isLoading) {
      if (!button.dataset.originalLabel) {
        button.dataset.originalLabel = button.textContent.trim();
      }
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      button.textContent = '';

      const spinner = document.createElement('span');
      spinner.className = 'spinner';
      spinner.setAttribute('aria-hidden', 'true');

      const label = document.createElement('span');
      label.textContent = loadingLabel || 'Please wait...';

      button.appendChild(spinner);
      button.appendChild(label);
    } else {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      button.textContent = button.dataset.originalLabel || button.textContent;
      delete button.dataset.originalLabel;
    }
  }

  function getInitials(name) {
    if (typeof name !== 'string' || !name.trim()) {
      return 'U';
    }
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function formatDate(dateValue) {
    if (!dateValue) {
      return '—';
    }
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) {
      return '—';
    }
    return new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  }

  function formatCurrency(amount, currency) {
    const num = Number(amount);
    const safeNum = Number.isFinite(num) ? num : 0;
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeNum);
  }

  function getCurrentMonth() {
    return new Date().toISOString().slice(0, 7);
  }

  function getQueryParam(name) {
    return new URLSearchParams(global.location.search).get(name);
  }

  global.AppUtils = Object.freeze({
    escapeHtml,
    isValidEmail,
    showAlert,
    clearAlert,
    setFieldError,
    clearFormErrors,
    setButtonLoading,
    getInitials,
    formatDate,
    formatCurrency,
    getCurrentMonth,
    getQueryParam,
  });
})(window);
