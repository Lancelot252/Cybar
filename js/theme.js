(function () {
    const STORAGE_KEY = 'cybar_theme_252';
    const desktop = matchMedia('(min-width: 1024px) and (min-height: 560px)');
    const root = document.documentElement;
    let allowed = false;
    let preference = 'neon';
    let accessRequest = 0;

    function render(detail = {}) {
        root.dataset.theme = allowed && desktop.matches && preference === 'reflux' ? 'reflux' : 'neon';
        document.querySelectorAll('[data-fan-theme-only]').forEach(element => {
            const visible = allowed && desktop.matches;
            element.hidden = !visible;
            if (visible) element.style.removeProperty('display');
            else element.style.setProperty('display', 'none');
        });
        document.dispatchEvent(new CustomEvent('cybarThemeChanged', {
            detail: { ...detail, theme: root.dataset.theme }
        }));
        return root.dataset.theme;
    }

    function setTheme(theme) {
        if (theme === 'reflux' && (!allowed || !desktop.matches)) {
            return { theme: root.dataset.theme, persisted: false };
        }
        preference = theme === 'reflux' ? 'reflux' : 'neon';
        let persisted = false;
        if (allowed) {
            try {
                localStorage.setItem(STORAGE_KEY, preference);
                persisted = true;
            } catch (_) {}
        }
        return { theme: render({ persisted }), persisted };
    }

    async function refreshAccess() {
        const request = ++accessRequest;
        let authorized = false;
        try {
            const response = await fetch('/api/site/theme-access', { credentials: 'same-origin', cache: 'no-store' });
            authorized = response.ok && (await response.json()).fanTheme === true;
        } catch (_) {}
        if (request !== accessRequest || authorized === allowed) return;
        allowed = authorized;
        preference = 'neon';
        if (allowed) {
            try {
                if (localStorage.getItem(STORAGE_KEY) === 'reflux') preference = 'reflux';
            } catch (_) {}
        }
        render({ accessChanged: true });
    }

    root.dataset.theme = 'neon';
    window.CybarTheme = {
        getTheme: () => root.dataset.theme,
        setTheme,
        listThemes: () => allowed && desktop.matches ? ['neon', 'reflux'] : ['neon']
    };
    desktop.addEventListener('change', () => render({ viewport: true }));
    document.addEventListener('DOMContentLoaded', refreshAccess, { once: true });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) refreshAccess();
    });
    window.addEventListener('pagehide', () => {
        ++accessRequest;
        if (allowed) {
            allowed = false;
            preference = 'neon';
            render({ accessChanged: true });
        }
    });
    window.addEventListener('pageshow', event => {
        if (event.persisted) refreshAccess();
    });
})();
