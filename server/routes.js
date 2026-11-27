import { createFeedService } from './feeds.js';
import { HttpError, createRateLimiter, readJsonBody, sendJson } from './router.js';

const VALID_MOTIFS = new Set(['sunburst', 'waves', 'rings', 'arch', 'checker', 'stripes']);
const VALID_PALETTES = new Set(['terracotta', 'mustard', 'olive', 'espresso']);

function cleanText(val, { field, required = true, max = 500 } = {}) {
  const str = typeof val === 'string' ? val.trim() : '';
  if (required && !str) {
    throw new HttpError(400, `${field} is required.`);
  }
  if (str.length > max) {
    throw new HttpError(400, `${field} must be at most ${max} characters.`);
  }
  return str;
}

function cleanUrl(val, field) {
  const str = typeof val === 'string' ? val.trim() : '';
  if (!str) return '';
  try {
    const parsed = new URL(str);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new HttpError(400, `${field} must use http:// or https://`);
    }
    return parsed.toString();
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, `${field} must be a valid URL.`);
  }
}

function slugify(text) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || `spread-${Date.now()}`
  );
}

function formatProject(row) {
  let techStack = [];
  try {
    techStack = JSON.parse(row.tech_stack);
    if (!Array.isArray(techStack)) techStack = [];
  } catch {
    techStack = [];
  }
  return {
    id: row.id,
    slug: row.slug,
    pageNum: row.page_num,
    title: row.title,
    subtitle: row.subtitle,
    category: row.category,
    year: row.year,
    client: row.client,
    role: row.role,
    summary: row.summary,
    story: row.story,
    pullQuote: row.pull_quote,
    techStack,
    motif: row.motif,
    palette: row.palette,
    liveUrl: row.live_url,
    repoUrl: row.repo_url,
    featured: Boolean(row.featured),
    claps: row.claps,
    sortOrder: row.sort_order,
    createdAt: row.created_at
  };
}

export function registerApiRoutes(router, { db, auth }) {
  const publicWriteLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 20 });
  const loginLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 10 });
  const feedService = createFeedService(db);

  function requireAdmin(req) {
    if (!auth.isAuthenticated(req)) {
      throw new HttpError(401, 'Editorial credentials required.');
    }
  }

  // Health check for GCP load balancers / Docker HEALTHCHECK
  router.get('/api/health', ({ res }) => {
    const row = db.prepare('SELECT 1 AS ok').get();
    sendJson(res, 200, {
      status: 'ok',
      database: row?.ok === 1 ? 'connected' : 'error',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString()
    });
  });

  // Main portfolio bundle
  router.get('/api/portfolio', ({ res, url }) => {
    if (url.searchParams.get('noCount') !== '1') {
      db.prepare('UPDATE page_views SET count = count + 1 WHERE id = 1').run();
    }

    const profile = db.prepare('SELECT * FROM profile WHERE id = 1').get();
    const projects = db
      .prepare('SELECT * FROM projects ORDER BY featured DESC, sort_order ASC, id DESC')
      .all()
      .map(formatProject);
    const experience = db
      .prepare('SELECT * FROM experience ORDER BY sort_order ASC, id DESC')
      .all();
    const guestbook = db
      .prepare('SELECT id, author_name, author_city, message, created_at FROM guestbook WHERE approved = 1 ORDER BY id DESC LIMIT 30')
      .all();
    const viewsRow = db.prepare('SELECT count FROM page_views WHERE id = 1').get();
    const totalClapsRow = db.prepare('SELECT COALESCE(SUM(claps), 0) AS total FROM projects').get();
    const feeds = feedService.getCachedSnapshot();

    sendJson(res, 200, {
      profile,
      projects,
      experience,
      guestbook,
      feeds,
      stats: {
        views: viewsRow?.count ?? 1976,
        totalClaps: totalClapsRow?.total ?? 0,
        projectCount: projects.length,
        guestbookCount: guestbook.length
      }
    });
  });

  // Live Hacker News + Reddit Startup Ideas feed endpoint (cached in SQLite)
  router.get('/api/feeds', async ({ res, url }) => {
    const source = url.searchParams.get('source') || 'all';
    const refresh = url.searchParams.get('refresh') === '1';
    const result = await feedService.getFeeds({ source, refresh });
    sendJson(res, 200, result);
  });

  // Clap / appreciate a project
  router.post('/api/projects/:id/clap', ({ req, res, params }) => {
    publicWriteLimiter(req);
    const id = Number(params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid project ID.');
    }

    const existing = db.prepare('SELECT id, claps FROM projects WHERE id = ?').get(id);
    if (!existing) {
      throw new HttpError(404, 'Project not found.');
    }

    db.prepare('UPDATE projects SET claps = claps + 1 WHERE id = ?').run(id);
    const updated = db.prepare('SELECT id, claps FROM projects WHERE id = ?').get(id);
    sendJson(res, 200, updated);
  });

  // Public Guestbook ("Letters to the Editor")
  router.post('/api/guestbook', async ({ req, res }) => {
    publicWriteLimiter(req);
    const body = await readJsonBody(req);
    const authorName = cleanText(body.authorName, { field: 'Name', max: 80 });
    const authorCity = cleanText(body.authorCity, { field: 'City / Publication', max: 80 });
    const message = cleanText(body.message, { field: 'Letter', max: 600 });
    const now = new Date().toISOString();

    const result = db
      .prepare(
        'INSERT INTO guestbook (author_name, author_city, message, approved, created_at) VALUES (?, ?, ?, 1, ?)'
      )
      .run(authorName, authorCity, message, now);

    sendJson(res, 201, {
      id: Number(result.lastInsertRowid),
      author_name: authorName,
      author_city: authorCity,
      message,
      created_at: now
    });
  });

  // Private Contact Form ("Send a Wire / Commission Desk")
  router.post('/api/inquiries', async ({ req, res }) => {
    publicWriteLimiter(req);
    const body = await readJsonBody(req);
    const senderName = cleanText(body.senderName, { field: 'Name', max: 100 });
    const senderEmail = cleanText(body.senderEmail, { field: 'Email', max: 160 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail)) {
      throw new HttpError(400, 'Please enter a valid email address.');
    }
    const subject = cleanText(body.subject, { field: 'Subject', max: 140 });
    const budget = cleanText(body.budget, { field: 'Scope / Budget', required: false, max: 80 }) || 'Unspecified';
    const message = cleanText(body.message, { field: 'Message', max: 2000 });
    const now = new Date().toISOString();

    const result = db
      .prepare(
        'INSERT INTO inquiries (sender_name, sender_email, subject, budget, message, is_read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)'
      )
      .run(senderName, senderEmail, subject, budget, message, now);

    sendJson(res, 201, {
      id: Number(result.lastInsertRowid),
      status: 'received',
      created_at: now
    });
  });

  // --- Auth Endpoints ---
  router.get('/api/auth/status', ({ req, res }) => {
    sendJson(res, 200, { authenticated: auth.isAuthenticated(req) });
  });

  router.post('/api/auth/login', async ({ req, res }) => {
    loginLimiter(req);
    const body = await readJsonBody(req);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!auth.verifyPassword(password)) {
      throw new HttpError(401, 'Invalid pressroom passcode.');
    }
    sendJson(
      res,
      200,
      { authenticated: true },
      { 'Set-Cookie': auth.createSessionCookie() }
    );
  });

  router.post('/api/auth/logout', ({ res }) => {
    sendJson(
      res,
      200,
      { authenticated: false },
      { 'Set-Cookie': auth.clearSessionCookie() }
    );
  });

  // --- Admin CMS Endpoints ---
  router.put('/api/admin/profile', async ({ req, res }) => {
    requireAdmin(req);
    const body = await readJsonBody(req);
    const now = new Date().toISOString();

    const publicationName = cleanText(body.publication_name, { field: 'Publication Name', max: 60 });
    const issueLabel = cleanText(body.issue_label, { field: 'Issue Label', max: 80 });
    const priceLabel = cleanText(body.price_label, { field: 'Volume / Edition Label', max: 80 });
    const ownerName = cleanText(body.owner_name, { field: 'Your Name', max: 80 });
    const roleTitle = cleanText(body.role_title, { field: 'Role Title', max: 120 });
    const location = cleanText(body.location, { field: 'Location', max: 80 });
    const availability = cleanText(body.availability, { field: 'Availability', max: 80 });
    const heroKicker = cleanText(body.hero_kicker, { field: 'Hero Kicker', max: 80 });
    const heroHeadline = cleanText(body.hero_headline, { field: 'Hero Headline', max: 180 });
    const heroDeck = cleanText(body.hero_deck, { field: 'Hero Deck', max: 320 });
    const bioLead = cleanText(body.bio_lead, { field: 'Bio Lead Paragraph', max: 1000 });
    const bioBody = cleanText(body.bio_body, { field: 'Bio Second Paragraph', max: 1000 });
    const email = cleanText(body.email, { field: 'Email', max: 120 });
    const githubUrl = cleanUrl(body.github_url, 'GitHub URL');
    const linkedinUrl = cleanUrl(body.linkedin_url, 'LinkedIn URL');
    const twitterUrl = cleanUrl(body.twitter_url, 'Twitter/X URL');

    db.prepare(`
      UPDATE profile SET
        publication_name = ?, issue_label = ?, price_label = ?, owner_name = ?,
        role_title = ?, location = ?, availability = ?, hero_kicker = ?,
        hero_headline = ?, hero_deck = ?, bio_lead = ?, bio_body = ?,
        email = ?, github_url = ?, linkedin_url = ?, twitter_url = ?, updated_at = ?
      WHERE id = 1
    `).run(
      publicationName, issueLabel, priceLabel, ownerName,
      roleTitle, location, availability, heroKicker,
      heroHeadline, heroDeck, bioLead, bioBody,
      email, githubUrl, linkedinUrl, twitterUrl, now
    );

    const updated = db.prepare('SELECT * FROM profile WHERE id = 1').get();
    sendJson(res, 200, updated);
  });

  function parseProjectPayload(body) {
    const title = cleanText(body.title, { field: 'Title', max: 100 });
    const subtitle = cleanText(body.subtitle, { field: 'Subtitle', max: 180 });
    const pageNum = cleanText(body.pageNum, { field: 'Page Number', required: false, max: 16 }) || 'P. 40';
    const category = cleanText(body.category, { field: 'Category', max: 40 });
    const year = cleanText(body.year, { field: 'Year', max: 16 });
    const client = cleanText(body.client, { field: 'Client / Context', max: 100 });
    const role = cleanText(body.role, { field: 'Role', max: 100 });
    const summary = cleanText(body.summary, { field: 'Summary', max: 400 });
    const story = cleanText(body.story, { field: 'Full Editorial Story', max: 5000 });
    const pullQuote = cleanText(body.pullQuote, { field: 'Pull Quote', required: false, max: 240 }) || summary;

    let techStack = [];
    if (Array.isArray(body.techStack)) {
      techStack = body.techStack.map((s) => String(s).trim()).filter(Boolean).slice(0, 12);
    } else if (typeof body.techStack === 'string') {
      techStack = body.techStack
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 12);
    }

    const motif = VALID_MOTIFS.has(body.motif) ? body.motif : 'sunburst';
    const palette = VALID_PALETTES.has(body.palette) ? body.palette : 'terracotta';
    const liveUrl = cleanUrl(body.liveUrl, 'Live URL');
    const repoUrl = cleanUrl(body.repoUrl, 'Repository URL');
    const featured = body.featured ? 1 : 0;

    return {
      title, subtitle, pageNum, category, year, client, role,
      summary, story, pullQuote, techStack, motif, palette,
      liveUrl, repoUrl, featured
    };
  }

  router.post('/api/admin/projects', async ({ req, res }) => {
    requireAdmin(req);
    const body = await readJsonBody(req);
    const p = parseProjectPayload(body);
    const baseSlug = slugify(p.title);
    const slug = `${baseSlug}-${Math.floor(100 + Math.random() * 900)}`;
    const now = new Date().toISOString();

    const result = db.prepare(`
      INSERT INTO projects (
        slug, page_num, title, subtitle, category, year, client, role,
        summary, story, pull_quote, tech_stack, motif, palette,
        live_url, repo_url, featured, claps, sort_order, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 10, ?)
    `).run(
      slug, p.pageNum, p.title, p.subtitle, p.category, p.year, p.client, p.role,
      p.summary, p.story, p.pullQuote, JSON.stringify(p.techStack), p.motif, p.palette,
      p.liveUrl, p.repoUrl, p.featured, now
    );

    const created = db.prepare('SELECT * FROM projects WHERE id = ?').get(Number(result.lastInsertRowid));
    sendJson(res, 201, formatProject(created));
  });

  router.put('/api/admin/projects/:id', async ({ req, res, params }) => {
    requireAdmin(req);
    const id = Number(params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid project ID.');
    }
    const existing = db.prepare('SELECT id FROM projects WHERE id = ?').get(id);
    if (!existing) {
      throw new HttpError(404, 'Project not found.');
    }

    const body = await readJsonBody(req);
    const p = parseProjectPayload(body);

    db.prepare(`
      UPDATE projects SET
        page_num = ?, title = ?, subtitle = ?, category = ?, year = ?,
        client = ?, role = ?, summary = ?, story = ?, pull_quote = ?,
        tech_stack = ?, motif = ?, palette = ?, live_url = ?, repo_url = ?, featured = ?
      WHERE id = ?
    `).run(
      p.pageNum, p.title, p.subtitle, p.category, p.year,
      p.client, p.role, p.summary, p.story, p.pullQuote,
      JSON.stringify(p.techStack), p.motif, p.palette, p.liveUrl, p.repoUrl, p.featured, id
    );

    const updated = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    sendJson(res, 200, formatProject(updated));
  });

  router.delete('/api/admin/projects/:id', ({ req, res, params }) => {
    requireAdmin(req);
    const id = Number(params.id);
    const result = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    if (result.changes === 0) {
      throw new HttpError(404, 'Project not found.');
    }
    sendJson(res, 200, { deleted: true, id });
  });

  router.get('/api/admin/inquiries', ({ req, res }) => {
    requireAdmin(req);
    const inquiries = db.prepare('SELECT * FROM inquiries ORDER BY id DESC').all();
    sendJson(res, 200, { inquiries });
  });

  router.patch('/api/admin/inquiries/:id', async ({ req, res, params }) => {
    requireAdmin(req);
    const id = Number(params.id);
    const body = await readJsonBody(req);
    const isRead = body.is_read ? 1 : 0;
    const result = db.prepare('UPDATE inquiries SET is_read = ? WHERE id = ?').run(isRead, id);
    if (result.changes === 0) {
      throw new HttpError(404, 'Inquiry not found.');
    }
    sendJson(res, 200, { id, is_read: isRead });
  });

  router.delete('/api/admin/inquiries/:id', ({ req, res, params }) => {
    requireAdmin(req);
    const id = Number(params.id);
    const result = db.prepare('DELETE FROM inquiries WHERE id = ?').run(id);
    if (result.changes === 0) {
      throw new HttpError(404, 'Inquiry not found.');
    }
    sendJson(res, 200, { deleted: true, id });
  });

  router.delete('/api/admin/guestbook/:id', ({ req, res, params }) => {
    requireAdmin(req);
    const id = Number(params.id);
    const result = db.prepare('DELETE FROM guestbook WHERE id = ?').run(id);
    if (result.changes === 0) {
      throw new HttpError(404, 'Guestbook entry not found.');
    }
    sendJson(res, 200, { deleted: true, id });
  });

  // Admin Experience CRUD
  router.post('/api/admin/experience', async ({ req, res }) => {
    requireAdmin(req);
    const body = await readJsonBody(req);
    const period = cleanText(body.period, { field: 'Period', max: 60 });
    const role = cleanText(body.role, { field: 'Role', max: 120 });
    const organization = cleanText(body.organization, { field: 'Organization', max: 120 });
    const location = cleanText(body.location, { field: 'Location', max: 80 });
    const highlights = cleanText(body.highlights, { field: 'Highlights', max: 600 });

    const result = db
      .prepare(
        'INSERT INTO experience (period, role, organization, location, highlights, sort_order) VALUES (?, ?, ?, ?, ?, 0)'
      )
      .run(period, role, organization, location, highlights);

    const created = db.prepare('SELECT * FROM experience WHERE id = ?').get(Number(result.lastInsertRowid));
    sendJson(res, 201, created);
  });

  router.put('/api/admin/experience/:id', async ({ req, res, params }) => {
    requireAdmin(req);
    const id = Number(params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'Invalid experience ID.');
    }
    const existing = db.prepare('SELECT id FROM experience WHERE id = ?').get(id);
    if (!existing) {
      throw new HttpError(404, 'Experience entry not found.');
    }

    const body = await readJsonBody(req);
    const period = cleanText(body.period, { field: 'Period', max: 60 });
    const role = cleanText(body.role, { field: 'Role', max: 120 });
    const organization = cleanText(body.organization, { field: 'Organization', max: 120 });
    const location = cleanText(body.location, { field: 'Location', max: 80 });
    const highlights = cleanText(body.highlights, { field: 'Highlights', max: 600 });

    db.prepare(
      'UPDATE experience SET period = ?, role = ?, organization = ?, location = ?, highlights = ? WHERE id = ?'
    ).run(period, role, organization, location, highlights, id);

    const updated = db.prepare('SELECT * FROM experience WHERE id = ?').get(id);
    sendJson(res, 200, updated);
  });

  router.delete('/api/admin/experience/:id', ({ req, res, params }) => {
    requireAdmin(req);
    const id = Number(params.id);
    const result = db.prepare('DELETE FROM experience WHERE id = ?').run(id);
    if (result.changes === 0) {
      throw new HttpError(404, 'Experience entry not found.');
    }
    sendJson(res, 200, { deleted: true, id });
  });
}
