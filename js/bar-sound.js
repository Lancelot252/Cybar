// Short procedural cues. No media downloads or autoplay before user interaction.
(() => {
    if (!window.AudioContext) return;
    const key = 'cybar_sound';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sound-toggle';
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9h4l5-5v16l-5-5H3Z"/>
        <path class="waves" d="M16 8q4 4 0 8M19 5q7 7 0 14"/>
        <path class="muted" d="m16 9 6 6m-6 0 6-6"/>
    </svg>`;
    document.querySelector('header h1').after(button);

    let enabled = true;
    let context, output, noise;
    let lastHover = 0;
    const active = () => enabled && !document.hidden && document.documentElement.dataset.theme === 'reflux';

    function update() {
        button.title = enabled ? '关闭音效' : '开启音效';
        button.setAttribute('aria-label', button.title);
        button.setAttribute('aria-pressed', String(enabled));
        if (output) output.gain.setTargetAtTime(active() ? .22 : 0, context.currentTime, .008);
    }
    try { enabled = localStorage.getItem(key) !== 'off'; } catch {}
    update();

    function unlock() {
        if (!active()) return;
        if (!context) {
            context = new AudioContext();
            output = context.createGain();
            output.gain.value = .22;
            output.connect(context.destination);
            noise = context.createBuffer(1, Math.ceil(context.sampleRate * .3), context.sampleRate);
            const samples = noise.getChannelData(0);
            for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        }
        if (context.state === 'suspended') context.resume().catch(() => {});
    }

    // A fast attack and an exponential decay keep overlapping cues quiet.
    function voice(hz, length, level, delay = 0, friction = false) {
        if (!context || !active()) return;
        const start = context.currentTime + delay;
        const envelope = context.createGain();
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(level, start + (friction ? .018 : .003));
        envelope.gain.exponentialRampToValueAtTime(.0001, start + length);
        envelope.connect(output);
        const source = friction ? context.createBufferSource() : context.createOscillator();
        if (friction) {
            source.buffer = noise;
            const filter = context.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(hz, start);
            filter.frequency.exponentialRampToValueAtTime(hz * .45, start + length);
            source.connect(filter).connect(envelope);
        } else {
            source.frequency.value = hz;
            source.connect(envelope);
        }
        source.start(start);
        source.stop(start + length);
    }

    function clink(hz, delay = 0) {
        voice(hz, .42, .23, delay);
        voice(hz * 2.68, .17, .07, delay);
        voice(350, .055, .25, delay);
    }

    button.addEventListener('click', () => {
        enabled = !enabled;
        try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch {}
        update();
        if (enabled) {
            unlock();
            clink(1340);
        }
    });
    document.addEventListener('pointerdown', event => {
        if (event.target.closest('.sound-toggle')) return;
        unlock();
        if (event.target.closest('.drink')) clink(1150);
        else if (event.target.closest('.recipe-playing-card')) voice(3200, .14, .6, 0, true);
        else if (event.target.closest('button,a')) voice(520, .075, .25);
    });
    document.addEventListener('keydown', unlock);
    document.addEventListener('pointerover', event => {
        const item = event.target.closest('.drink,.recipe-playing-card,.site-navigation a,.bar-board a');
        if (!item || item.contains(event.relatedTarget) || performance.now() - lastHover < 95) return;
        lastHover = performance.now();
        if (item.matches('.drink')) voice(1100 + item.offsetLeft * .35, .17, .11);
        else voice(2900, .075, .26, 0, true);
    });
    document.addEventListener('barShuffle', () => {
        for (const beat of [0, .32, .64]) {
            voice(1600, .25, .52, beat, true);
            voice(195, .07, .24, beat + .26);
        }
        clink(1260, .93);
    });
    document.addEventListener('barDeal', () => {
        for (let i = 0; i < 5; i++) voice(3000 + i * 240, .12, .32, i * .055, true);
    });
    document.addEventListener('barCheers', () => clink(1540, .23));
    document.addEventListener('barResult', () => {
        voice(660, .22, .22);
        voice(990, .33, .22, .1);
    });
    document.addEventListener('cybarThemeChanged', update);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('storage', event => {
        if (event.key === key) {
            enabled = event.newValue !== 'off';
            update();
        }
    });
})();
