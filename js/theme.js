(function () {
    const STORAGE_KEY = 'cybar_theme';
    const THEMES = ['neon', 'reflux'];
    const DEFAULT_THEME = 'reflux';
    const desktop = matchMedia('(min-width: 1024px) and (min-height: 560px)');
    const root = document.documentElement;

    function normalizeTheme(theme) {
        return THEMES.includes(theme) ? theme : DEFAULT_THEME;
    }

    function safeReadThemeRaw() {
        try {
            return localStorage.getItem(STORAGE_KEY);
        } catch (error) {
            return null;
        }
    }

    function safeWriteTheme(theme) {
        try {
            localStorage.setItem(STORAGE_KEY, theme);
            return true;
        } catch (error) {
            return false;
        }
    }

    function applyTheme(theme) {
        const normalized = normalizeTheme(theme);
        root.dataset.theme = desktop.matches ? normalized : 'neon';
        return root.dataset.theme;
    }

    function setTheme(theme) {
        preference = normalizeTheme(theme);
        const normalized = applyTheme(preference);
        const persisted = safeWriteTheme(preference);

        document.dispatchEvent(new CustomEvent('cybarThemeChanged', {
            detail: {
                theme: normalized,
                persisted
            }
        }));

        return {
            theme: normalized,
            persisted
        };
    }

    function getTheme() {
        return root.dataset.theme;
    }

    let preference = normalizeTheme(safeReadThemeRaw());
    applyTheme(preference);
    desktop.addEventListener('change', () => {
        const theme = applyTheme(preference);
        document.dispatchEvent(new CustomEvent('cybarThemeChanged', {
            detail: { theme, viewport: true }
        }));
    });

    window.CybarTheme = {
        getTheme,
        setTheme,
        listThemes: function listThemes() {
            return THEMES.slice();
        }
    };
})();
