require('dotenv').config();

const express = require('express');
const session = require('express-session');
const path = require('path');

const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const recipesRoutes = require('./routes/recipes');
const userRoutes = require('./routes/user');
const customRoutes = require('./routes/custom');
const recommendationsRoutes = require('./routes/recommendations');

const ROOT_DIR = path.join(__dirname, '..');
const app = express();

app.disable('x-powered-by');
if (process.env.NODE_ENV === 'production') {
    // HTTPS is terminated by the first reverse proxy (for example Nginx).
    // Trust its X-Forwarded-Proto header so secure session cookies are issued.
    app.set('trust proxy', 1);
}
app.use(session({
    secret: process.env.SESSION_SECRET || 'development-only-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000
    }
}));

// Use the authenticated session, not a browser preference, for the private theme.
function canUseFanTheme(req) {
    return Boolean(req.session?.userId && req.session.username === '252' && req.session.role === 'admin');
}
app.get('/api/site/theme-access', (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    res.json({ fanTheme: canUseFanTheme(req) });
});

const fanThemeAssets = new Set(['/styles/bar.webp', '/styles/empty-bar.webp']);
app.use((req, res, next) => {
    let assetPath;
    try {
        assetPath = path.posix.normalize(decodeURIComponent(req.path).replace(/\\/g, '/')).toLowerCase();
    } catch (_) {
        return next();
    }
    if (!fanThemeAssets.has(assetPath)) return next();
    res.set('Cache-Control', 'private, no-store');
    if (!canUseFanTheme(req)) return res.sendStatus(404);
    next();
});

// Keep older clients and saved recipe URLs working after moving the packaged fallback.
app.get('/uploads/cocktails/jiu.jpg', (_req, res) => res.redirect(302, '/styles/cocktail-default.jpg'));

// Serve only the public UI and uploads. The project root also contains SQL snapshots.
for (const dir of ['admin', 'auth', 'calculator', 'custom', 'js', 'profile', 'recipes', 'styles', 'uploads']) {
    app.use('/' + dir, express.static(path.join(ROOT_DIR, dir)));
}
app.get(['/index.html', '/style.css'], (req, res) => res.sendFile(path.join(ROOT_DIR, req.path)));

// Remote playback is opt-in and uses the same fixed list as local previews.
const movieRoot = process.env.CYBAR_LOCAL_MOVIES ||
    require('dotenv').config({ path: path.join(ROOT_DIR, '.env.local'), processEnv: {} }).parsed?.CYBAR_LOCAL_MOVIES;
const clips = new Map([
    ['idle', 'STANDBY_A_TYPEA_20261014/T_FAM_STANDBY_A_TYPEA_01/T_FAM_STANDBY_A_TYPEA_01.mp4'],
    ['shuffle', 'T_FAM_SHUFFLE_A_TYPEB.mp4'],
    ['cheers', 'T_FAM_CHEERS_A_TYPEA.mp4'],
    ['toast', 'T_FAM_CHEERS_A_TYPEB.mp4'],
    ['hold', 'T_FAM_CHEERS_A_TYPEA_Still.mp4'],
    ['sip', 'T_FAM_DRINK_B_TYPEA_01.mp4'],
    ['gulp', 'T_FAM_DRINK_A_TYPEC_01.mp4'],
    ['bow', 'T_FAM_BOW_A.mp4'],
    ['peek', 'T_FAM_STANDBY_A_TYPEC_01.mp4'],
    ['surprise', 'T_FAM_STANDBY_A_TYPEB.mp4'],
    ['sway', 'T_FAM_STANDBY_A_TYPEB_02.mp4'],
    ['offer', 'T_FAM_SUGGEST_A_TYPEA.mp4'],
    ['explain', 'T_FAM_SUGGEST_A_TYPEB.mp4'],
    ['invite', 'T_FAM_SUGGEST_A_TYPEC.mp4'],
    ['agree', 'T_FAM_YES_A_TYPEA.mp4'],
    ['grin', 'T_FAM_YES_A_TYPEB.mp4'],
    ['wink', 'T_FAM_YES_A_TYPEC.mp4']
]);
for (const number of ['02', '03', '05', '07', '09', '11', '13', '15', 'MABATAKI']) {
    const file = 'T_FAM_STANDBY_A_TYPEA_' + number;
    clips.set('idle' + number, 'STANDBY_A_TYPEA_20261014/' + file + '/' + file + '.mp4');
}
app.get('/local-bar/:clip', (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    if (!canUseFanTheme(req)) return res.sendStatus(404);
    const file = clips.get(req.params.clip);
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
        && ['localhost', '127.0.0.1', '[::1]'].includes(req.hostname)
        && !req.headers.forwarded && !req.headers['x-forwarded-for'];
    if (!file || !movieRoot || (!local && process.env.CYBAR_SERVE_MOVIES !== 'true')) {
        return res.sendStatus(404);
    }
    res.set('Cross-Origin-Resource-Policy', 'same-origin');
    res.sendFile(path.resolve(movieRoot, file), error => {
        if (error && !res.headersSent) res.sendStatus(404);
    });
});
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

const pageVisitCounts = { '/': 0, '/recipes/': 0, '/calculator/': 0, '/admin/': 0 };
app.use((req, _res, next) => {
    const key = req.path.endsWith('/') ? req.path : `${req.path}/`;
    if (req.method === 'GET' && Object.hasOwn(pageVisitCounts, key)) pageVisitCounts[key] += 1;
    next();
});

app.use('/', authRoutes);
app.use('/', adminRoutes);
app.use('/', recipesRoutes);
app.use('/', userRoutes);
app.use('/', customRoutes);
app.use('/', recommendationsRoutes);
app.get('/', (_req, res) => res.sendFile(path.join(ROOT_DIR, 'index.html')));

module.exports = app;
module.exports.pageVisitCounts = pageVisitCounts;
