import { renderAsciiBanner, renderRetroPlate } from './art.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDate(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
}

export function renderProfile(profile, stats) {
  document.title = `${profile.publication_name} — ${profile.owner_name}`;
  document.getElementById('ascii-banner').innerHTML = renderAsciiBanner(profile.publication_name);
  document.getElementById('footer-pub-name').textContent = profile.publication_name;
  document.getElementById('status-bar-brand').textContent = `${profile.publication_name} BBS TUNNEL`;
  document.getElementById('issue-label').textContent = profile.issue_label;
  document.getElementById('price-label').textContent = profile.price_label;
  document.getElementById('availability-label').textContent = profile.availability;
  document.getElementById('masthead-owner').textContent = profile.owner_name;
  document.getElementById('masthead-location').textContent = profile.location;

  document.getElementById('hero-kicker').textContent = profile.hero_kicker;
  document.getElementById('hero-headline').textContent = profile.hero_headline;
  document.getElementById('hero-deck').textContent = profile.hero_deck;
  document.getElementById('cover-role-caption').textContent = profile.role_title;

  document.getElementById('bio-lead').textContent = profile.bio_lead;
  document.getElementById('bio-body').textContent = profile.bio_body;

  document.getElementById('stat-views').textContent = Number(stats.views).toLocaleString();
  document.getElementById('stat-projects').textContent = String(stats.projectCount);
  document.getElementById('stat-claps').textContent = Number(stats.totalClaps).toLocaleString();
  document.getElementById('stat-guestbook').textContent = String(stats.guestbookCount);

  const links = [];
  if (profile.email) {
    links.push(`<a class="term-btn term-btn--small" href="mailto:${escapeHtml(profile.email)}">[ EMAIL ]</a>`);
  }
  if (profile.github_url) {
    links.push(`<a class="term-btn term-btn--small" href="${escapeHtml(profile.github_url)}" target="_blank" rel="noopener noreferrer">[ GITHUB &nearr; ]</a>`);
  }
  if (profile.linkedin_url) {
    links.push(`<a class="term-btn term-btn--small" href="${escapeHtml(profile.linkedin_url)}" target="_blank" rel="noopener noreferrer">[ LINKEDIN &nearr; ]</a>`);
  }
  if (profile.twitter_url) {
    links.push(`<a class="term-btn term-btn--small" href="${escapeHtml(profile.twitter_url)}" target="_blank" rel="noopener noreferrer">[ X / TWITTER &nearr; ]</a>`);
  }
  document.getElementById('social-links').innerHTML = links.join('');
}

export function renderBulletin(projects) {
  const container = document.getElementById('bulletin-list');
  if (!container) return;

  container.innerHTML = projects
    .slice(0, 4)
    .map((p, idx) => {
      const headline = `${p.title} — ${p.subtitle}`;
      const truncated = headline.length > 56 ? `${headline.slice(0, 53)}...` : headline;
      return `
        <button type="button" class="bulletin-item" data-open-project="${p.id}">
          <span class="bulletin-item__text">${escapeHtml(truncated)}</span>
          <span class="bulletin-item__idx">[${idx + 1}]</span>
        </button>
      `;
    })
    .join('');
}

export function renderFilters(projects, activeCategory) {
  const categories = ['ALL', ...new Set(projects.map((p) => p.category))];
  const container = document.getElementById('category-filters');
  container.innerHTML = categories
    .map(
      (cat) => `
      <button
        type="button"
        class="filter-tab ${cat === activeCategory ? 'is-active' : ''}"
        data-category="${escapeHtml(cat)}"
        role="tab"
        aria-selected="${cat === activeCategory ? 'true' : 'false'}"
      >
        [${escapeHtml(cat)}]
      </button>
    `
    )
    .join('');
}

export function renderProjects(projects, activeCategory, clappedIds) {
  const grid = document.getElementById('projects-grid');
  const filtered =
    activeCategory === 'ALL'
      ? projects
      : projects.filter((p) => p.category === activeCategory);

  if (filtered.length === 0) {
    grid.innerHTML = `<p class="ansi-dim">0 files matched filter.</p>`;
    return;
  }

  grid.innerHTML = filtered
    .map((project, index) => {
      const isLead = index === 0 && project.featured && activeCategory === 'ALL';
      const clapped = clappedIds.has(project.id);
      return `
        <article class="project-card ${isLead ? 'project-card--featured' : ''}" data-project-id="${project.id}">
          <div class="project-card__art" data-open-project="${project.id}">
            ${renderRetroPlate({
              motif: project.motif,
              palette: project.palette,
              label: `${project.pageNum} // ${project.category}`
            })}
          </div>
          <div class="project-card__body">
            <div class="project-card__meta">
              <span>[${index + 1}] ${escapeHtml(project.category.toUpperCase())} // ${escapeHtml(project.year)}</span>
              <span>${escapeHtml(project.pageNum)}</span>
            </div>
            <h3 class="project-card__title" data-open-project="${project.id}">${escapeHtml(project.title)}</h3>
            <p class="project-card__subtitle">&gt; ${escapeHtml(project.subtitle)}</p>
            <p class="project-card__summary">${escapeHtml(project.summary)}</p>
            <div class="tech-pills">
              ${project.techStack.map((t) => `<span class="tech-pill">${escapeHtml(t)}</span>`).join('')}
            </div>
            <div class="project-card__footer">
              <button type="button" class="term-btn term-btn--small" data-open-project="${project.id}">
                [ CAT SPREAD &rarr; ]
              </button>
              <button
                type="button"
                class="clap-btn ${clapped ? 'is-clapped' : ''}"
                data-clap-project="${project.id}"
                title="Star / clip this build"
              >
                &#9733; <span class="clap-count">${project.claps}</span>
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

export function renderExperience(experience) {
  const list = document.getElementById('experience-list');
  list.innerHTML = experience
    .map(
      (item) => `
      <div class="cron-row">
        <div class="cron-period">${escapeHtml(item.period)}</div>
        <div>
          <h3 class="cron-role">
            ${escapeHtml(item.role)} <span class="cron-org">@ ${escapeHtml(item.organization)}</span>
          </h3>
          <p class="cron-highlights">${escapeHtml(item.highlights)}</p>
        </div>
        <div class="cron-loc">${escapeHtml(item.location)}</div>
      </div>
    `
    )
    .join('');
}

export function renderGuestbook(entries) {
  const list = document.getElementById('guestbook-list');
  if (!entries.length) {
    list.innerHTML = `<p class="term-note">No BBS wall entries yet — be the first to sign.</p>`;
    return;
  }

  list.innerHTML = entries
    .map(
      (entry) => `
      <article class="letter-item">
        <p class="letter-item__body">&gt; &ldquo;${escapeHtml(entry.message)}&rdquo;</p>
        <div class="letter-item__sig">
          <span>-- ${escapeHtml(entry.author_name)} @ ${escapeHtml(entry.author_city)}</span>
          <span>${escapeHtml(formatDate(entry.created_at))}</span>
        </div>
      </article>
    `
    )
    .join('');
}

export function renderArticleModal(project, clappedIds) {
  const folio = document.getElementById('article-modal-folio');
  const body = document.getElementById('article-modal-body');
  folio.textContent = `CAT /PROJECTS/${project.slug.toUpperCase()}.TXT (${project.pageNum})`;

  const paragraphs = project.story
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const clapped = clappedIds.has(project.id);

  body.innerHTML = `
    <div class="article-hero">
      ${renderRetroPlate({
        motif: project.motif,
        palette: project.palette,
        label: `${project.pageNum} // ${project.title}`
      })}
    </div>
    <h2 class="article-title" id="article-modal-title">${escapeHtml(project.title)}</h2>
    <p class="article-subtitle">&gt; ${escapeHtml(project.subtitle)}</p>

    <div class="article-colophon">
      <div><strong>CLIENT / EDITION</strong>${escapeHtml(project.client)}</div>
      <div><strong>ROLE</strong>${escapeHtml(project.role)}</div>
      <div><strong>YEAR</strong>${escapeHtml(project.year)}</div>
      <div><strong>CATEGORY</strong>${escapeHtml(project.category)}</div>
    </div>

    <div class="article-body">
      ${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
    </div>

    <blockquote class="pull-quote">&gt; &ldquo;${escapeHtml(project.pullQuote)}&rdquo;</blockquote>

    <div class="tech-pills">
      ${project.techStack.map((t) => `<span class="tech-pill">${escapeHtml(t)}</span>`).join('')}
    </div>

    <div class="article-actions">
      <div style="display:flex; gap:10px; flex-wrap:wrap;">
        ${
          project.liveUrl
            ? `<a href="${escapeHtml(project.liveUrl)}" target="_blank" rel="noopener noreferrer" class="term-btn term-btn--primary term-btn--small">[ LAUNCH LIVE &nearr; ]</a>`
            : ''
        }
        ${
          project.repoUrl
            ? `<a href="${escapeHtml(project.repoUrl)}" target="_blank" rel="noopener noreferrer" class="term-btn term-btn--small">[ VIEW SOURCE &nearr; ]</a>`
            : ''
        }
      </div>
      <button type="button" class="clap-btn ${clapped ? 'is-clapped' : ''}" data-clap-project="${project.id}">
        &#9733; CLIP BUILD (<span class="clap-count">${project.claps}</span>)
      </button>
    </div>
  `;
}
