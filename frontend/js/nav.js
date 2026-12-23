/* Smart Expense Tracker — Reusable Sidebar & Topbar Navigation */
(function (global) {
  'use strict';

  const { getInitials } = global.AppUtils;

  const NAV_ITEMS = Object.freeze([
    {
      id: 'dashboard',
      label: 'Dashboard',
      href: './dashboard.html',
      icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
    },
    {
      id: 'transactions',
      label: 'Transactions',
      href: './transactions.html',
      icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    },
    {
      id: 'budgets',
      label: 'Budgets',
      href: './budgets.html',
      icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12"/><path d="M6 8h12"/><path d="m6 13 8.5 8"/><path d="M6 13h3"/><path d="M9 13c6.667 0 6.667-10 0-10"/></svg>',
    },
    {
      id: 'reports',
      label: 'Reports',
      href: './reports.html',
      icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
    },
  ]);

  const LOGO_ICON =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>';
  const LOGOUT_ICON =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>';
  const MENU_ICON =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>';
  const CLOSE_ICON =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

  function buildSidebar(sidebarEl, overlayEl, activePage, user) {
    if (!sidebarEl) {
      return;
    }

    sidebarEl.className = 'sidebar';
    sidebarEl.setAttribute('aria-label', 'Primary navigation');
    sidebarEl.textContent = '';

    const top = document.createElement('div');
    top.className = 'sidebar-top';

    const brandRow = document.createElement('div');
    brandRow.className = 'sidebar-brand';

    const brandLink = document.createElement('a');
    brandLink.className = 'sidebar-brand-link';
    brandLink.href = './dashboard.html';

    const logo = document.createElement('span');
    logo.className = 'sidebar-logo';
    logo.innerHTML = LOGO_ICON;

    const brandName = document.createElement('span');
    brandName.className = 'sidebar-brand-name';
    brandName.textContent = global.AppConfig.APP_NAME;

    brandLink.appendChild(logo);
    brandLink.appendChild(brandName);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sidebar-close';
    closeBtn.setAttribute('aria-label', 'Close navigation menu');
    closeBtn.innerHTML = CLOSE_ICON;

    brandRow.appendChild(brandLink);
    brandRow.appendChild(closeBtn);
    top.appendChild(brandRow);

    const nav = document.createElement('nav');
    nav.className = 'sidebar-nav';
    nav.setAttribute('aria-label', 'Workspace pages');

    NAV_ITEMS.forEach((item) => {
      const link = document.createElement('a');
      const isActive = item.id === activePage;
      link.href = item.href;
      link.className = isActive ? 'sidebar-link is-active' : 'sidebar-link';
      if (isActive) {
        link.setAttribute('aria-current', 'page');
      }

      const iconWrap = document.createElement('span');
      iconWrap.innerHTML = item.icon;

      const label = document.createElement('span');
      label.textContent = item.label;

      link.appendChild(iconWrap);
      link.appendChild(label);
      nav.appendChild(link);
    });

    top.appendChild(nav);
    sidebarEl.appendChild(top);

    const footer = document.createElement('div');
    footer.className = 'sidebar-footer';

    if (user) {
      const userRow = document.createElement('div');
      userRow.className = 'sidebar-user';

      const avatar = document.createElement('div');
      avatar.className = 'sidebar-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = getInitials(user.name);

      const meta = document.createElement('div');
      meta.className = 'sidebar-user-meta';

      const nameEl = document.createElement('p');
      nameEl.className = 'sidebar-user-name';
      nameEl.textContent = user.name || 'User';

      const emailEl = document.createElement('p');
      emailEl.className = 'sidebar-user-email';
      emailEl.textContent = user.email || '';

      meta.appendChild(nameEl);
      meta.appendChild(emailEl);
      userRow.appendChild(avatar);
      userRow.appendChild(meta);
      footer.appendChild(userRow);
    }

    const logoutBtn = document.createElement('button');
    logoutBtn.type = 'button';
    logoutBtn.className = 'sidebar-logout';
    logoutBtn.innerHTML = LOGOUT_ICON;
    const logoutLabel = document.createElement('span');
    logoutLabel.textContent = 'Log out';
    logoutBtn.appendChild(logoutLabel);
    logoutBtn.addEventListener('click', () => {
      global.AppAuth.logout();
    });
    footer.appendChild(logoutBtn);
    sidebarEl.appendChild(footer);

    const closeDrawer = () => {
      sidebarEl.classList.remove('is-open');
      if (overlayEl) {
        overlayEl.classList.remove('is-open');
      }
      const toggleBtn = document.getElementById('mobileMenuBtn');
      if (toggleBtn) {
        toggleBtn.setAttribute('aria-expanded', 'false');
      }
    };

    closeBtn.addEventListener('click', closeDrawer);
    if (overlayEl) {
      overlayEl.addEventListener('click', closeDrawer);
    }

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && sidebarEl.classList.contains('is-open')) {
        closeDrawer();
      }
    });
  }

  function buildTopbar(topbarEl, sidebarEl, overlayEl, options) {
    if (!topbarEl) {
      return;
    }

    // Preserve any page-specific actions element already declared in HTML
    const existingActions = topbarEl.querySelector('#topbarActions');
    topbarEl.className = 'topbar';
    topbarEl.textContent = '';

    const left = document.createElement('div');
    left.className = 'topbar-left';

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.id = 'mobileMenuBtn';
    menuBtn.className = 'topbar-menu-btn';
    menuBtn.setAttribute('aria-label', 'Open navigation menu');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-controls', sidebarEl ? sidebarEl.id : '');
    menuBtn.innerHTML = MENU_ICON;

    menuBtn.addEventListener('click', () => {
      if (!sidebarEl) return;
      const willOpen = !sidebarEl.classList.contains('is-open');
      sidebarEl.classList.toggle('is-open', willOpen);
      if (overlayEl) {
        overlayEl.classList.toggle('is-open', willOpen);
      }
      menuBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    const heading = document.createElement('div');
    heading.className = 'topbar-heading';

    const titleEl = document.createElement('h1');
    titleEl.className = 'topbar-title';
    titleEl.textContent = options.title || global.AppConfig.APP_NAME;

    heading.appendChild(titleEl);

    if (options.subtitle) {
      const subEl = document.createElement('p');
      subEl.className = 'topbar-subtitle';
      subEl.id = 'topbarSubtitle';
      subEl.textContent = options.subtitle;
      heading.appendChild(subEl);
    }

    left.appendChild(menuBtn);
    left.appendChild(heading);
    topbarEl.appendChild(left);

    if (existingActions) {
      existingActions.classList.add('topbar-right');
      topbarEl.appendChild(existingActions);
    }
  }

  function setSubtitle(text) {
    const subEl = document.getElementById('topbarSubtitle');
    if (subEl) {
      subEl.textContent = text || '';
    }
  }

  function init(options) {
    const opts = options || {};
    const sidebarEl = document.getElementById('appSidebar');
    const overlayEl = document.getElementById('sidebarOverlay');
    const topbarEl = document.getElementById('appTopbar');
    const user =
      global.AppAuth && typeof global.AppAuth.getCurrentUser === 'function'
        ? global.AppAuth.getCurrentUser()
        : null;

    buildSidebar(sidebarEl, overlayEl, opts.activePage || '', user);
    buildTopbar(topbarEl, sidebarEl, overlayEl, opts);
  }

  global.AppNav = Object.freeze({
    init,
    setSubtitle,
  });
})(window);
