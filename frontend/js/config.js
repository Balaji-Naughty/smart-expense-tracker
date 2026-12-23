/* Smart Expense Tracker — Frontend Configuration */
(function (global) {
  'use strict';

  const API_BASE_URL = 'http://localhost:5000/api';

  global.AppConfig = Object.freeze({
    APP_NAME: 'Smart Expense Tracker',
    API_BASE_URL,
    STORAGE_KEY: 'smart_expense_tracker_session',
    ENDPOINTS: Object.freeze({
      HEALTH: '/health',
      REGISTER: '/auth/register',
      LOGIN: '/auth/login',
      CATEGORIES: '/categories',
      TRANSACTIONS: '/transactions',
      DASHBOARD_SUMMARY: '/dashboard/summary',
      BUDGETS: '/budgets',
      REPORTS_MONTHLY: '/reports/monthly',
      REPORTS_CSV: '/reports/export/csv',
    }),
    PAGES: Object.freeze({
      LOGIN: 'login.html',
      REGISTER: 'register.html',
      DASHBOARD: 'dashboard.html',
    }),
  });
})(window);
