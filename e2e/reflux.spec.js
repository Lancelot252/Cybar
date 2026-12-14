const { test, expect } = require('@playwright/test');

test.use({ baseURL: 'http://localhost:3000', viewport: { width: 1366, height: 768 } });

test('酒诡吧台刷新、配方跳转和桌面主题偏好', async ({ page }) => {
    let round = 0;
    await page.route('**/api/recommendations?*', route => {
        round++;
        const limit = Number(new URL(route.request().url()).searchParams.get('limit'));
        return route.fulfill({ json: {
            recommendations: Array.from({ length: limit }, (_, i) => ({
                id: i, name: `第${round}轮 · 配方${i}`, estimatedAbv: 10
            }))
        } });
    });
    await page.goto('/');
    const drinks = page.locator('.drink');
    await expect(drinks).toHaveCount(3);
    await page.locator('#bar-refresh').click();
    await expect(drinks.first()).toContainText('第2轮');
    await expect(drinks.first()).toHaveAttribute('href', '/recipes/detail.html?id=0');
    await page.locator('.skin-toggle').click();
    await page.reload();
    await expect(page.locator('.home-recommendation-card')).toHaveCount(8);
    await page.locator('.skin-toggle').click();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.bar-board')).toBeHidden();
    await expect(page.locator('.skin-toggle')).toBeHidden();
    await expect(page.locator('.home-recommendation-card')).toHaveCount(8);
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(drinks).toHaveCount(3);
    await expect(page.locator('.bar-board')).toBeVisible();
});

test('首页无下拉菜单，登录管理员可直接进入管理和创作', async ({ page }) => {
    await page.route('**/api/auth/status', route => route.fulfill({
        json: { loggedIn: true, username: '调酒师', role: 'admin' }
    }));
    await page.route('**/api/user/current', route => route.fulfill({ json: {} }));
    await page.goto('/');
    await expect(page.locator('.global-menu-shell, .user-dropdown')).toHaveCount(0);
    await expect(page.locator('a[href="/admin/"]')).toBeVisible();
    await expect(page.locator('a[href="/custom/"]')).toBeVisible();
    await expect(page.locator('.user-chip')).toBeVisible();
    await expect(page.locator('.logout-link')).toBeVisible();
});

test('配方选牌、键盘预览、翻页和空搜索', async ({ page }) => {
    await page.route('**/api/recipes?*', route => {
        const params = new URL(route.request().url()).searchParams;
        const currentPage = Number(params.get('page'));
        const recipes = Array.from({ length: 7 }, (_, id) => ({ id, name: '酒杯' + id }));
        return route.fulfill({ json: {
            recipes: params.get('search') ? [] : recipes.slice((currentPage - 1) * 5, currentPage * 5),
            currentPage, totalPages: 2
        } });
    });
    await page.goto('/recipes/');
    const cards = page.locator('.recipe-playing-card');
    await expect(cards).toHaveCount(5);
    await cards.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#hand-preview strong')).toHaveText('酒杯1');
    await page.locator('#next-hand').click();
    await expect(cards).toHaveCount(2);
    await expect(page.locator('#next-hand')).toBeDisabled();
    await page.locator('#previous-hand').click();
    await expect(cards).toHaveCount(5);
    await page.locator('#search-input').fill('无结果');
    await page.locator('#search-input').press('Enter');
    await expect(page.locator('#hand-controls')).toBeHidden();
    await expect(page.locator('.feed-status-empty')).toBeVisible();
});

test('调酒计分板按体积加权并在修改后清除旧结果', async ({ page }) => {
    await page.goto('/calculator/');
    await page.locator('#add-ingredient-btn').click();
    const volumes = page.locator('.ingredient-volume');
    await volumes.first().fill('50');
    await volumes.last().fill('150');
    await page.locator('.ingredient-abv').first().fill('40');
    await page.locator('#calculate-btn').click();
    await expect(page.locator('#final-abv')).toHaveText('10.00');
    await expect(page.locator('#total-volume')).toHaveText('200');
    await volumes.first().fill('10');
    await expect(page.locator('#final-abv')).toHaveText('—');
});

test('洗杯时禁止重复触发，切换主题可中断，减少动态效果时直接更新', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    let round = 0;
    await page.route('**/api/recommendations?*', route => {
        round++;
        return route.fulfill({ json: { recommendations: [1, 2, 3].map(id => ({
            id, name: `推荐${round}-${id}`
        })) } });
    });
    await page.goto('/');
    const refresh = page.locator('#bar-refresh');
    const list = page.locator('#home-recommendations-list');
    await refresh.click();
    await expect(list).toHaveClass(/shuffling/);
    await expect(refresh).toBeDisabled();
    await page.locator('.skin-toggle').click();
    await expect(page.locator('.home-recommendation-card')).toHaveCount(3);
    await expect(list).not.toHaveAttribute('inert', '');
    await page.locator('.skin-toggle').click();
    await expect(page.locator('.drink')).toHaveCount(3);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await refresh.click();
    await expect(list).toContainText('推荐5-1');
    await expect(list).not.toHaveClass(/shuffling/);
    await expect(refresh).toBeEnabled();
});

test('本地影片不可用时保留静态吧台和换杯功能', async ({ page }) => {
    await page.route('**/local-bar/*', route => route.fulfill({ status: 404 }));
    await page.route('**/api/recommendations?*', route => route.fulfill({
        json: { recommendations: [{ id: 1, name: '测试配方' }] }
    }));
    await page.goto('/');
    await expect(page.locator('.drink')).toBeVisible();
    await page.locator('#bar-refresh').click();
    await expect(page.locator('#bar-refresh')).toBeEnabled();
    await expect(page.locator('#bar-stage')).toBeHidden();
    await expect(page.locator('.drink')).toContainText('测试配方');
});

test('酒诡音效有实际输出，静音跨页保留，内页显示小梵', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
        window.AudioContext = class extends AudioContext {
            createGain() {
                const gain = super.createGain();
                if (!window.meter) {
                    window.meter = this.createAnalyser();
                    gain.connect(window.meter);
                }
                return gain;
            }
        };
        window.peak = () => {
            const samples = new Float32Array(window.meter.fftSize);
            window.meter.getFloatTimeDomainData(samples);
            return Math.max(...samples);
        };
    });
    await page.goto('/calculator/');
    await expect(page.locator('.bar-portrait')).toBeVisible();
    await page.locator('.ingredient-volume').fill('50');
    await page.locator('#calculate-btn').click();
    await expect.poll(() => page.evaluate(() => window.peak()), { intervals: [10, 20, 30] }).toBeGreaterThan(.001);
    await page.locator('.sound-toggle').click();
    await page.locator('#calculate-btn').click();
    await expect.poll(() => page.evaluate(() => window.peak())).toBeLessThan(.0001);
    await page.goto('/recipes/');
    await expect(page.locator('.sound-toggle')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.bar-portrait')).toBeVisible();
    await page.locator('.sound-toggle').click();
    await expect(page.locator('.sound-toggle')).toHaveAttribute('aria-pressed', 'true');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.sound-toggle')).toBeHidden();
    await expect(page.locator('.bar-portrait')).toBeHidden();
    expect(errors).toEqual([]);
});

test('计算器常驻探头，连续计算触发不同回应', async ({ page, request }) => {
    const probe = await request.head('/local-bar/peek');
    test.skip(probe.status() === 404, '未配置本机角色影片');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/calculator/');
    const stage = page.locator('#bar-stage');
    await expect(stage).toHaveAttribute('data-clip', 'peek');

    await page.locator('.ingredient-volume').fill('50');
    await page.locator('#calculate-btn').click();
    await expect(stage).toHaveAttribute('data-clip', /^(toast|cheers|grin)$/);
    const first = await stage.getAttribute('data-clip');
    await page.locator('#calculate-btn').click();
    await expect(stage).not.toHaveAttribute('data-clip', first);
    await expect(stage).toHaveAttribute('data-clip', /^(toast|cheers|grin)$/);
    await expect(stage).toHaveAttribute('data-clip', 'peek', { timeout: 8000 });
});

test('设置页切换主题后恢复歪头姿势', async ({ page, request }) => {
    test.skip((await request.head('/local-bar/sway')).status() === 404, '未配置本机角色影片');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/profile/settings.html');
    const stage = page.locator('#bar-stage');
    await expect(stage).toHaveAttribute('data-clip', 'sway');
    await page.locator('[data-theme-option="neon"]').click();
    await expect(stage).toBeHidden();
    await page.locator('[data-theme-option="reflux"]').click();
    await expect(stage).toBeVisible();
    await expect(stage).toHaveAttribute('data-clip', 'sway');
});

test('首页静置只呼吸和眨眼，悬停举杯后回到自然待机', async ({ page, request }) => {
    const probe = await request.head('/local-bar/idleMABATAKI');
    test.skip(probe.status() === 404, '未配置本机角色影片');
    test.setTimeout(30000);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.route('**/api/recommendations?*', route => route.fulfill({
        json: { recommendations: [{ id: 1, name: '测试配方' }] }
    }));
    await page.goto('/');
    const stage = page.locator('#bar-stage');
    await expect(stage).toHaveAttribute('data-clip', 'idle');
    await page.evaluate(() => {
        const player = document.querySelector('#bar-stage');
        window.historyOfPoses = [];
        new MutationObserver(() => {
            const pose = player.dataset.clip;
            if (window.historyOfPoses.at(-1) !== pose) window.historyOfPoses.push(pose);
        }).observe(player, { attributes: true, attributeFilter: ['data-clip'] });
    });
    await expect(stage).toHaveAttribute('data-clip', 'idleMABATAKI', { timeout: 12000 });
    await expect(stage).toHaveAttribute('data-clip', 'idle');
    expect(await page.evaluate(() => window.historyOfPoses)).toEqual(['idle', 'idleMABATAKI', 'idle']);
    await page.locator('.drink').hover();
    await expect(stage).toHaveAttribute('data-clip', 'cheers');
    await expect(stage).toHaveAttribute('data-clip', 'sip');
    await expect(stage).toHaveAttribute('data-clip', 'idle');
    await page.locator('#bar-refresh').click();
    await expect(stage).toHaveAttribute('data-clip', 'shuffle');
    await expect(stage).toHaveAttribute('data-clip', 'idle');
});

test('配方牌根据酒精度回应，快速移动只选最后一张', async ({ page, request }) => {
    const probe = await request.head('/local-bar/agree');
    test.skip(probe.status() === 404, '未配置本机角色影片');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.route('**/api/recipes?*', route => route.fulfill({
        json: { recipes: [0, '10', 15, 30, null].map((estimatedAbv, id) => ({
            id, name: '测试' + id, estimatedAbv
        })), currentPage: 1, totalPages: 1 }
    }));
    await page.goto('/recipes/');
    const stage = page.locator('#bar-stage');
    const cards = page.locator('.recipe-playing-card');
    await expect(stage).toHaveAttribute('data-clip', 'hold');
    await page.evaluate(() => {
        window.selections = [];
        document.addEventListener('barSelection', event => window.selections.push(event.detail.abv));
    });
    await cards.nth(3).focus();
    await cards.nth(1).focus();
    await cards.first().focus();
    await expect(stage).toHaveAttribute('data-clip', 'agree');
    await cards.nth(1).hover();
    await expect(stage).toHaveAttribute('data-clip', 'cheers');
    await cards.nth(2).hover();
    await expect(stage).toHaveAttribute('data-clip', 'toast');
    await expect(stage).toHaveAttribute('data-clip', 'gulp');
    await expect(stage).toHaveAttribute('data-clip', 'hold');
    await cards.nth(3).hover();
    await expect(stage).toHaveAttribute('data-clip', 'surprise');
    await cards.last().focus();
    await expect(stage).toHaveAttribute('data-clip', 'hold');
    expect(await page.evaluate(() => window.selections)).toEqual([0, 10, 15, 30]);
});
