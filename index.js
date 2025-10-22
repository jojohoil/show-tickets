
import express from 'express';
import session from 'express-session';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { db, migrate } from './lib/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use('/public', express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: 'dev-secret-showtickets',
  resave: false,
  saveUninitialized: false
}));

migrate();

function ensureAuth(req, res, next) {
  if (!req.session.user) return res.redirect('/auth/login');
  next();
}

function putFlash(req, type, msg) {
  req.session.flash = { type, msg };
}

function getFlash(req) {
  const f = req.session.flash || null;
  delete req.session.flash;
  return f;
}

// ---------- Home ----------
app.get('/', (req, res) => {
  const events = db.prepare(`SELECT id, title, type, status, poster_image_url, overall_start_at FROM events ORDER BY created_at DESC LIMIT 20`).all();
  res.render('index', { user: req.session.user, flash: getFlash(req), events });
});

// ---------- Auth ----------
app.get('/auth/register', (req, res) => {
  res.render('auth/register', { flash: getFlash(req) });
});

app.post('/auth/register', async (req, res) => {
  try {
    const { first_name, last_name, email, phone, birthdate, password } = req.body;
    if (!first_name || !last_name || !email || !password) {
      putFlash(req, 'error', 'الحقول الأساسية مطلوبة.');
      return res.redirect('/auth/register');
    }
    const exists = db.prepare('SELECT id FROM users WHERE email=?').get(email.trim().toLowerCase());
    if (exists) {
      putFlash(req, 'error', 'هذا البريد مستخدم مسبقاً.');
      return res.redirect('/auth/register');
    }
    const hash = await bcrypt.hash(password, 10);
    const user = {
      id: uuidv4(),
      first_name: first_name.trim(),
      last_name: last_name.trim(),
      email: email.trim().toLowerCase(),
      phone: (phone||'').trim(),
      birthdate: (birthdate||'').trim(),
      password_hash: hash,
      created_at: new Date().toISOString()
    };
    db.prepare(`INSERT INTO users (id, first_name, last_name, email, phone, birthdate, password_hash, created_at)
                VALUES (@id,@first_name,@last_name,@email,@phone,@birthdate,@password_hash,@created_at)`).run(user);
    req.session.user = { id: user.id, name: user.first_name };
    res.redirect('/dashboard');
  } catch (e) {
    console.error(e);
    putFlash(req, 'error', 'حصل خطأ غير متوقع.');
    res.redirect('/auth/register');
  }
});

app.get('/auth/login', (req, res) => {
  res.render('auth/login', { flash: getFlash(req) });
});

app.post('/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email=?').get((email||'').trim().toLowerCase());
  if (!user) {
    putFlash(req, 'error', 'بيانات الدخول غير صحيحة.');
    return res.redirect('/auth/login');
  }
  const ok = await bcrypt.compare(password||'', user.password_hash);
  if (!ok) {
    putFlash(req, 'error', 'بيانات الدخول غير صحيحة.');
    return res.redirect('/auth/login');
  }
  req.session.user = { id: user.id, name: user.first_name };
  res.redirect('/dashboard');
});

app.get('/auth/logout', (req, res) => {
  req.session.destroy(()=>{});
  res.redirect('/');
});

// ---------- Dashboard ----------
app.get('/dashboard', ensureAuth, (req, res) => {
  const myEvents = db.prepare('SELECT id, title, type, status FROM events WHERE created_by=? ORDER BY created_at DESC').all(req.session.user.id);
  res.render('dashboard', { user: req.session.user, flash: getFlash(req), events: myEvents });
});

// ---------- Create Event (basic) ----------
app.get('/events/new', ensureAuth, (req, res) => {
  res.render('events/new', { user: req.session.user, flash: getFlash(req) });
});

app.post('/events', ensureAuth, (req, res) => {
  try {
    const {
      title, type, description,
      organizer_name, organizer_phone, organizer_email, organizer_website,
      manager_name, manager_email,
      event_icon_url, poster_image_url,
      terms_and_conditions,
      overall_start_at, overall_end_at,
      auto_status_rule
    } = req.body;

    if (!title || !type) {
      putFlash(req, 'error', 'العنوان والنوع مطلوبان.');
      return res.redirect('/events/new');
    }
    const ev = {
      id: uuidv4(),
      title: title.trim(),
      type: type.trim(),
      description: (description||'').trim(),
      organizer_name: (organizer_name||'').trim(),
      organizer_phone: (organizer_phone||'').trim(),
      organizer_email: (organizer_email||'').trim(),
      organizer_website: (organizer_website||'').trim(),
      manager_name: (manager_name||'').trim(),
      manager_email: (manager_email||'').trim(),
      event_icon_url: (event_icon_url||'').trim(),
      poster_image_url: (poster_image_url||'').trim(),
      terms_and_conditions: (terms_and_conditions||'').trim(),
      status: 'قريباً',
      overall_start_at: (overall_start_at||'').trim(),
      overall_end_at: (overall_end_at||'').trim(),
      auto_status_rule: auto_status_rule ? 1 : 0,
      created_by: req.session.user.id,
      created_at: new Date().toISOString()
    };
    db.prepare(`INSERT INTO events (id,title,type,description,organizer_name,organizer_phone,organizer_email,organizer_website,
      manager_name,manager_email,event_icon_url,poster_image_url,terms_and_conditions,status,overall_start_at,overall_end_at,
      auto_status_rule,created_by,created_at) VALUES (@id,@title,@type,@description,@organizer_name,@organizer_phone,
      @organizer_email,@organizer_website,@manager_name,@manager_email,@event_icon_url,@poster_image_url,@terms_and_conditions,
      @status,@overall_start_at,@overall_end_at,@auto_status_rule,@created_by,@created_at)`).run(ev);

    putFlash(req, 'success', 'تم إنشاء الفعالية. الآن أضف العروض والفئات والخدمات.');
    res.redirect('/dashboard');
  } catch (e) {
    console.error(e);
    putFlash(req, 'error', 'فشل إنشاء الفعالية.');
    res.redirect('/events/new');
  }
});

// ---------- 404 ----------
app.use((req, res) => {
  res.status(404).send('Not Found');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('Show Tickets running on http://localhost:' + PORT);
});


// --- Simple layout helper ---
import ejs from 'ejs';
const layoutFile = path.join(__dirname, 'views', 'layout.ejs');

// Monkey-patch res.render to support first-line directive: <% layout('layout', { title:'...', bodyClass:'...' }) %>
const origRender = app.response.render;
app.response.render = function(view, options = {}, callback) {
  // Render the view first
  const self = this;
  const viewsPath = app.get('views');
  const viewPath = path.join(viewsPath, view + (view.endsWith('.ejs') ? '' : '.ejs'));
  ejs.renderFile(viewPath, options, {}, function(err, str) {
    if (err) return origRender.call(self, view, options, callback); // fallback
    // If the view begins with the directive, extract it; otherwise embed into layout with defaults
    const title = options.title || options.pageTitle || 'Show Tickets';
    const bodyClass = options.bodyClass || '';
    const body = str;
    ejs.renderFile(layoutFile, { ...options, title, bodyClass, body }, {}, function(err2, finalHtml) {
      if (err2) return self.send(str);
      self.send(finalHtml);
    });
  });
};
