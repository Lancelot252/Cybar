document.addEventListener('DOMContentLoaded', () => {
    const section = document.getElementById('home-recommendations-section');
    const list = document.getElementById('home-recommendations-list');
    const status = document.getElementById('home-recommendations-status');
    const refreshButton = document.getElementById('refresh-home-recommendations');
    const barRefresh = document.getElementById('bar-refresh');
    const toggle = document.querySelector('.skin-toggle');
    const inBar = () => window.CybarTheme.getTheme() === 'reflux';
    const DEFAULT_IMAGE = '/styles/cocktail-default.jpg';

    if (!section || !list || !status) {
        return;
    }

    function escapeHtml(value) {
        return String(value || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function metricIcon(type) {
        if (type === 'likes') {
            return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 20H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2h4v10z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 10l2.6-5.1A1.8 1.8 0 0 1 16 6.4V10h2.2a1.8 1.8 0 0 1 1.7 2.3l-1.6 5.5A2.4 2.4 0 0 1 16 19.5H10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
        }

        return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12a2 2 0 0 1 2 2v14l-8-4-8 4V6a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    }

    function renderStatus(text, variant = 'loading') {
        status.hidden = false;
        status.className = `state-${variant}`;
        status.textContent = text;
    }

    function renderDrink(item, index) {
        const link = document.createElement('a');
        link.className = 'drink';
        link.dataset.glass = glassOrder[index];
        link.href = '/recipes/detail.html?id=' + encodeURIComponent(item.id);
        const info = document.createElement('span');
        info.className = 'drink-info';
        info.textContent = [item.name, item.reason, item.createdBy].filter(Boolean).join(' · ');
        const abv = Number(item.estimatedAbv);
        const label = item.estimatedAbv != null && Number.isFinite(abv) ? Number(abv.toFixed(1)) + '%' : '酒精度未知';
        link.innerHTML = `
            <svg viewBox="0 0 120 150" aria-hidden="true">
                <defs>
                    <linearGradient id="rim${index}">
                        <stop stop-color="#fff"/><stop offset=".13" stop-color="#fff" stop-opacity=".14"/>
                        <stop offset=".7" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#fff" stop-opacity=".7"/>
                    </linearGradient>
                    <clipPath id="bowl${index}">
                        <path d="M11 21L25 123Q60 132 95 123L109 21Z"/>
                    </clipPath>
                </defs>
                <path d="M3 14L20 137Q21 147 60 147T100 137L117 14Z" fill="url(#rim${index})" stroke="#190810" stroke-width="4"/>
                <g clip-path="url(#bowl${index})">
                    <g class="pour">
                        <path d="M-10 44H130V150H-10Z" fill="currentColor"/>
                        <ellipse class="liquid" cx="60" cy="44" rx="46" ry="6" fill="currentColor" stroke="#fff9f2" stroke-width="2"/>
                    </g>
                </g>
                <path d="M4 14L21 137Q60 150 99 137L116 14M12 20L26 122Q60 133 94 122L108 20" fill="url(#rim${index})" stroke="#fff9f6" stroke-width="3"/>
                <path d="M17 29L31 112L25 28M104 25L92 112L94 36" fill="#fff" opacity=".88"/>
                <ellipse cx="60" cy="14" rx="56" ry="9" fill="#180813a1" stroke="#fff5ec" stroke-width="3"/>
            </svg>
            <strong>${escapeHtml(item.name)}</strong><em>${label}</em>`;
        link.append(info);
        return link;
    }

    function renderCards(items) {
        list.innerHTML = '';

        const fragment = document.createDocumentFragment();
        items.forEach((item, index) => {
            if (inBar()) {
                fragment.appendChild(renderDrink(item, index));
                return;
            }
            const card = document.createElement('article');
            card.className = 'home-recommendation-card';

            const imageSrc = item.image || DEFAULT_IMAGE;
            const abvValue = Number(item.estimatedAbv);
            const abvText = Number.isFinite(abvValue) ? `${abvValue.toFixed(1)}% ABV` : 'ABV 未知';
            const reasonText = item.reason || '综合推荐';
            const creator = item.createdBy || '未知用户';
            const likeCount = Number(item.likeCount) || 0;
            const favoriteCount = Number(item.favoriteCount) || 0;

            card.innerHTML = `
                <a class="recommendation-cover" href="/recipes/detail.html?id=${encodeURIComponent(item.id)}" aria-label="查看 ${escapeHtml(item.name)} 详情">
                    <img src="${escapeHtml(imageSrc)}" alt="${escapeHtml(item.name)} 封面" loading="lazy">
                </a>
                <div class="recommendation-body">
                    <h3><a href="/recipes/detail.html?id=${encodeURIComponent(item.id)}">${escapeHtml(item.name)}</a></h3>
                    <p class="recommendation-meta">
                        <span>${escapeHtml(abvText)}</span>
                        <span>创作者：${escapeHtml(creator)}</span>
                    </p>
                    <p class="recommendation-reason">${escapeHtml(reasonText)}</p>
                    <div class="recommendation-metrics">
                        <span class="metric-item">${metricIcon('likes')}<strong>${likeCount}</strong></span>
                        <span class="metric-item">${metricIcon('favorites')}<strong>${favoriteCount}</strong></span>
                    </div>
                </div>
            `;

            const image = card.querySelector('img');
            if (image) {
                image.addEventListener('error', () => {
                    if (image.dataset.fallbackApplied === '1') return;
                    image.dataset.fallbackApplied = '1';
                    image.src = DEFAULT_IMAGE;
                });
            }

            fragment.appendChild(card);
        });

        list.appendChild(fragment);
        list.hidden = false;
        status.hidden = true;
    }

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const glassOrder = ['pink', 'blue', 'amber'];

    // Swap neighbouring glasses on opposite arcs. The nearer glass passes in front.
    async function shuffleGlasses(signal) {
        const glasses = Array.from(list.querySelectorAll('.drink'));
        if (!glasses.length || reducedMotion.matches) return;
        const order = glasses.slice();
        const steps = glasses.length === 3 ? [0, 1, 0] : [0, 0, 0];
        if (glasses.length === 3 && glasses[0].dataset.glass === 'amber') steps.splice(0, 3, 1, 0, 1);
        const tracks = glasses.map(() => ({ glass: [], liquid: [] }));
        const duration = 960;
        for (const [beat, left] of steps.entries()) {
            const right = Math.min(left + 1, order.length - 1);
            for (let slot = 0; slot < order.length; slot++) {
                const index = glasses.indexOf(order[slot]);
                const direction = left === right ? 0 : slot === left ? 1 : slot === right ? -1 : 0;
                const lane = direction * (beat === 1 ? -1 : 1);
                for (let frame = 0; frame <= 16; frame++) {
                    const t = frame / 16;
                    const offset = (beat + t) / steps.length;
                    const travel = (1 - Math.cos(Math.PI * t)) / 2;
                    const depth = Math.sin(Math.PI * t) ** 2 * (lane || -0.15);
                    const x = (slot - index + direction * travel) * 100;
                    tracks[index].glass.push({
                        offset, zIndex: 10 + Math.round(depth * 8),
                        transform: `translate(${x}%, ${depth * 3.3}vh) scale(${1 + depth * .09})`
                    });
                    // Liquid trails acceleration and rolls back against the opposite wall.
                    const tilt = -direction * 11 * Math.sin(2 * Math.PI * t);
                    tracks[index].liquid.push({ offset, transform: `rotate(${tilt}deg)` });
                }
            }
            [order[left], order[right]] = [order[right], order[left]];
        }

        document.dispatchEvent(new Event('barShuffle'));
        list.inert = true;
        list.classList.add('shuffling');
        const animations = glasses.flatMap((glass, i) => [
            glass.animate(tracks[i].glass, { duration, fill: 'forwards' }),
            glass.querySelector('.pour').animate(tracks[i].liquid, { duration })
        ]);
        const cancel = () => animations.forEach(animation => animation.cancel());
        signal.addEventListener('abort', cancel, { once: true });
        await Promise.allSettled(animations.map(animation => animation.finished));
        signal.removeEventListener('abort', cancel);
        cancel();
        list.inert = false;
        list.classList.remove('shuffling');
        if (!signal.aborted) {
            order.forEach((glass, i) => { glassOrder[i] = glass.dataset.glass; });
        }
    }

    let request;
    async function loadRecommendations() {
        request?.abort();
        const controller = request = new AbortController();
        barRefresh.disabled = true;
        const shuffle = inBar() && !list.hidden && list.querySelector('.drink');
        if (!shuffle) {
            renderStatus('正在加载推荐...', 'loading');
            list.hidden = true;
        }

        try {
            const response = await fetch('/api/recommendations?limit=' + (inBar() ? 3 : 8), {
                signal: controller.signal,
                credentials: 'include'
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = await response.json();
            if (controller.signal.aborted) return;
            const recommendations = Array.isArray(data.recommendations) ? data.recommendations : [];

            if (recommendations.length === 0) {
                list.hidden = true;
                renderStatus('暂时没有可推荐的配方。', 'empty');
                return;
            }

            if (shuffle) await shuffleGlasses(controller.signal);
            if (controller.signal.aborted) return;
            list.classList.toggle('dealt', Boolean(shuffle));
            renderCards(inBar() ? recommendations.slice(0, 3) : recommendations);
        } catch (error) {
            if (controller.signal.aborted) return;
            list.hidden = true;
            console.error('加载首页推荐失败:', error);
            renderStatus('推荐加载失败，请稍后重试。', 'error');
        } finally {
            if (controller === request) barRefresh.disabled = false;
        }
    }

    function syncTheme() {
        toggle.textContent = inBar() ? '霓虹' : '酒诡';
        toggle.title = '切换至' + toggle.textContent + '主题';
        toggle.setAttribute('aria-label', toggle.title);
        loadRecommendations();
    }
    toggle.addEventListener('click', () => window.CybarTheme.setTheme(inBar() ? 'neon' : 'reflux'));
    barRefresh.addEventListener('click', loadRecommendations);
    document.addEventListener('cybarThemeChanged', syncTheme);

    if (refreshButton) {
        refreshButton.addEventListener('click', () => {
            loadRecommendations();
        });
    }

    syncTheme();
});
