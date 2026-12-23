/* Smart Expense Tracker — Authentication & Session Management */
(function (global) {
  'use strict';

  const { STORAGE_KEY, ENDPOINTS, PAGES } = global.AppConfig;
  const {
    isValidEmail,
    showAlert,
    clearAlert,
    setFieldError,
    clearFormErrors,
    setButtonLoading,
    getInitials,
    formatDate,
    getQueryParam,
  } = global.AppUtils;

  const EYE_OPEN_ICON =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_CLOSED_ICON =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

  function isInsidePagesDir() {
    const pathname = global.location.pathname.replace(/\\/g, '/');
    return /\/pages\/[^/]*$/.test(pathname);
  }

  function resolvePagePath(pageFile) {
    return isInsidePagesDir() ? `./${pageFile}` : `./pages/${pageFile}`;
  }

  function clearSession() {
    try {
      global.localStorage.removeItem(STORAGE_KEY);
    } catch (_) {
      // Ignore storage access errors
    }
    try {
      global.sessionStorage.removeItem(STORAGE_KEY);
    } catch (_) {
      // Ignore storage access errors
    }
  }

  function normalizeUser(user) {
    if (!user || typeof user !== 'object') {
      return null;
    }
    if (!user.id || typeof user.email !== 'string') {
      return null;
    }
    return {
      id: String(user.id),
      name: typeof user.name === 'string' ? user.name : '',
      email: user.email,
      createdAt: user.createdAt || null,
      updatedAt: user.updatedAt || null,
    };
  }

  function saveSession(authResponse, remember) {
    if (
      !authResponse ||
      typeof authResponse.token !== 'string' ||
      !authResponse.token.trim()
    ) {
      throw new Error('Server response did not include a valid token.');
    }

    const user = normalizeUser(authResponse.user);
    if (!user) {
      throw new Error('Server response did not include valid user details.');
    }

    const payload = {
      token: authResponse.token,
      user,
      savedAt: new Date().toISOString(),
    };

    clearSession();

    const storage = remember ? global.localStorage : global.sessionStorage;
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return payload;
  }

  function getSession() {
    let raw = null;
    try {
      raw =
        global.localStorage.getItem(STORAGE_KEY) ||
        global.sessionStorage.getItem(STORAGE_KEY);
    } catch (_) {
      return null;
    }

    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw);
      const user = normalizeUser(parsed && parsed.user);
      if (!parsed || typeof parsed.token !== 'string' || !parsed.token || !user) {
        clearSession();
        return null;
      }
      return {
        token: parsed.token,
        user,
        savedAt: parsed.savedAt || null,
      };
    } catch (_) {
      clearSession();
      return null;
    }
  }

  function getToken() {
    const session = getSession();
    return session ? session.token : null;
  }

  function getCurrentUser() {
    const session = getSession();
    return session ? session.user : null;
  }

  function isTokenExpired(token) {
    if (typeof token !== 'string') {
      return true;
    }
    const parts = token.split('.');
    if (parts.length !== 3) {
      return true;
    }
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const payload = JSON.parse(global.atob(padded));
      if (typeof payload.exp !== 'number') {
        return false;
      }
      return Date.now() >= payload.exp * 1000;
    } catch (_) {
      return true;
    }
  }

  function isAuthenticated() {
    const session = getSession();
    if (!session) {
      return false;
    }
    if (isTokenExpired(session.token)) {
      clearSession();
      return false;
    }
    return true;
  }

  function redirectToLogin(reason) {
    const base = resolvePagePath(PAGES.LOGIN);
    const target = reason ? `${base}?reason=${encodeURIComponent(reason)}` : base;
    global.location.replace(target);
  }

  function requireAuth() {
    if (!isAuthenticated()) {
      redirectToLogin('expired');
      return false;
    }
    return true;
  }

  function logout() {
    clearSession();
    redirectToLogin('logout');
  }

  async function pageExists(relativePath) {
    if (global.location.protocol === 'file:') {
      return false;
    }
    try {
      const res = await fetch(relativePath, { method: 'HEAD', cache: 'no-store' });
      return res.ok;
    } catch (_) {
      return false;
    }
  }

  function renderSessionView(container, headerEl, footerEl, session, noticeMessage) {
    if (!container) {
      return;
    }

    if (headerEl) {
      const h1 = headerEl.querySelector('h1');
      const p = headerEl.querySelector('p');
      if (h1) h1.textContent = 'You are signed in';
      if (p) p.textContent = 'Your authenticated session is active and stored securely.';
    }

    if (footerEl) {
      footerEl.classList.add('hidden');
    }

    container.textContent = '';

    const card = document.createElement('div');
    card.className = 'session-card';

    if (noticeMessage) {
      const noticeSlot = document.createElement('div');
      showAlert(noticeSlot, noticeMessage, 'success');
      card.appendChild(noticeSlot);
    }

    const profile = document.createElement('div');
    profile.className = 'session-profile';

    const avatar = document.createElement('div');
    avatar.className = 'session-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = getInitials(session.user.name);

    const details = document.createElement('div');
    details.className = 'session-details';

    const nameEl = document.createElement('h2');
    nameEl.textContent = session.user.name || 'User';

    const emailEl = document.createElement('p');
    emailEl.textContent = session.user.email;

    details.appendChild(nameEl);
    details.appendChild(emailEl);
    profile.appendChild(avatar);
    profile.appendChild(details);
    card.appendChild(profile);

    const meta = document.createElement('dl');
    meta.className = 'session-meta';

    const items = [
      { label: 'Session Status', value: 'Active (JWT verified)' },
      { label: 'Member Since', value: formatDate(session.user.createdAt) },
    ];

    items.forEach((item) => {
      const box = document.createElement('div');
      box.className = 'session-meta-item';
      const dt = document.createElement('dt');
      dt.textContent = item.label;
      const dd = document.createElement('dd');
      dd.textContent = item.value;
      box.appendChild(dt);
      box.appendChild(dd);
      meta.appendChild(box);
    });
    card.appendChild(meta);

    const nextNotice = document.createElement('div');
    showAlert(
      nextNotice,
      'Dashboard, Transactions, Budgets, and Reports pages are coming in the next frontend steps. You will be redirected automatically once the dashboard page is added.',
      'info'
    );
    card.appendChild(nextNotice);

    const logoutBtn = document.createElement('button');
    logoutBtn.type = 'button';
    logoutBtn.className = 'btn btn-secondary btn-full';
    logoutBtn.textContent = 'Log out';
    logoutBtn.addEventListener('click', logout);
    card.appendChild(logoutBtn);

    container.appendChild(card);
  }

  async function navigateAfterAuth(options) {
    const opts = options || {};
    const dashboardPath = resolvePagePath(PAGES.DASHBOARD);
    const exists = await pageExists(dashboardPath);

    if (exists) {
      global.location.replace(dashboardPath);
      return;
    }

    const session = getSession();
    if (session && opts.viewContainer) {
      renderSessionView(
        opts.viewContainer,
        opts.headerEl,
        opts.footerEl,
        session,
        opts.noticeMessage
      );
    }
  }

  function setupPasswordToggles() {
    document.querySelectorAll('.password-toggle').forEach((btn) => {
      const targetId = btn.getAttribute('data-target');
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) {
        return;
      }

      btn.innerHTML = EYE_OPEN_ICON;

      btn.addEventListener('click', () => {
        const isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';
        btn.innerHTML = isHidden ? EYE_CLOSED_ICON : EYE_OPEN_ICON;
        btn.setAttribute(
          'aria-label',
          isHidden ? 'Hide password' : 'Show password'
        );
        btn.setAttribute('aria-pressed', isHidden ? 'true' : 'false');
      });
    });
  }

  function initLoginPage() {
    const form = document.getElementById('loginForm');
    if (!form) {
      return;
    }

    const alertSlot = document.getElementById('authAlert');
    const authBody = document.getElementById('authBody');
    const authHeader = document.getElementById('authHeader');
    const authFooter = document.getElementById('authFooter');
    const submitBtn = document.getElementById('loginSubmitBtn');

    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const rememberInput = document.getElementById('rememberMe');
    const emailError = document.getElementById('emailError');
    const passwordError = document.getElementById('passwordError');

    if (isAuthenticated()) {
      navigateAfterAuth({
        viewContainer: authBody,
        headerEl: authHeader,
        footerEl: authFooter,
      });
      return;
    }

    const reason = getQueryParam('reason');
    if (reason === 'expired') {
      showAlert(alertSlot, 'Your session has expired. Please sign in again.', 'warning');
    } else if (reason === 'logout') {
      showAlert(alertSlot, 'You have been signed out successfully.', 'info');
    } else if (reason === 'registered') {
      showAlert(alertSlot, 'Account created. Please sign in to continue.', 'success');
    }

    emailInput.addEventListener('input', () => setFieldError(emailInput, emailError, ''));
    passwordInput.addEventListener('input', () => setFieldError(passwordInput, passwordError, ''));

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearAlert(alertSlot);
      clearFormErrors(form);

      const email = emailInput.value.trim();
      const password = passwordInput.value;
      let hasError = false;

      if (!email) {
        setFieldError(emailInput, emailError, 'Email is required.');
        hasError = true;
      } else if (!isValidEmail(email)) {
        setFieldError(emailInput, emailError, 'Please enter a valid email address.');
        hasError = true;
      }

      if (!password) {
        setFieldError(passwordInput, passwordError, 'Password is required.');
        hasError = true;
      }

      if (hasError) {
        return;
      }

      setButtonLoading(submitBtn, true, 'Signing in...');

      try {
        const data = await global.AppApi.post(
          ENDPOINTS.LOGIN,
          { email, password },
          { auth: false, skipAuthRedirect: true }
        );

        saveSession(data, Boolean(rememberInput && rememberInput.checked));

        await navigateAfterAuth({
          viewContainer: authBody,
          headerEl: authHeader,
          footerEl: authFooter,
          noticeMessage: data.message || 'Login successful.',
        });
      } catch (error) {
        showAlert(
          alertSlot,
          error.message || 'Unable to sign in. Please try again.',
          'error'
        );
      } finally {
        setButtonLoading(submitBtn, false);
      }
    });
  }

  function initRegisterPage() {
    const form = document.getElementById('registerForm');
    if (!form) {
      return;
    }

    const alertSlot = document.getElementById('authAlert');
    const authBody = document.getElementById('authBody');
    const authHeader = document.getElementById('authHeader');
    const authFooter = document.getElementById('authFooter');
    const submitBtn = document.getElementById('registerSubmitBtn');

    const nameInput = document.getElementById('name');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const confirmInput = document.getElementById('confirmPassword');

    const nameError = document.getElementById('nameError');
    const emailError = document.getElementById('emailError');
    const passwordError = document.getElementById('passwordError');
    const confirmError = document.getElementById('confirmPasswordError');

    if (isAuthenticated()) {
      navigateAfterAuth({
        viewContainer: authBody,
        headerEl: authHeader,
        footerEl: authFooter,
      });
      return;
    }

    nameInput.addEventListener('input', () => setFieldError(nameInput, nameError, ''));
    emailInput.addEventListener('input', () => setFieldError(emailInput, emailError, ''));
    passwordInput.addEventListener('input', () => setFieldError(passwordInput, passwordError, ''));
    confirmInput.addEventListener('input', () => setFieldError(confirmInput, confirmError, ''));

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearAlert(alertSlot);
      clearFormErrors(form);

      const name = nameInput.value.trim();
      const email = emailInput.value.trim();
      const password = passwordInput.value;
      const confirmPassword = confirmInput.value;
      let hasError = false;

      if (!name) {
        setFieldError(nameInput, nameError, 'Full name is required.');
        hasError = true;
      } else if (name.length < 2) {
        setFieldError(nameInput, nameError, 'Name must be at least 2 characters long.');
        hasError = true;
      } else if (name.length > 100) {
        setFieldError(nameInput, nameError, 'Name cannot exceed 100 characters.');
        hasError = true;
      }

      if (!email) {
        setFieldError(emailInput, emailError, 'Email is required.');
        hasError = true;
      } else if (!isValidEmail(email)) {
        setFieldError(emailInput, emailError, 'Please enter a valid email address.');
        hasError = true;
      }

      if (!password) {
        setFieldError(passwordInput, passwordError, 'Password is required.');
        hasError = true;
      } else if (password.length < 6) {
        setFieldError(
          passwordInput,
          passwordError,
          'Password must be at least 6 characters long.'
        );
        hasError = true;
      }

      if (!confirmPassword) {
        setFieldError(confirmInput, confirmError, 'Please confirm your password.');
        hasError = true;
      } else if (password !== confirmPassword) {
        setFieldError(confirmInput, confirmError, 'Passwords do not match.');
        hasError = true;
      }

      if (hasError) {
        return;
      }

      setButtonLoading(submitBtn, true, 'Creating account...');

      try {
        const data = await global.AppApi.post(
          ENDPOINTS.REGISTER,
          { name, email, password },
          { auth: false, skipAuthRedirect: true }
        );

        saveSession(data, true);

        await navigateAfterAuth({
          viewContainer: authBody,
          headerEl: authHeader,
          footerEl: authFooter,
          noticeMessage: data.message || 'Account created successfully.',
        });
      } catch (error) {
        showAlert(
          alertSlot,
          error.message || 'Unable to create account. Please try again.',
          'error'
        );
      } finally {
        setButtonLoading(submitBtn, false);
      }
    });
  }

  async function initEntryPage() {
    const entryContainer = document.getElementById('entryContainer');
    if (!entryContainer) {
      return;
    }

    if (isAuthenticated()) {
      const dashboardPath = resolvePagePath(PAGES.DASHBOARD);
      const exists = await pageExists(dashboardPath);
      if (exists) {
        global.location.replace(dashboardPath);
        return;
      }
      global.location.replace(resolvePagePath(PAGES.LOGIN));
      return;
    }

    global.location.replace(resolvePagePath(PAGES.LOGIN));
  }

  function bootstrap() {
    setupPasswordToggles();

    const pageType = document.body ? document.body.dataset.page : '';
    if (pageType === 'login') {
      initLoginPage();
    } else if (pageType === 'register') {
      initRegisterPage();
    } else if (pageType === 'entry') {
      initEntryPage();
    }
  }

  global.AppAuth = Object.freeze({
    saveSession,
    getSession,
    getToken,
    getCurrentUser,
    isTokenExpired,
    isAuthenticated,
    clearSession,
    redirectToLogin,
    requireAuth,
    logout,
    resolvePagePath,
    navigateAfterAuth,
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);
