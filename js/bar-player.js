// Local, muted playback. Leave the still illustration visible until a full frame is ready.
document.addEventListener('DOMContentLoaded', () => {
    const home = document.body.classList.contains('page-home');
    const auth = document.body.classList.contains('auth-page');
    const mini = !home && !auth;
    if (!home) {
        const host = document.createElement('div');
        host.className = mini ? 'bar-portrait' : 'auth-portrait';
        host.setAttribute('aria-hidden', 'true');
        host.innerHTML = '<div id="bar-stage" hidden><canvas width="900" height="660"></canvas></div>';
        if (mini) document.querySelector('.site-navigation').prepend(host);
        else document.body.prepend(host);
    }
    const stage = document.querySelector('#bar-stage');
    const canvas = stage.querySelector('canvas');
    if (mini) {
        canvas.width = 360;
        canvas.height = 264;
    }
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const backdrop = new Image();
    const clips = new Map();
    // Each room has its own entrance, neutral expressions and occasional gesture.
    const rooms = {
        home: ['idle', 'idleMABATAKI'],
        recipes: ['shuffle', 'hold'],
        detail: ['explain', 'idle13', 'idle02', 'idle05', 'agree'],
        calculator: ['peek'],
        custom: ['grin', 'idle03', 'idle07', 'idle02', 'explain'],
        profile: ['toast', 'idle05', 'idle15', 'idleMABATAKI', 'wink'],
        settings: ['sway'],
        admin: ['surprise', 'idle13', 'idle09', 'idleMABATAKI', 'explain'],
        login: ['bow', 'idle05', 'idle02', 'idleMABATAKI', 'cheers'],
        register: ['wink', 'idle15', 'idle07', 'idle05', 'invite']
    };
    const parts = location.pathname.replace(/\.html$/, '').split('/').filter(Boolean);
    const room = rooms[parts.at(-1)] || rooms[parts[0]] || rooms.home;
    const [entrance, ...rest] = room;
    const restingPose = room === rooms.recipes ? rest[0] : !rest.length ? entrance : null;
    const followUp = new Map([['cheers', 'sip'], ['toast', 'gulp']]);
    let idleIndex = 0;
    // Both home clips share a two-second breathing cycle and the same resting pose.
    const cyclesUntilBlink = () => 3 + Math.floor(Math.random() * 3);
    let breathingCycles = cyclesUntilBlink();
    let lastAction = entrance;
    let current;
    let frame;
    let enabled = false;
    let hoverTimer;
    let lastCheers = -Infinity;

    function draw(video) {
        // Only sample the centre of the green screen, down to the counter edge.
        const w = video.videoWidth;
        const h = video.videoHeight;
        const crop = home ? [.2, .054, .6, .78] : [.125, 0, .75, .98];
        ctx.drawImage(video, w * crop[0], h * crop[1], w * crop[2], h * crop[3], 0, 0, canvas.width, canvas.height);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = pixels.data;
        for (let i = 0; i < data.length; i += 4) {
            const other = Math.max(data[i], data[i + 2]);
            const green = data[i + 1] - other;
            if (green <= 0) continue;
            data[i + 3] = 255 - green * 1.12;
            data[i + 1] = other;
        }
        ctx.putImageData(pixels, 0, 0);
        if (mini || backdrop.naturalWidth) stage.hidden = false;
    }

    function stop(preserveHover = false) {
        if (!preserveHover) clearTimeout(hoverTimer);
        if (current) {
            current.cancelVideoFrameCallback(frame);
            current.pause();
            current = null;
        }
    }

    function resumeIdle(finished) {
        if (restingPose) {
            // The canvas retains the last frame without looping a short entrance.
            if (finished !== restingPose) play(restingPose);
            return;
        }
        if (home) {
            if (finished === 'idle' && --breathingCycles === 0) {
                play('idleMABATAKI');
                return;
            }
            if (finished !== 'idle') breathingCycles = cyclesUntilBlink();
            play('idle');
            return;
        }
        // Insert a longer gesture only every fourth clip.
        const slot = idleIndex++ % rest.length;
        if (slot === rest.length - 1 && rest[slot] === stage.dataset.clip) return resumeIdle();
        play(rest[slot]);
    }

    function react(...choices) {
        if (!enabled) return;
        const options = choices.filter(name => name !== lastAction && name !== stage.dataset.clip);
        lastAction = options[Math.floor(Math.random() * options.length)] || choices.find(name => name !== stage.dataset.clip);
        play(lastAction);
    }

    function getClip(name) {
        if (clips.has(name)) return clips.get(name);
        const video = document.createElement('video');
        video.muted = true;
        // Keep the home shuffle phase-locked to the 960 ms glass movement.
        video.playbackRate = name.startsWith('idle') || (home && name === 'shuffle') ? 1 : .85;
        video.playsInline = true;
        video.preload = 'auto';
        video.src = '/local-bar/' + name;
        video.addEventListener('ended', () => {
            if (current !== video) return;
            if (followUp.has(name)) play(followUp.get(name));
            else resumeIdle(name);
        });
        clips.set(name, video);
        return video;
    }

    function play(name) {
        if (!enabled || !name) return;
        const video = getClip(name);
        if (current === video && !video.ended) return;
        stop(home && name.startsWith('idle'));
        current = video;
        if (followUp.has(name)) getClip(followUp.get(name));
        video.currentTime = 0;
        function paint() {
            if (current !== video) return;
            draw(video);
            stage.dataset.clip = name;
            frame = video.requestVideoFrameCallback(paint);
        }
        frame = video.requestVideoFrameCallback(paint);
        video.play().catch(() => {
            if (current !== video) return;
            stop();
            if (name === 'idle') stage.hidden = true;
            else if (restingPose && name !== restingPose) play(restingPose);
            else {
                if (name === restingPose) getClip('idle').loop = true;
                play('idle');
            }
        });
    }

    function sync() {
        enabled = !document.hidden && !reduced.matches && document.documentElement.dataset.theme === 'reflux';
        if (!enabled) {
            stop();
            stage.hidden = true;
            return;
        }
        if (!clips.size) {
            if (!mini) backdrop.src = '/styles/empty-bar.webp';
            if (rest.length) getClip(rest[0]);
            if (home) getClip('shuffle');
            play(entrance);
        } else if (!current) resumeIdle();
    }

    if (!ctx || !HTMLVideoElement.prototype.requestVideoFrameCallback) return;
    document.addEventListener('barShuffle', () => play('shuffle'));
    const list = document.querySelector('#home-recommendations-list');
    let firstDeal = true;
    document.addEventListener('barDeal', () => {
        if (!firstDeal) react('shuffle', 'offer', 'invite');
        firstDeal = false;
    });
    document.addEventListener('barSelection', ({ detail: { abv } }) => {
        if (abv === 0) play('agree');
        else if (abv < 15) play('cheers');
        else if (abv < 30) play('toast');
        else play('surprise');
    });
    document.addEventListener('barResult', () => react('toast', 'cheers', 'grin'));
    document.addEventListener('click', event => {
        const target = event.target;
        if (target.closest('.step-heading, [data-add], #add-ingredient-btn')) react('agree', 'explain', 'wink');
        if (target.closest('#like-button, #favorite-button, .tab-button')) react('grin', 'cheers', 'sway');
        if (target.closest('#refresh-admin-data-btn, #ai-analysis-trigger')) react('offer', 'surprise');
    });
    list?.addEventListener('pointerover', event => {
        const drink = event.target.closest('.drink');
        if (!drink || drink.contains(event.relatedTarget)) return;
        clearTimeout(hoverTimer);
        if (!enabled || (current !== clips.get('idle') && current !== clips.get('idleMABATAKI'))) return;
        hoverTimer = setTimeout(() => {
            if (!enabled || !drink.matches(':hover') || performance.now() - lastCheers < 12000) return;
            lastCheers = performance.now();
            document.dispatchEvent(new Event('barCheers'));
            play('cheers');
        }, 1000);
    });
    document.addEventListener('cybarThemeChanged', sync);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pagehide', () => stop());
    window.addEventListener('pageshow', sync);
    reduced.addEventListener('change', sync);
    sync();
});
