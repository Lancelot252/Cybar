document.addEventListener('DOMContentLoaded', () => {
    const userStatusDiv = document.getElementById('user-status');
    const loginPrompt = document.getElementById('login-prompt');
    const DEFAULT_AVATAR = '/uploads/avatars/test.jpg';
    function setElementVisible(element, visible) {
        if (!element) return;
        element.hidden = !visible;
        element.classList.toggle('hidden', !visible);
    }

    function createMenuIcon(name) {
        const icons = {
            menu: '<path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
            profile: '<circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 0 1 16 0Z"/>',
            home: '<path d="M2 4h20L12 15ZM12 15v6m-5 0h10M6 8h12"/>',
            recipes: '<path d="M6 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 9h8M8 13h8M8 17h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
            calculator: '<path d="M7 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 8.5h7M9 12h2M13 12h2M9 15.5h2M13 15.5h2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
            custom: '<path d="M6 19 18 7M15 7h3v3M9 19H6v-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
            admin: '<path d="M12 4 5 7v5c0 4.2 2.4 6.9 7 8 4.6-1.1 7-3.8 7-8V7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.5 12.5 11 14l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
        };

        return `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || ''}</svg>`;
    }

    function renderGuestStatus() {
        if (!userStatusDiv) return;
        userStatusDiv.classList.remove('user-status-authenticated');
        userStatusDiv.innerHTML = '<a href="/auth/login/">登录</a> | <a href="/auth/register/">注册</a>';
    }

    async function fetchCurrentUserProfile() {
        try {
            const response = await fetch('/api/user/current');
            if (!response.ok) {
                throw new Error(`User profile request failed: ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.warn('Failed to fetch current user profile for header menu:', error);
            return null;
        }
    }

    async function logoutAndRedirect() {
        try {
            const response = await fetch('/api/logout', { method: 'POST' });
            if (response.ok) {
                window.location.href = '/auth/login/';
                return;
            }
            alert('注销失败，请稍后重试。');
        } catch (error) {
            console.error('Error during logout:', error);
            alert('注销时发生错误。');
        }
    }

    function renderUserStatus({ username, role, avatar }) {
        if (!userStatusDiv) return;

        userStatusDiv.classList.add('user-status-authenticated');
        userStatusDiv.innerHTML = '';

        const displayName = username || '未知用户';
        const roleSuffix = role === 'admin' ? ' (管理员)' : '';
        const userChip = document.createElement('a');
        userChip.className = 'user-chip';
        userChip.href = '/profile/';
        userChip.title = '个人中心';

        const userAvatar = document.createElement('img');
        userAvatar.className = 'user-avatar';
        userAvatar.src = avatar || DEFAULT_AVATAR;
        userAvatar.alt = `${displayName}的头像`;
        userAvatar.addEventListener('error', () => {
            if (userAvatar.dataset.fallbackApplied === '1') return;
            userAvatar.dataset.fallbackApplied = '1';
            userAvatar.src = DEFAULT_AVATAR;
        });

        const userName = document.createElement('span');
        userName.className = 'user-name';
        userName.textContent = `${displayName}${roleSuffix}`;

        userChip.append(userAvatar, userName);
        const logout = document.createElement('button');
        logout.type = 'button';
        logout.className = 'logout-link';
        logout.textContent = '退出';
        logout.addEventListener('click', logoutAndRedirect);
        userStatusDiv.append(userChip, logout);
    }

    function isAuthPage() {
        return location.pathname.startsWith('/auth/');
    }

    function setupGlobalHoverMenu() {
        if (isAuthPage()) {
            return null;
        }

        const header = document.querySelector('header');
        if (!header) {
            return null;
        }

        const shell = document.createElement('div');
        shell.className = 'global-menu-shell';
        shell.innerHTML = `
            <button id="global-menu-trigger" class="global-menu-trigger" type="button" aria-label="展开导航菜单" aria-controls="global-hover-menu" aria-expanded="false">
                <span class="trigger-icon" aria-hidden="true">${createMenuIcon('menu')}</span>
            </button>
            <nav id="global-hover-menu" class="global-hover-menu" aria-label="全站导航" aria-hidden="true" inert>
                <div class="global-menu-items">
                    <a href="/" class="global-menu-link">${createMenuIcon('home')}<span>推荐首页</span></a>
                    <a href="/recipes/" class="global-menu-link">${createMenuIcon('recipes')}<span>查看配方</span></a>
                    <a href="/calculator/" class="global-menu-link">${createMenuIcon('calculator')}<span>计算酒精度</span></a>
                    <a href="/custom/" class="global-menu-link menu-link-custom" hidden>${createMenuIcon('custom')}<span>新配方</span></a>
                    <a href="/admin/" class="global-menu-link menu-link-admin" hidden>${createMenuIcon('admin')}<span>后台管理</span></a>
                </div>
            </nav>
        `;

        header.insertAdjacentElement('afterend', shell);
        document.body.classList.add('has-global-menu');

        const trigger = shell.querySelector('#global-menu-trigger');
        const panel = shell.querySelector('#global-hover-menu');
        const menuItems = shell.querySelector('.global-menu-items');
        const customLink = shell.querySelector('.menu-link-custom');
        const adminLink = shell.querySelector('.menu-link-admin');
        for (const link of panel.querySelectorAll('a')) {
            const route = link.getAttribute('href');
            if (route === '/' ? location.pathname === '/' : location.pathname.startsWith(route)) {
                link.setAttribute('aria-current', 'page');
            }
        }

        const hoverMedia = window.matchMedia('(hover: hover) and (pointer: fine)');
        let closeTimer = null;

        function syncHeaderHeight() {
            const h = header.getBoundingClientRect().height;
            document.documentElement.style.setProperty('--global-header-height', `${h}px`);
        }

        function syncMenuPanelHeight() {
            if (!menuItems) return;
            const panelHeight = Math.ceil(menuItems.getBoundingClientRect().height);
            shell.style.setProperty('--global-menu-panel-height', `${panelHeight}px`);
        }

        function syncShellMetrics() {
            syncHeaderHeight();
            syncMenuPanelHeight();
        }

        function openMenu() {
            shell.classList.add('is-open');
            trigger.setAttribute('aria-expanded', 'true');
            trigger.setAttribute('aria-label', '收起导航菜单');
            panel.setAttribute('aria-hidden', 'false');
            panel.inert = false;
        }

        function closeMenu() {
            shell.classList.remove('is-open');
            trigger.setAttribute('aria-expanded', 'false');
            trigger.setAttribute('aria-label', '展开导航菜单');
            panel.setAttribute('aria-hidden', 'true');
            panel.inert = true;
        }

        function delayedClose() {
            if (closeTimer) {
                clearTimeout(closeTimer);
            }
            closeTimer = setTimeout(() => {
                closeMenu();
            }, 160);
        }

        function clearDelayedClose() {
            if (!closeTimer) return;
            clearTimeout(closeTimer);
            closeTimer = null;
        }

        trigger.addEventListener('click', (event) => {
            if (hoverMedia.matches && event.detail > 0) {
                clearDelayedClose();
                openMenu();
                return;
            }
            if (shell.classList.contains('is-open')) {
                closeMenu();
            } else {
                openMenu();
            }
        });

        trigger.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                trigger.click();
            }
        });

        shell.addEventListener('pointerenter', () => {
            if (!hoverMedia.matches) return;
            clearDelayedClose();
            openMenu();
        });

        shell.addEventListener('pointerleave', () => {
            if (!hoverMedia.matches) return;
            delayedClose();
        });

        // Header is a "safe hover zone" only after menu is already open.
        // This keeps the dropdown from collapsing when pointer moves onto header,
        // but never opens menu from header hover alone.
        header.addEventListener('pointerenter', () => {
            if (!hoverMedia.matches) return;
            if (!shell.classList.contains('is-open')) return;
            clearDelayedClose();
        });

        header.addEventListener('pointerleave', (event) => {
            if (!hoverMedia.matches) return;
            if (!shell.classList.contains('is-open')) return;
            const nextTarget = event.relatedTarget;
            if (nextTarget && shell.contains(nextTarget)) return;
            delayedClose();
        });

        document.addEventListener('click', (event) => {
            if (!shell.classList.contains('is-open')) return;
            if (shell.contains(event.target)) return;
            closeMenu();
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && shell.classList.contains('is-open')) {
                closeMenu();
                trigger.focus();
            }
        });

        panel.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                closeMenu();
            });
        });

        syncShellMetrics();
        window.addEventListener('resize', syncShellMetrics);
        window.addEventListener('load', syncShellMetrics);

        return { shell, customLink, adminLink, syncShellMetrics, closeMenu };
    }

    const navigation = document.createElement('nav');
    navigation.className = 'site-navigation';
    navigation.setAttribute('aria-label', '全站导航');
    const destinations = [
        ['home', '/', '今日推荐'],
        ['recipes', '/recipes/', '全部配方'],
        ['calculator', '/calculator/', '酒精度'],
        ['custom', '/custom/', '新配方'],
        ['profile', '/profile/', '个人中心'],
        ['admin', '/admin/', '后台管理']
    ];
    const links = {};
    for (const [key, url, title] of destinations) {
        const link = document.createElement('a');
        link.dataset.page = key;
        link.href = url;
        link.innerHTML = createMenuIcon(key) + '<span>' + title + '</span>';
        if (url === '/' ? location.pathname === '/' : location.pathname.startsWith(url)) {
            link.setAttribute('aria-current', 'page');
        }
        link.hidden = ['custom', 'profile', 'admin'].includes(key);
        links[key] = link;
        navigation.append(link);
    }
    document.querySelector('header').after(navigation);
    const { custom: customLink, admin: adminLink } = links;
    const neonMenu = setupGlobalHoverMenu();
    function updateNavigationTheme() {
        const neon = document.documentElement.dataset.theme !== 'reflux';
        navigation.hidden = Boolean(neonMenu && neon);
        if (!neonMenu) return;
        neonMenu.shell.hidden = !neon;
        neonMenu.shell.inert = !neon;
        document.body.classList.toggle('has-global-menu', neon);
        if (neon) neonMenu.syncShellMetrics();
        else neonMenu.closeMenu();
    }
    document.addEventListener('cybarThemeChanged', updateNavigationTheme);
    updateNavigationTheme();
    function updateShortcutVisibility(loggedIn, admin) {
        setElementVisible(customLink, loggedIn);
        setElementVisible(adminLink, admin);
        if (!neonMenu) return;
        setElementVisible(neonMenu.customLink, loggedIn);
        setElementVisible(neonMenu.adminLink, admin);
        if (!neonMenu.shell.hidden) neonMenu.syncShellMetrics();
    }
    const board = document.querySelector('.bar-board');
    const front = document.getElementById('bar-board-front');
    const back = document.getElementById('bar-board-back');
    const flip = document.getElementById('bar-board-flip');
    const shortcuts = back?.querySelector('.bar-board-shortcuts');

    if (board && front && back && flip && shortcuts) {
        function setBoardFace(isBack) {
            board.classList.toggle('is-flipped', isBack);
            flip.setAttribute('aria-pressed', String(isBack));
            flip.querySelector('span').textContent = isBack ? '翻回 · 酒单' : '翻面 · 功能';
            front.inert = isBack;
            back.inert = !isBack;
            front.setAttribute('aria-hidden', String(isBack));
            back.setAttribute('aria-hidden', String(!isBack));
        }

        function placeHomeShortcuts() {
            if (document.documentElement.dataset.theme === 'reflux') {
                shortcuts.append(customLink, adminLink);
                navigation.classList.add('is-in-bar-board');
            } else {
                navigation.insertBefore(customLink, links.profile);
                navigation.append(adminLink);
                navigation.classList.remove('is-in-bar-board');
                setBoardFace(false);
            }
        }

        flip.addEventListener('click', () => setBoardFace(!board.classList.contains('is-flipped')));
        board.addEventListener('keydown', event => {
            if (event.key === 'Escape' && board.classList.contains('is-flipped')) {
                event.preventDefault();
                setBoardFace(false);
                flip.focus();
            }
        });
        document.addEventListener('cybarThemeChanged', placeHomeShortcuts);
        placeHomeShortcuts();
    }

    setElementVisible(loginPrompt, false);
    updateShortcutVisibility(false, false);

    fetch('/api/auth/status')
        .then(response => response.json())
        .then(async (data) => {
            if (data.loggedIn) {
                document.body.classList.add('logged-in');
                document.body.classList.remove('logged-out');

                setElementVisible(links.profile, true);
                setElementVisible(loginPrompt, false);

                const userRole = data.role;
                updateShortcutVisibility(true, userRole === 'admin');
                if (userRole === 'admin') {
                    document.body.classList.add('is-admin');
                } else {
                    document.body.classList.remove('is-admin');
                }
                document.body.classList.remove('is-god');

                const currentUser = await fetchCurrentUserProfile();
                const avatar = currentUser && currentUser.avatar ? currentUser.avatar : DEFAULT_AVATAR;
                renderUserStatus({
                    username: data.username,
                    role: userRole,
                    avatar
                });
            } else {
                document.body.classList.add('logged-out');
                document.body.classList.remove('logged-in', 'is-admin', 'is-god');

                updateShortcutVisibility(false, false);
                setElementVisible(loginPrompt, true);

                renderGuestStatus();
            }

            document.dispatchEvent(new CustomEvent('authStatusKnown', { detail: data }));
        })
        .catch(error => {
            console.error('Error fetching auth status:', error);

            document.body.classList.add('logged-out');
            document.body.classList.remove('logged-in', 'is-admin', 'is-god');

            updateShortcutVisibility(false, false);
            setElementVisible(loginPrompt, true);

            renderGuestStatus();

            document.dispatchEvent(new CustomEvent('authStatusKnown', { detail: { loggedIn: false } }));
        });
});
