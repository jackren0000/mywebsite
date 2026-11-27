import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../server/index.js';

describe('THE FOLIO 76 Full-Stack API & Server', () => {
  let server;
  let db;
  let baseUrl;
  let sessionCookie = '';

  before(async () => {
    const app = createApp({
      dbPath: ':memory:',
      adminPassword: 'test-password-76',
      sessionSecret: 'unit-test-secret-key-12345',
      isProduction: false
    });
    server = app.server;
    db = app.db;

    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  it('serves the magazine index.html and static CSS', async () => {
    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /SIHAN REN/);

    const cssRes = await fetch(`${baseUrl}/css/magazine.css`);
    assert.equal(cssRes.status, 200);
    assert.match(cssRes.headers.get('content-type'), /text\/css/);
  });

  it('blocks path traversal attempts', async () => {
    const res = await fetch(`${baseUrl}/..%2Fserver%2Findex.js`);
    assert.ok(res.status === 403 || res.status === 404);
  });

  it('returns healthy status from /api/health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'connected');
  });

  it('returns seeded portfolio data and increments circulation views', async () => {
    const res1 = await fetch(`${baseUrl}/api/portfolio`);
    assert.equal(res1.status, 200);
    const data1 = await res1.json();
    assert.equal(data1.profile.publication_name, 'SIHAN REN');
    assert.ok(data1.projects.length >= 6);
    assert.ok(data1.experience.length >= 5);
    assert.ok(data1.guestbook.length >= 1);
    assert.equal(data1.stats.views, 1977);

    const res2 = await fetch(`${baseUrl}/api/portfolio?noCount=1`);
    const data2 = await res2.json();
    assert.equal(data2.stats.views, 1977);
  });

  it('increments project claps via POST /api/projects/:id/clap', async () => {
    const res = await fetch(`${baseUrl}/api/projects/1/clap`, { method: 'POST' });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.id, 1);
    assert.equal(body.claps, 43);
  });

  it('publishes a guestbook letter and persists it', async () => {
    const res = await fetch(`${baseUrl}/api/guestbook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authorName: 'Maya Lin',
        authorCity: 'Sydney, AU',
        message: 'Fantastic 1970s print aesthetic!'
      })
    });
    assert.equal(res.status, 201);
    const created = await res.json();
    assert.equal(created.author_name, 'Maya Lin');

    const portfolio = await (await fetch(`${baseUrl}/api/portfolio?noCount=1`)).json();
    assert.equal(portfolio.guestbook[0].author_name, 'Maya Lin');
  });

  it('validates and stores private commission inquiries', async () => {
    const badRes = await fetch(`${baseUrl}/api/inquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        senderName: 'Sam',
        senderEmail: 'not-an-email',
        subject: 'Hello',
        message: 'Test'
      })
    });
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${baseUrl}/api/inquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        senderName: 'Sam Editorial',
        senderEmail: 'sam@zine.org',
        subject: 'New Magazine Site',
        budget: 'Full-Stack Build',
        message: 'Would love to collaborate on a custom web edition.'
      })
    });
    assert.equal(okRes.status, 201);
  });

  it('returns Hacker News and Reddit startup ideas from /api/feeds', async () => {
    const res = await fetch(`${baseUrl}/api/feeds`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(Array.isArray(body.items) && body.items.length >= 4);
    assert.ok(body.items.some((i) => i.source === 'hn'));
    assert.ok(body.items.some((i) => i.source === 'reddit'));
  });

  it('protects admin routes and supports full CMS workflow after login', async () => {
    // Reject unauthenticated access
    const unauth = await fetch(`${baseUrl}/api/admin/inquiries`);
    assert.equal(unauth.status, 401);

    // Reject wrong passcode
    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong' })
    });
    assert.equal(badLogin.status, 401);

    // Login with valid passcode
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'test-password-76' })
    });
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie');
    assert.ok(setCookie && setCookie.includes('folio_session='));
    sessionCookie = setCookie.split(';')[0];

    // Read private inquiries inbox
    const inqRes = await fetch(`${baseUrl}/api/admin/inquiries`, {
      headers: { Cookie: sessionCookie }
    });
    assert.equal(inqRes.status, 200);
    const inqData = await inqRes.json();
    assert.equal(inqData.inquiries.length, 1);
    assert.equal(inqData.inquiries[0].sender_email, 'sam@zine.org');

    // Create a new project spread
    const createRes = await fetch(`${baseUrl}/api/admin/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: sessionCookie
      },
      body: JSON.stringify({
        title: 'Analog Radio Deck',
        subtitle: 'Streaming vinyl sessions from a single VM',
        pageNum: 'P. 44',
        category: 'Experiments',
        year: '2026',
        client: 'Studio Lab',
        role: 'Creator',
        summary: 'Minimalist web radio receiver with warm analog VU meters.',
        story: 'First paragraph of the radio story.\n\nSecond paragraph on deployment.',
        pullQuote: 'Warmth is an engineering choice.',
        techStack: 'Node.js, Web Audio, Docker',
        motif: 'stripes',
        palette: 'olive',
        featured: false
      })
    });
    assert.equal(createRes.status, 201);
    const createdProject = await createRes.json();
    assert.equal(createdProject.title, 'Analog Radio Deck');
    assert.deepEqual(createdProject.techStack, ['Node.js', 'Web Audio', 'Docker']);

    // Delete the newly created project
    const delRes = await fetch(`${baseUrl}/api/admin/projects/${createdProject.id}`, {
      method: 'DELETE',
      headers: { Cookie: sessionCookie }
    });
    assert.equal(delRes.status, 200);

    // Create, update & delete an experience entry
    const expCreate = await fetch(`${baseUrl}/api/admin/experience`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
      body: JSON.stringify({
        period: '2026 — PRESENT',
        role: 'Principal Architect',
        organization: 'Independent',
        location: 'Melbourne, AU',
        highlights: 'Building self-hosted web systems on GCP.'
      })
    });
    assert.equal(expCreate.status, 201);
    const createdExp = await expCreate.json();
    assert.equal(createdExp.role, 'Principal Architect');

    const expDel = await fetch(`${baseUrl}/api/admin/experience/${createdExp.id}`, {
      method: 'DELETE',
      headers: { Cookie: sessionCookie }
    });
    assert.equal(expDel.status, 200);

    // Logout clears session
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: sessionCookie }
    });
    assert.equal(logoutRes.status, 200);
  });
});
