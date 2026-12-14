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

    setElementVisible(loginPrompt, false);
    setElementVisible(customLink, false);
    setElementVisible(adminLink, false);

    fetch('/api/auth/status')
        .then(response => response.json())
        .then(async (data) => {
            if (data.loggedIn) {
                document.body.classList.add('logged-in');
                document.body.classList.remove('logged-out');

                setElementVisible(customLink, true);
                setElementVisible(links.profile, true);
                setElementVisible(loginPrompt, false);

                const userRole = data.role;
                if (userRole === 'admin') {
                    document.body.classList.add('is-admin');
                    setElementVisible(adminLink, true);
                } else {
                    document.body.classList.remove('is-admin');
                    setElementVisible(adminLink, false);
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

                setElementVisible(customLink, false);
                setElementVisible(adminLink, false);
                setElementVisible(loginPrompt, true);

                renderGuestStatus();
            }

            document.dispatchEvent(new CustomEvent('authStatusKnown', { detail: data }));
        })
        .catch(error => {
            console.error('Error fetching auth status:', error);

            document.body.classList.add('logged-out');
            document.body.classList.remove('logged-in', 'is-admin', 'is-god');

            setElementVisible(customLink, false);
            setElementVisible(adminLink, false);
            setElementVisible(loginPrompt, true);

            renderGuestStatus();

            document.dispatchEvent(new CustomEvent('authStatusKnown', { detail: { loggedIn: false } }));
        });
});
