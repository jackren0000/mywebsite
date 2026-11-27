import { renderAsciiBanner, renderRetroPlate } from './art.js?v=16';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDateShort(iso) {
  try {
    const d = new Date(iso);
    const mon = d.toLocaleString('en-US', { month: 'short' });
    const day = String(d.getDate()).padStart(2, ' ');
    const yr = d.getFullYear();
    return `${mon} ${day} ${yr}`;
  } catch {
    return 'Nov 27 2026';
  }
}

/**
 * Virtual Linux filesystem under / (including /home/guest, /etc/folio, /var/log).
 */
export function buildVirtualFS(state, isAdmin = false, vaultUnlocked = false) {
  const p = state.profile;
  const projectsDir = {};

  for (const proj of state.projects) {
    const filename = `${proj.slug}.md`;
    projectsDir[filename] = {
      type: 'file',
      name: filename,
      project: proj,
      perms: isAdmin ? '-rw-rw-r--' : '-r--r--r--',
      owner: 'operator',
      size: 1024 + proj.story.length,
      mtime: formatDateShort(proj.createdAt),
      readText: () => formatProjectPlain(proj),
      readHtml: () => formatProjectHtml(proj, isAdmin)
    };
  }

  if (vaultUnlocked) {
    const secretProto = {
      slug: 'prototype-00',
      pageNum: 'FILE 00',
      title: 'Prototype 00 — The Linux Rabbit Hole',
      subtitle: 'How setting up an autonomous robot sparked a shift from soldering irons to Linux servers',
      category: 'Origin Note',
      year: '2024/2026',
      client: 'Internal Node #07',
      role: 'Sihan Ren',
      summary: 'The hidden origin story behind this terminal website: discovering Linux as a "familiar stranger" while leading a robotics project, then building a self-hosted VM node.',
      story:
        'While setting up an autonomous robot as software and electrical team lead, Linux felt like a familiar stranger compared to macOS and Windows. Instead of staying on the surface, I mapped out a structured self-study plan — open-source courses, tutorials, and daily terminal drills with ls, cat, ifconfig, and Unix pipes.\n\nThat curiosity under the hood led straight to cloud engineering, AWS ML pipelines, and this unlisted Linux terminal running on a single Node.js + SQLite VM.',
      pullQuote: 'The terminal is the cleanest bridge between curiosity and understanding how systems actually work.',
      techStack: ['Linux', 'ifconfig', 'Node.js 22', 'SQLite WAL', 'GCP Compute VM'],
      motif: 'checker',
      palette: 'terracotta',
      liveUrl: '',
      repoUrl: 'https://github.com/jackren0000',
      claps: 76
    };
    projectsDir['prototype-00.md'] = {
      type: 'file',
      name: 'prototype-00.md',
      project: secretProto,
      perms: '-r--------',
      owner: 'sihan',
      size: 1976,
      mtime: 'Nov 27 2026',
      readText: () => formatProjectPlain(secretProto),
      readHtml: () => formatProjectHtml(secretProto, false)
    };
  }

  const aboutText = [
    `${p.owner_name} — ${p.role_title}`,
    `${p.location} · ${p.availability}`,
    '',
    p.hero_headline,
    p.hero_deck,
    '',
    p.bio_lead,
    '',
    p.bio_body
  ].join('\n');

  const expText = state.experience
    .map(
      (e) =>
        `[${e.period}]  ${e.role} — ${e.organization} (${e.location})\n    ${e.highlights}`
    )
    .join('\n\n');

  const skillsText = [
    'AI / ML       Machine Learning, LightGBM, Computer Vision, Reinforcement Learning (DeepRacer), EDA',
    'Cloud / Ops   AWS Certified ML Specialty, AWS AI Practitioner, GCP Compute Engine, Linux, Docker, Caddy',
    'Data & Viz    Python, Pandas, SQL, SQLite WAL, Excel Dashboards, Data Storytelling (Matilda Top 15)',
    'Engineering   Node.js, iOS App Store, Robotics & Mechatronics (Monash Hons + CSU Project 985)',
    'Leadership    Cross-functional team lead, MedHack 2nd Place, Research Assistant, Bilingual (EN/ZH)'
  ].join('\n');

  const contactText = [
    `Name        ${p.owner_name}`,
    `Email       ${p.email}`,
    `Location    ${p.location}`,
    `GitHub      ${p.github_url || '(none)'}`,
    `Work Rights Australian Visa secured through July 2028`
  ].join('\n');

  const guestbookText = state.guestbook.length
    ? state.guestbook
        .map(
          (g) =>
            `#${g.id} ${formatDateShort(g.created_at)} — ${g.author_name}, ${g.author_city}\n    "${g.message}"`
        )
        .join('\n\n')
    : '(guestbook.log has no entries yet — run `sign` to add one)';

  const feedItems = state.feeds?.items || [];
  const hnItems = feedItems.filter((f) => f.source === 'hn');
  const redditItems = feedItems.filter((f) => f.source === 'reddit');

  const hnText = hnItems
    .map((f, i) => `[${i + 1}] (${f.score} pts, ${f.comments} comments) ${f.title}\n    ${f.url}`)
    .join('\n\n');
  const redditText = redditItems
    .map((f, i) => `[${i + 1}] [${f.origin}] (${f.score} up, ${f.comments} comments) ${f.title}\n    ${f.discuss_url}`)
    .join('\n\n');

  const manifestText = [
    'DOCUMENT:  NODE-07 // INTERNAL MANIFEST',
    'STATUS:    UNLISTED / QUIET OPERATION',
    'VAULT:     ' + (vaultUnlocked ? 'UNLOCKED (prototype-00.md mounted in ~/projects/)' : 'SEALED'),
    '',
    'MEMO:',
    '  Not all system files live in /home/guest.',
    '  Inspect /etc/folio/lab.cfg and /var/log/signals.log.',
    '',
    'ENCODED FRAGMENT (ROT13):',
    '  habypx xrl: 1976 -> eha "haybpx 1976" be "fpna"',
    '  (Hint: run `decode "haybpx 1976"`)'
  ].join('\n');

  const labCfgText = [
    '# /etc/folio/lab.cfg — Sihan Ren Node #07 Configuration',
    'OPERATOR=Sihan_Ren',
    'LOCATION=Melbourne_VIC_3181',
    'CERTS=AWS_ML_Specialty,AWS_AI_Practitioner',
    'DEGREES=Monash_Robotics_Hons_AI,CSU_Mechatronics_985',
    'VISA_VALID_UNTIL=2028-07',
    'VAULT_KEY_YEAR=1976',
    'WIRE_SOURCES=hackernews,r/Startup_Ideas,r/SideProject'
  ].join('\n');

  const signalsLogText = [
    '[00:01:14] RX  9600-8N1  carrier detected on tty1',
    '[00:02:08] CHK /dev/mapper/folio-vault — integrity OK',
    '[00:03:41] SYN wire-intercept — HN & Reddit startup stream linked',
    '[00:04:19] MEM sealed prototype-00 awaiting key in /etc/folio/lab.cfg',
    `[LIVE]     OBS total sessions logged: ${state.stats.views}`
  ].join('\n');

  return {
    type: 'dir',
    name: '',
    children: {
      etc: {
        type: 'dir',
        name: 'etc',
        perms: 'drwxr-xr-x',
        owner: 'root',
        size: 4096,
        mtime: 'Nov 27 2026',
        children: {
          folio: {
            type: 'dir',
            name: 'folio',
            perms: 'drwxr-xr-x',
            owner: 'root',
            size: 4096,
            mtime: 'Nov 27 2026',
            children: {
              'lab.cfg': {
                type: 'file',
                name: 'lab.cfg',
                perms: '-r--r--r--',
                owner: 'root',
                size: labCfgText.length,
                mtime: 'Nov 27 2026',
                readText: () => labCfgText,
                readHtml: () =>
                  labCfgText
                    .split('\n')
                    .map((line) =>
                      line.startsWith('#')
                        ? `<span class="t-dim">${escapeHtml(line)}</span>`
                        : escapeHtml(line).replace(/^([A-Z0-9_]+)=/, '<span class="t-amber">$1</span>=')
                    )
                    .join('\n')
              }
            }
          }
        }
      },
      var: {
        type: 'dir',
        name: 'var',
        perms: 'drwxr-xr-x',
        owner: 'root',
        size: 4096,
        mtime: 'Nov 27 2026',
        children: {
          log: {
            type: 'dir',
            name: 'log',
            perms: 'drwxr-xr-x',
            owner: 'root',
            size: 4096,
            mtime: 'Nov 27 2026',
            children: {
              'signals.log': {
                type: 'file',
                name: 'signals.log',
                perms: '-r--r--r--',
                owner: 'root',
                size: signalsLogText.length,
                mtime: 'Nov 27 2026',
                readText: () => signalsLogText,
                readHtml: () =>
                  signalsLogText
                    .split('\n')
                    .map((line) =>
                      escapeHtml(line).replace(/^(\[[^\]]+\])/, '<span class="t-green">$1</span>')
                    )
                    .join('\n')
              }
            }
          }
        }
      },
      home: {
        type: 'dir',
        name: 'home',
        perms: 'drwxr-xr-x',
        owner: 'root',
        size: 4096,
        mtime: 'Nov 27 2026',
        children: {
          guest: {
            type: 'dir',
            name: 'guest',
            perms: 'drwxr-xr-x',
            owner: 'guest',
            size: 4096,
            mtime: 'Nov 27 2026',
            children: {
              'about.txt': {
                type: 'file',
                name: 'about.txt',
                perms: '-rw-r--r--',
                owner: 'owner',
                size: aboutText.length,
                mtime: formatDateShort(p.updated_at),
                readText: () => aboutText,
                readHtml: () => formatAboutHtml(p, isAdmin)
              },
              projects: {
                type: 'dir',
                name: 'projects',
                perms: 'drwxr-xr-x',
                owner: 'owner',
                size: 4096,
                mtime: 'Nov 27 2026',
                children: projectsDir
              },
              feeds: {
                type: 'dir',
                name: 'feeds',
                perms: 'drwxr-xr-x',
                owner: 'system',
                size: 4096,
                mtime: 'Nov 27 2026',
                children: {
                  'hackernews.log': {
                    type: 'file',
                    name: 'hackernews.log',
                    perms: '-r--r--r--',
                    owner: 'system',
                    size: hnText.length || 512,
                    mtime: 'Nov 27 2026',
                    readText: () => hnText,
                    readHtml: () =>
                      renderFeedsHtml({
                        title: 'Hacker News — Front Page',
                        eyebrow: '~/feeds/hackernews.log',
                        items: hnItems,
                        mode: state.feeds?.mode || 'cached'
                      })
                  },
                  'reddit-ideas.log': {
                    type: 'file',
                    name: 'reddit-ideas.log',
                    perms: '-r--r--r--',
                    owner: 'system',
                    size: redditText.length || 512,
                    mtime: 'Nov 27 2026',
                    readText: () => redditText,
                    readHtml: () =>
                      renderFeedsHtml({
                        title: 'Reddit — Startup Ideas & Side Projects',
                        eyebrow: '~/feeds/reddit-ideas.log',
                        items: redditItems,
                        mode: state.feeds?.mode || 'cached'
                      })
                  }
                }
              },
              'experience.log': {
                type: 'file',
                name: 'experience.log',
                perms: '-rw-r--r--',
                owner: 'owner',
                size: expText.length,
                mtime: formatDateShort(p.updated_at),
                readText: () => expText,
                readHtml: () => formatExperienceHtml(state.experience, isAdmin)
              },
              'skills.conf': {
                type: 'file',
                name: 'skills.conf',
                perms: '-rw-r--r--',
                owner: 'owner',
                size: skillsText.length,
                mtime: formatDateShort(p.updated_at),
                readText: () => skillsText,
                readHtml: () => formatSkillsHtml()
              },
              'guestbook.log': {
                type: 'file',
                name: 'guestbook.log',
                perms: '-rw-rw-r--',
                owner: 'guest',
                size: guestbookText.length,
                mtime: state.guestbook[0] ? formatDateShort(state.guestbook[0].created_at) : 'Nov 27 2026',
                readText: () => guestbookText,
                readHtml: () => formatGuestbookHtml(state.guestbook)
              },
              'contact.txt': {
                type: 'file',
                name: 'contact.txt',
                perms: '-rw-r--r--',
                owner: 'owner',
                size: contactText.length,
                mtime: formatDateShort(p.updated_at),
                readText: () => contactText,
                readHtml: () => formatContactHtml(p)
              },
              '.manifest': {
                type: 'file',
                hidden: true,
                name: '.manifest',
                perms: '-r--------',
                owner: 'operator',
                size: manifestText.length,
                mtime: 'Nov 27 2026',
                readText: () => manifestText,
                readHtml: () => formatManifestHtml(vaultUnlocked)
              },
              '.sysop': {
                type: 'file',
                hidden: true,
                name: '.sysop',
                perms: '-rw-------',
                owner: 'root',
                size: 240,
                mtime: 'Nov 27 2026',
                readText: () =>
                  'Owner administration:\n  Run `sudo login` (local dev passcode: pressroom76)\n  Root commands: inbox, sysop-ui, rm projects/<slug>.md, guestbook rm <id>, logout',
                readHtml: () =>
                  `<div class="doc-block">` +
                  `<div class="doc-eyebrow">~/.sysop &middot; Owner Administration</div>` +
                  `<p class="doc-p">Run <span class="t-amber">login</span> to elevate to <span class="t-red">admin@folio</span>.</p>` +
                  `<p class="doc-p t-dim" style="font-family:var(--font-mono); font-size:12.5px;">Local dev passcode: pressroom76 (override via ADMIN_PASSWORD in .env on GCP).</p>` +
                  `<div class="doc-footer"><span class="doc-footer__group">Root commands: inbox &middot; sysop-ui &middot; rm projects/&lt;file&gt; &middot; logout</span></div>` +
                  `</div>`
              }
            }
          }
        }
      }
    }
  };
}

export function normalizePath(cwd, target = '') {
  let raw = String(target || '').trim();
  if (!raw || raw === '~') return '/home/guest';
  if (raw.startsWith('~/')) raw = `/home/guest/${raw.slice(2)}`;
  const combined = raw.startsWith('/') ? raw : `${cwd}/${raw}`;
  const parts = [];
  for (const seg of combined.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return '/' + parts.join('/');
}

export function resolveNode(fsRoot, absPath) {
  if (absPath === '/') return fsRoot;
  const parts = absPath.split('/').filter(Boolean);
  let cur = fsRoot;
  for (const part of parts) {
    if (!cur || cur.type !== 'dir' || !cur.children?.[part]) return null;
    cur = cur.children[part];
  }
  return cur;
}

export function formatPromptPath(cwd) {
  if (cwd === '/home/guest') return '~';
  if (cwd.startsWith('/home/guest/')) return `~/${cwd.slice('/home/guest/'.length)}`;
  return cwd || '/';
}

export function getHeadlineFeeds(state) {
  const items = state.feeds?.items || [];
  const hn = items.filter((f) => f.source === 'hn').slice(0, 2);
  const reddit = items.filter((f) => f.source === 'reddit').slice(0, 2);
  return [...hn, ...reddit];
}

export function renderFeedsHtml({ title, eyebrow, items, mode = 'cached' }) {
  const modeTag =
    mode === 'live'
      ? '<span class="t-green">[LIVE]</span>'
      : mode === 'cached'
        ? '<span class="t-amber">[CACHED]</span>'
        : '<span class="t-dim">[OFFLINE SNAPSHOT]</span>';

  const rows = items.length
    ? items
        .map(
          (item, idx) => `
          <div class="doc-entry">
            <div class="doc-entry__head">
              <span class="doc-entry__title">
                <span class="t-amber">[n${idx + 1}]</span> ${escapeHtml(item.title)}
              </span>
            </div>
            <div class="proj-row__meta">
              <span class="${item.source === 'hn' ? 't-amber' : 't-green'}">${escapeHtml(item.origin)}</span>
              &middot; ${item.score} pts &middot; ${item.comments} comments &middot; ${escapeHtml(item.author)}
              &middot; <a class="tty-url" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">open &nearr;</a>
              ${
                item.discuss_url && item.discuss_url !== item.url
                  ? `&middot; <a class="tty-url" href="${escapeHtml(item.discuss_url)}" target="_blank" rel="noopener noreferrer">discuss &nearr;</a>`
                  : ''
              }
            </div>
          </div>`
        )
        .join('')
    : `<p class="doc-p t-dim">No feed items loaded yet. Run <span class="t-amber">news --refresh</span>.</p>`;

  return `
    <div class="doc-block" style="max-width:none;">
      <div class="doc-eyebrow">${escapeHtml(eyebrow)} &middot; ${modeTag}</div>
      <h2 class="doc-title">${escapeHtml(title)}</h2>
      ${rows}
      <div class="doc-footer">
        <span>cmds: <span class="t-amber">hn</span> &middot; <span class="t-amber">reddit</span> &middot; <span class="t-amber">ideas</span> &middot; <span class="t-amber">news --refresh</span> &middot; <span class="t-amber">welcome</span></span>
      </div>
    </div>
  `.trim();
}

/**
 * Renders the retro ASCII BBS-style Welcome Page (strictly keyboard/CLI driven).
 */
export function renderWelcomePageHtml(state, isAdmin = false) {
  const p = state.profile;
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const userLabel = isAdmin ? 'OPERATOR' : 'OBSERVER';
  const bannerHtml = renderAsciiBanner(p.publication_name);
  const headlines = getHeadlineFeeds(state);

  const newsRows = headlines
    .map((item, idx) => {
      const prefix = item.source === 'hn' ? '[HN]' : '[REDDIT]';
      const raw = `${prefix} ${item.title}`;
      const short = raw.length > 56 ? `${raw.slice(0, 53)}...` : raw;
      return `
        <div class="bbs-news__row">
          <span class="bbs-news__text">${escapeHtml(short)}</span>
          <span class="bbs-news__idx">[n${idx + 1}]</span>
        </div>`;
    })
    .join('');

  const modeLine = isAdmin
    ? `<span class="t-red t-bold">OPERATOR [RW]</span> &middot; <span class="t-amber">admin</span> &middot; <span class="t-amber">edit</span> &middot; <span class="t-amber">inbox</span> &middot; <span class="t-amber">logout</span>`
    : `<span class="t-dim">OBSERVER [RO]</span> &middot; <span class="t-amber">login</span>`;

  return `
    <section class="welcome-bbs">
      <div class="bbs-welcome-top">
        TTY1 &middot; NODE #07 &middot; ACCESS: <span class="${isAdmin ? 't-red' : 't-green'}">${userLabel}</span> &middot; ${escapeHtml(today)}
      </div>

      <div class="bbs-banner-wrap">
        <pre class="ascii-banner ascii-banner--welcome" aria-label="${escapeHtml(p.publication_name)}">${bannerHtml}</pre>
        <div class="bbs-tagline">- PROJECT ARCHIVE // INTERNAL USE ONLY -</div>
      </div>

      <div class="bbs-box-menu" aria-label="Welcome Menu">
        <div class="bbs-box-rule" aria-hidden="true">+------------------------------------------------------------------------------+</div>
        <div class="bbs-box-row">
          <span class="bbs-box-pipe" aria-hidden="true">|</span>
          <span class="bbs-box-item">1. Subject</span>
          <span class="bbs-box-pipe" aria-hidden="true">|</span>
          <span class="bbs-box-item">2. Vault</span>
          <span class="bbs-box-pipe" aria-hidden="true">|</span>
          <span class="bbs-box-item">3. Field Log</span>
          <span class="bbs-box-pipe" aria-hidden="true">|</span>
          <span class="bbs-box-item">4. Dead Drop</span>
          <span class="bbs-box-pipe" aria-hidden="true">|</span>
          <span class="bbs-box-item">5. Relay</span>
          <span class="bbs-box-pipe" aria-hidden="true">|</span>
          <span class="bbs-box-item">6. Wire</span>
          <span class="bbs-box-pipe" aria-hidden="true">|</span>
        </div>
        <div class="bbs-box-rule" aria-hidden="true">+------------------------------------------------------------------------------+</div>
      </div>

      <div class="bbs-news">
        <div class="bbs-news__label">
          <span>WIRE FEED</span>
          <span class="t-dim">HN &amp; REDDIT</span>
        </div>
        <div class="bbs-news__list">
          ${newsRows}
        </div>
      </div>

      <div class="bbs-welcome-foot">
        <span>Try <span class="t-amber">1-6</span>, <span class="t-amber">ask</span>, <span class="t-amber">scan</span>, <span class="t-amber">hack</span>, <span class="t-amber">top</span>, or <span class="t-amber">help</span></span>
        <span>${modeLine}</span>
      </div>
    </section>
  `.trim();
}

/**
 * Renders a clean, readable structured list when running `ls projects`.
 */
export function renderProjectsIndexHtml(projects, isAdmin = false) {
  const rows = projects
    .map(
      (proj, idx) => `
      <div class="proj-row">
        <div>
          <div class="proj-row__title">${escapeHtml(proj.title)}</div>
          <p class="proj-row__summary">${escapeHtml(proj.summary)}</p>
          <div class="proj-row__meta">
            ${escapeHtml(proj.category)} &middot; ${escapeHtml(proj.year)} &middot; ${escapeHtml(proj.techStack.slice(0, 4).join(', '))} &middot; &#9733; ${proj.claps}
          </div>
        </div>
        <div class="proj-row__action">
          <span class="t-amber">[p${idx + 1}]</span> <span class="t-dim">cat projects/${escapeHtml(proj.slug)}.md</span>
        </div>
      </div>`
    )
    .join('');

  return `
    <div class="doc-block" style="max-width:none;">
      <div class="doc-eyebrow">~/projects/ &middot; ${projects.length} case studies${isAdmin ? ' &middot; read/write' : ' &middot; read-only'}</div>
      <div class="proj-list">${rows}</div>
      <div class="doc-footer">
        <span>open with: <span class="t-amber">p1</span>..<span class="t-amber">p${projects.length}</span> or <span class="t-amber">cat projects/&lt;slug&gt;.md</span></span>
        <span>${isAdmin ? 'admin: <span class="t-amber">new project</span> &middot; <span class="t-amber">edit projects/&lt;slug&gt;.md</span> &middot; <span class="t-amber">rm</span>' : 'return: <span class="t-amber">welcome</span>'}</span>
      </div>
    </div>
  `.trim();
}

function formatAboutHtml(p, isAdmin = false) {
  return `
    <div class="doc-block">
      <div class="doc-eyebrow">~/about.txt</div>
      <h2 class="doc-title">${escapeHtml(p.owner_name)}</h2>
      <p class="doc-subtitle">${escapeHtml(p.role_title)}</p>
      <div class="doc-meta">
        <span>${escapeHtml(p.location)}</span>
        <span>${escapeHtml(p.availability)}</span>
        <span>${escapeHtml(p.price_label)}</span>
      </div>
      <p class="doc-p"><strong class="t-white">${escapeHtml(p.hero_headline)}</strong> ${escapeHtml(p.hero_deck)}</p>
      <p class="doc-p">${escapeHtml(p.bio_lead)}</p>
      <p class="doc-p">${escapeHtml(p.bio_body)}</p>
      <div class="doc-footer">
        <span>next: <span class="t-amber">ls projects</span> &middot; <span class="t-amber">cat experience.log</span> &middot; <span class="t-amber">welcome</span></span>
        ${isAdmin ? `<span>admin: <span class="t-amber">edit about</span></span>` : ''}
      </div>
    </div>
  `.trim();
}

function formatExperienceHtml(experience, isAdmin = false) {
  const rows = experience
    .map(
      (e) => `
      <div class="doc-entry">
        <div class="doc-entry__head">
          <span class="doc-entry__title">${escapeHtml(e.role)} <span class="doc-entry__sub">&mdash; ${escapeHtml(e.organization)}</span></span>
          <span class="doc-entry__meta">${escapeHtml(e.period)}</span>
        </div>
        <p class="doc-p" style="margin-bottom:4px;">${escapeHtml(e.highlights)}</p>
        <div class="t-dim" style="font-family:var(--font-mono); font-size:11.5px;">${escapeHtml(e.location)}</div>
      </div>`
    )
    .join('');

  return `
    <div class="doc-block">
      <div class="doc-eyebrow">~/experience.log</div>
      <h2 class="doc-title">Chronology</h2>
      ${rows}
      <div class="doc-footer">
        <span>next: <span class="t-amber">cat skills.conf</span> &middot; <span class="t-amber">ls projects</span> &middot; <span class="t-amber">welcome</span></span>
        ${isAdmin ? `<span>admin: <span class="t-amber">edit experience</span></span>` : ''}
      </div>
    </div>
  `.trim();
}

function formatSkillsHtml() {
  const groups = [
    ['Machine Learning & AI', 'LightGBM, Computer Vision, Reinforcement Learning (AWS DeepRacer), Exploratory Data Analysis, Feature Engineering, Stratified K-Fold CV'],
    ['Cloud & Linux Systems', 'AWS Certified Machine Learning – Specialty, AWS Certified AI Practitioner, GCP Compute Engine, Linux CLI, Docker Compose, Caddy TLS'],
    ['Data Analysis & Storytelling', 'Python, Pandas, SQL, SQLite WAL, Stakeholder Dashboards (TELUS Digital AI), Matilda Data-Viz Top 15, Google Data Analytics'],
    ['Software, Mobile & Robotics', 'Node.js, iOS App Store Development, Autonomous Navigation & Simulation (Monash Honours AI Stream + Project 985 CSU)'],
    ['Certifications & Languages', 'IBM AI Engineering Specialization (github.com/jackren0000/IBM-AI-Engineering-Specialization) · English (IELTS 8.0) & Mandarin (Native)']
  ];
  const rows = groups
    .map(
      ([k, v]) => `
      <div class="doc-entry">
        <div class="doc-entry__head">
          <span class="doc-entry__title" style="font-size:17px;">${k}</span>
        </div>
        <p class="doc-p" style="margin:0;">${v}</p>
      </div>`
    )
    .join('');

  return `
    <div class="doc-block">
      <div class="doc-eyebrow">~/skills.conf</div>
      <h2 class="doc-title">Capabilities</h2>
      ${rows}
      <div class="doc-footer">
        <span>return: <span class="t-amber">welcome</span> &middot; <span class="t-amber">ls projects</span></span>
      </div>
    </div>
  `.trim();
}

function formatContactHtml(p) {
  const links = [
    `<tr><td class="dir-table__path">Email</td><td class="dir-table__desc"><a class="tty-url" href="mailto:${escapeHtml(p.email)}">${escapeHtml(p.email)}</a></td></tr>`
  ];
  if (p.github_url) {
    links.push(`<tr><td class="dir-table__path">GitHub</td><td class="dir-table__desc"><a class="tty-url" href="${escapeHtml(p.github_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(p.github_url)}</a></td></tr>`);
  }
  if (p.linkedin_url) {
    links.push(`<tr><td class="dir-table__path">LinkedIn</td><td class="dir-table__desc"><a class="tty-url" href="${escapeHtml(p.linkedin_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(p.linkedin_url)}</a></td></tr>`);
  }
  if (p.twitter_url) {
    links.push(`<tr><td class="dir-table__path">Twitter / X</td><td class="dir-table__desc"><a class="tty-url" href="${escapeHtml(p.twitter_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(p.twitter_url)}</a></td></tr>`);
  }

  return `
    <div class="doc-block">
      <div class="doc-eyebrow">~/contact.txt</div>
      <h2 class="doc-title">Get in Touch</h2>
      <p class="doc-p">Type <span class="t-amber">mail</span> at the prompt to send a private message directly to the SQLite inbox.</p>
      <table class="dir-table"><tbody>${links.join('')}</tbody></table>
      <div class="doc-footer">
        <span>commands: <span class="t-amber">mail</span> &middot; <span class="t-amber">cat guestbook.log</span> &middot; <span class="t-amber">welcome</span></span>
      </div>
    </div>
  `.trim();
}

function formatGuestbookHtml(entries) {
  const items = entries.length
    ? entries
        .map(
          (g) => `
          <div class="doc-entry">
            <p class="doc-p" style="font-style:italic; margin-bottom:6px;">&ldquo;${escapeHtml(g.message)}&rdquo;</p>
            <div class="t-dim" style="font-family:var(--font-mono); font-size:11.5px;">
              #${g.id} &mdash; ${escapeHtml(g.author_name)}, ${escapeHtml(g.author_city)} &middot; ${escapeHtml(formatDateShort(g.created_at))}
            </div>
          </div>`
        )
        .join('')
    : `<p class="doc-p t-dim">No visitor notes yet.</p>`;

  return `
    <div class="doc-block">
      <div class="doc-eyebrow">~/guestbook.log &middot; ${entries.length} entries</div>
      <h2 class="doc-title">Visitor Ledger</h2>
      ${items}
      <div class="doc-footer">
        <span>type <span class="t-amber">sign</span> to add a note &middot; <span class="t-amber">welcome</span></span>
      </div>
    </div>
  `.trim();
}

function formatManifestHtml(vaultUnlocked) {
  return `
    <div class="doc-block">
      <div class="doc-eyebrow">~/.manifest &middot; INTERNAL NODE #07</div>
      <h2 class="doc-title">Unlisted Archive Manifest</h2>
      <div class="doc-meta">
        <span>STATUS: QUIET OPERATION</span>
        <span>VAULT: ${vaultUnlocked ? 'UNLOCKED (prototype-00.md)' : 'SEALED'}</span>
      </div>
      <p class="doc-p">Not all files live inside <span class="t-amber">/home/guest</span>. System directories exist at <span class="t-amber">/etc/folio/lab.cfg</span> and <span class="t-amber">/var/log/signals.log</span>.</p>
      <p class="doc-p"><span class="t-dim">ROT13 FRAGMENT:</span> <span class="t-white">haybpx 1976</span> <span class="t-dim">(run <span class="t-amber">decode "haybpx 1976"</span>)</span></p>
      <table class="dir-table">
        <tbody>
          <tr><td class="dir-table__path t-amber">scan</td><td class="dir-table__desc">Sweep local filesystem &amp; active daemons</td></tr>
          <tr><td class="dir-table__path t-amber">decode &lt;text&gt;</td><td class="dir-table__desc">ROT13 cipher decoder</td></tr>
          <tr><td class="dir-table__path t-amber">unlock &lt;key&gt;</td><td class="dir-table__desc">Unseal hidden prototype-00.md in ~/projects/</td></tr>
          <tr><td class="dir-table__path t-amber">cat .sysop</td><td class="dir-table__desc">Operator clearance (login)</td></tr>
        </tbody>
      </table>
    </div>
  `.trim();
}

function formatProjectPlain(proj) {
  return [
    `${proj.title} — ${proj.subtitle}`,
    `${proj.category} · ${proj.year} · ${proj.role}`,
    `Stack: ${proj.techStack.join(', ')}`,
    `Stars: ${proj.claps}`,
    '',
    proj.story,
    '',
    `"${proj.pullQuote}"`
  ].join('\n');
}

function formatProjectHtml(proj, isAdmin = false) {
  const plate = renderRetroPlate({
    motif: proj.motif,
    palette: proj.palette,
    label: `${proj.pageNum} · ${proj.slug}.md`
  });

  const paragraphs = proj.story
    .split(/\n\s*\n/)
    .map((para) => para.trim())
    .filter(Boolean)
    .map((para) => `<p class="doc-p">${escapeHtml(para)}</p>`)
    .join('');

  const links = [];
  if (proj.liveUrl) {
    links.push(`<a class="tty-url" href="${escapeHtml(proj.liveUrl)}" target="_blank" rel="noopener noreferrer">live site &nearr;</a>`);
  }
  if (proj.repoUrl) {
    links.push(`<a class="tty-url" href="${escapeHtml(proj.repoUrl)}" target="_blank" rel="noopener noreferrer">source code &nearr;</a>`);
  }

  return `
    <div class="doc-block">
      <div class="doc-eyebrow">~/projects/${escapeHtml(proj.slug)}.md &middot; &#9733; ${proj.claps}</div>
      ${plate}
      <h2 class="doc-title">${escapeHtml(proj.title)}</h2>
      <p class="doc-subtitle">${escapeHtml(proj.subtitle)}</p>
      <div class="doc-meta">
        <span>${escapeHtml(proj.category)}</span>
        <span>${escapeHtml(proj.year)}</span>
        <span>${escapeHtml(proj.client)}</span>
        <span>${escapeHtml(proj.role)}</span>
      </div>
      ${paragraphs}
      <blockquote class="doc-quote">&ldquo;${escapeHtml(proj.pullQuote)}&rdquo;</blockquote>
      <div class="tag-row">
        ${proj.techStack.map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`).join('')}
      </div>
      <div class="doc-footer">
        <span>cmd: <span class="t-amber">star ${escapeHtml(proj.slug)}</span> &middot; <span class="t-amber">ls projects</span> &middot; <span class="t-amber">welcome</span>${isAdmin ? ` &middot; <span class="t-amber">edit projects/${escapeHtml(proj.slug)}.md</span>` : ''}</span>
        ${links.length ? `<span class="doc-footer__group">${links.join('')}</span>` : ''}
      </div>
    </div>
  `.trim();
}
