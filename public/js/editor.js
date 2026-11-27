import { api } from './api.js?v=16';
import { escapeHtml, formatDateShort as formatDate } from './fs.js?v=16';

export function createEditorialDesk({ getState, onDataChanged, onAuthChange, showToast }) {
  const modal = document.getElementById('editor-modal');
  const body = document.getElementById('editor-modal-body');
  const logoutBtn = document.getElementById('editor-logout-btn');

  let authenticated = false;
  let activeTab = 'profile';
  let editingProjectId = null;
  let editingExpId = null;
  let inquiries = [];

  async function open(initialTab = null, projectId = null) {
    modal.hidden = false;
    if (initialTab) activeTab = initialTab;
    editingProjectId = projectId;
    editingExpId = null;

    try {
      const status = await api.authStatus();
      authenticated = status.authenticated;
    } catch {
      authenticated = false;
    }
    logoutBtn.hidden = !authenticated;
    if (authenticated) {
      await loadInquiries();
    }
    render();
  }

  function close() {
    modal.hidden = true;
    editingProjectId = null;
    editingExpId = null;
  }

  async function loadInquiries() {
    try {
      const res = await api.listInquiries();
      inquiries = res.inquiries || [];
    } catch {
      inquiries = [];
    }
  }

  logoutBtn.addEventListener('click', async () => {
    await api.logout();
    authenticated = false;
    logoutBtn.hidden = true;
    onAuthChange?.(false);
    showToast('Switched back to guest (read-only) mode.');
    render();
  });

  function render() {
    if (!authenticated) {
      const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
      body.innerHTML = `
        <div class="cms-login-box">
          <div class="term-box__title">Admin Login</div>
          <p class="term-note">
            Sign in to switch from guest (read-only) mode to admin mode and edit your profile, projects, experience, inbox, and guestbook.
          </p>
          <form id="cms-login-form" class="term-form">
            <label class="field">
              <span>ADMIN PASSWORD</span>
              <input type="password" name="password" placeholder="Enter password..." required autofocus />
            </label>
            <div class="form-footer">
              <button type="submit" class="term-btn term-btn--primary">Sign In</button>
              <span class="form-status is-error" id="cms-login-error"></span>
            </div>
          </form>
          ${
            isLocal
              ? `<p class="cms-hint">Local dev password: <strong>pressroom76</strong> (set ADMIN_PASSWORD in .env on GCP).</p>`
              : ''
          }
        </div>
      `;

      document.getElementById('cms-login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const password = new FormData(e.target).get('password');
        const errEl = document.getElementById('cms-login-error');
        errEl.textContent = '';
        try {
          await api.login(password);
          authenticated = true;
          logoutBtn.hidden = false;
          onAuthChange?.(true);
          await loadInquiries();
          showToast('Signed in — admin mode active.');
          render();
        } catch (err) {
          errEl.textContent = err.message;
        }
      });
      return;
    }

    const unreadCount = inquiries.filter((i) => !i.is_read).length;

    body.innerHTML = `
      <div class="cms-tabs">
        <button type="button" class="filter-tab ${activeTab === 'profile' ? 'is-active' : ''}" data-cms-tab="profile">
          Profile &amp; About
        </button>
        <button type="button" class="filter-tab ${activeTab === 'projects' ? 'is-active' : ''}" data-cms-tab="projects">
          Projects (${getState().projects.length})
        </button>
        <button type="button" class="filter-tab ${activeTab === 'experience' ? 'is-active' : ''}" data-cms-tab="experience">
          Experience (${getState().experience.length})
        </button>
        <button type="button" class="filter-tab ${activeTab === 'inquiries' ? 'is-active' : ''}" data-cms-tab="inquiries">
          Inbox ${unreadCount ? `(${unreadCount} new)` : `(${inquiries.length})`}
        </button>
        <button type="button" class="filter-tab ${activeTab === 'guestbook' ? 'is-active' : ''}" data-cms-tab="guestbook">
          Guestbook (${getState().guestbook.length})
        </button>
      </div>
      <div id="cms-tab-content"></div>
    `;

    body.querySelectorAll('[data-cms-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.cmsTab;
        editingProjectId = null;
        editingExpId = null;
        render();
      });
    });

    const content = document.getElementById('cms-tab-content');
    if (activeTab === 'profile') renderProfileTab(content);
    else if (activeTab === 'projects') renderProjectsTab(content);
    else if (activeTab === 'experience') renderExperienceTab(content);
    else if (activeTab === 'inquiries') renderInquiriesTab(content);
    else if (activeTab === 'guestbook') renderGuestbookTab(content);
  }

  function renderProfileTab(container) {
    const p = getState().profile;
    container.innerHTML = `
      <form id="cms-profile-form" class="term-form">
        <div class="form-row">
          <label class="field">
            <span>SITE / PUBLICATION NAME</span>
            <input name="publication_name" value="${escapeHtml(p.publication_name)}" required />
          </label>
          <label class="field">
            <span>YOUR NAME</span>
            <input name="owner_name" value="${escapeHtml(p.owner_name)}" required />
          </label>
        </div>
        <div class="form-row">
          <label class="field">
            <span>ROLE TITLE</span>
            <input name="role_title" value="${escapeHtml(p.role_title)}" required />
          </label>
          <label class="field">
            <span>LOCATION</span>
            <input name="location" value="${escapeHtml(p.location)}" required />
          </label>
        </div>
        <div class="form-row">
          <label class="field">
            <span>AVAILABILITY STATUS</span>
            <input name="availability" value="${escapeHtml(p.availability)}" required />
          </label>
          <label class="field">
            <span>HOST / EDITION LABEL</span>
            <input name="price_label" value="${escapeHtml(p.price_label)}" required />
          </label>
        </div>
        <input type="hidden" name="issue_label" value="${escapeHtml(p.issue_label)}" />
        <input type="hidden" name="hero_kicker" value="${escapeHtml(p.hero_kicker)}" />
        <label class="field">
          <span>WELCOME HEADLINE</span>
          <input name="hero_headline" value="${escapeHtml(p.hero_headline)}" required />
        </label>
        <label class="field">
          <span>WELCOME INTRO</span>
          <textarea name="hero_deck" rows="2" required>${escapeHtml(p.hero_deck)}</textarea>
        </label>
        <label class="field">
          <span>ABOUT PARAGRAPH 1</span>
          <textarea name="bio_lead" rows="3" required>${escapeHtml(p.bio_lead)}</textarea>
        </label>
        <label class="field">
          <span>ABOUT PARAGRAPH 2</span>
          <textarea name="bio_body" rows="3" required>${escapeHtml(p.bio_body)}</textarea>
        </label>
        <div class="form-row">
          <label class="field">
            <span>EMAIL</span>
            <input name="email" type="email" value="${escapeHtml(p.email)}" required />
          </label>
          <label class="field">
            <span>GITHUB URL</span>
            <input name="github_url" type="url" value="${escapeHtml(p.github_url)}" />
          </label>
        </div>
        <div class="form-row">
          <label class="field">
            <span>LINKEDIN URL</span>
            <input name="linkedin_url" type="url" value="${escapeHtml(p.linkedin_url)}" />
          </label>
          <label class="field">
            <span>TWITTER / X URL</span>
            <input name="twitter_url" type="url" value="${escapeHtml(p.twitter_url)}" />
          </label>
        </div>
        <div class="form-footer">
          <button type="submit" class="term-btn term-btn--primary">Save Profile</button>
          <span class="form-status is-error" id="cms-profile-error"></span>
        </div>
      </form>
    `;

    container.querySelector('#cms-profile-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      const errEl = document.getElementById('cms-profile-error');
      errEl.textContent = '';
      try {
        await api.updateProfile(payload);
        await onDataChanged();
        showToast('Profile saved to SQLite.');
      } catch (err) {
        errEl.textContent = err.message;
      }
    });
  }

  function renderProjectsTab(container) {
    const { projects } = getState();
    const editing = projects.find((p) => p.id === editingProjectId) || null;

    container.innerHTML = `
      <div class="cms-panel-grid">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <span class="ansi-amber">Projects</span>
            ${editing ? `<button type="button" class="term-btn term-btn--small" id="cms-new-project-btn">+ New</button>` : ''}
          </div>
          <div class="cms-list">
            ${projects
              .map(
                (p) => `
              <div class="cms-item">
                <div class="ansi-dim" style="font-size:11px;">${escapeHtml(p.category)} &middot; ${escapeHtml(p.year)}</div>
                <div class="ansi-white" style="font-weight:600; margin-top:2px;">${escapeHtml(p.title)}</div>
                <div class="cms-item__actions">
                  <button type="button" class="term-btn term-btn--small" data-edit-project="${p.id}">Edit</button>
                  <button type="button" class="term-btn term-btn--danger term-btn--small" data-delete-project="${p.id}">Delete</button>
                </div>
              </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="cms-item">
          <div class="term-box__title">${editing ? `Edit: ${escapeHtml(editing.title)}` : 'New Project'}</div>
          <form id="cms-project-form" class="term-form">
            <div class="form-row">
              <label class="field">
                <span>TITLE</span>
                <input name="title" value="${escapeHtml(editing?.title || '')}" required />
              </label>
              <label class="field">
                <span>YEAR</span>
                <input name="year" value="${escapeHtml(editing?.year || '2026')}" required />
              </label>
            </div>
            <label class="field">
              <span>SUBTITLE</span>
              <input name="subtitle" value="${escapeHtml(editing?.subtitle || '')}" required />
            </label>
            <div class="form-row">
              <label class="field">
                <span>CATEGORY</span>
                <input name="category" value="${escapeHtml(editing?.category || 'Web Systems')}" required />
              </label>
              <label class="field">
                <span>ROLE</span>
                <input name="role" value="${escapeHtml(editing?.role || 'Full-Stack Engineer')}" required />
              </label>
            </div>
            <div class="form-row">
              <label class="field">
                <span>CLIENT / CONTEXT</span>
                <input name="client" value="${escapeHtml(editing?.client || 'Independent')}" required />
              </label>
              <label class="field">
                <span>ASCII MOTIF</span>
                <select name="motif">
                  ${['sunburst', 'rings', 'waves', 'arch', 'checker', 'stripes']
                    .map((m) => `<option value="${m}" ${editing?.motif === m ? 'selected' : ''}>${m}</option>`)
                    .join('')}
                </select>
              </label>
            </div>
            <input type="hidden" name="pageNum" value="${escapeHtml(editing?.pageNum || 'P. 40')}" />
            <input type="hidden" name="palette" value="${escapeHtml(editing?.palette || 'terracotta')}" />
            <label class="field">
              <span>TECH STACK (COMMA SEPARATED)</span>
              <input name="techStack" value="${escapeHtml((editing?.techStack || []).join(', '))}" placeholder="Node.js, SQLite, Docker, GCP" />
            </label>
            <label class="field">
              <span>SHORT SUMMARY</span>
              <textarea name="summary" rows="2" required>${escapeHtml(editing?.summary || '')}</textarea>
            </label>
            <label class="field">
              <span>CASE STUDY (BLANK LINE BETWEEN PARAGRAPHS)</span>
              <textarea name="story" rows="4" required>${escapeHtml(editing?.story || '')}</textarea>
            </label>
            <label class="field">
              <span>HIGHLIGHT QUOTE</span>
              <input name="pullQuote" value="${escapeHtml(editing?.pullQuote || '')}" />
            </label>
            <div class="form-row">
              <label class="field">
                <span>LIVE URL</span>
                <input name="liveUrl" type="url" value="${escapeHtml(editing?.liveUrl || '')}" placeholder="https://..." />
              </label>
              <label class="field">
                <span>REPO URL</span>
                <input name="repoUrl" type="url" value="${escapeHtml(editing?.repoUrl || '')}" placeholder="https://github.com/..." />
              </label>
            </div>
            <div class="form-footer">
              <button type="submit" class="term-btn term-btn--primary">${editing ? 'Save Project' : 'Publish Project'}</button>
              <span class="form-status is-error" id="cms-project-error"></span>
            </div>
          </form>
        </div>
      </div>
    `;

    container.querySelector('#cms-new-project-btn')?.addEventListener('click', () => {
      editingProjectId = null;
      render();
    });

    container.querySelectorAll('[data-edit-project]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingProjectId = Number(btn.dataset.editProject);
        render();
      });
    });

    container.querySelectorAll('[data-delete-project]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.deleteProject);
        if (!confirm('Delete this project?')) return;
        try {
          await api.deleteProject(id);
          if (editingProjectId === id) editingProjectId = null;
          await onDataChanged();
          showToast('Project deleted.');
          render();
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    container.querySelector('#cms-project-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      const errEl = document.getElementById('cms-project-error');
      errEl.textContent = '';

      try {
        if (editing) {
          await api.updateProject(editing.id, payload);
          showToast('Project updated.');
        } else {
          await api.createProject(payload);
          showToast('Project published.');
        }
        editingProjectId = null;
        await onDataChanged();
        render();
      } catch (err) {
        errEl.textContent = err.message;
      }
    });
  }

  function renderExperienceTab(container) {
    const { experience } = getState();
    const editing = experience.find((e) => e.id === editingExpId) || null;

    container.innerHTML = `
      <div class="cms-panel-grid">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <span class="ansi-amber">Chronology</span>
            ${editing ? `<button type="button" class="term-btn term-btn--small" id="cms-new-exp-btn">+ New</button>` : ''}
          </div>
          <div class="cms-list">
            ${experience
              .map(
                (item) => `
              <div class="cms-item">
                <div class="ansi-amber" style="font-size:11px;">${escapeHtml(item.period)}</div>
                <div class="ansi-white" style="font-weight:600; margin-top:2px;">${escapeHtml(item.role)} &mdash; ${escapeHtml(item.organization)}</div>
                <div class="cms-item__actions">
                  <button type="button" class="term-btn term-btn--small" data-edit-exp="${item.id}">Edit</button>
                  <button type="button" class="term-btn term-btn--danger term-btn--small" data-delete-exp="${item.id}">Delete</button>
                </div>
              </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="cms-item">
          <div class="term-box__title">${editing ? `Edit Role` : 'Add Experience Entry'}</div>
          <form id="cms-exp-form" class="term-form">
            <div class="form-row">
              <label class="field">
                <span>PERIOD</span>
                <input name="period" value="${escapeHtml(editing?.period || '')}" placeholder="2024 — PRESENT" required />
              </label>
              <label class="field">
                <span>LOCATION</span>
                <input name="location" value="${escapeHtml(editing?.location || '')}" placeholder="Melbourne / Remote" required />
              </label>
            </div>
            <label class="field">
              <span>ROLE TITLE</span>
              <input name="role" value="${escapeHtml(editing?.role || '')}" required />
            </label>
            <label class="field">
              <span>ORGANIZATION</span>
              <input name="organization" value="${escapeHtml(editing?.organization || '')}" required />
            </label>
            <label class="field">
              <span>HIGHLIGHTS</span>
              <textarea name="highlights" rows="3" required>${escapeHtml(editing?.highlights || '')}</textarea>
            </label>
            <div class="form-footer">
              <button type="submit" class="term-btn term-btn--primary">${editing ? 'Save Entry' : 'Add Entry'}</button>
              <span class="form-status is-error" id="cms-exp-error"></span>
            </div>
          </form>
        </div>
      </div>
    `;

    container.querySelector('#cms-new-exp-btn')?.addEventListener('click', () => {
      editingExpId = null;
      render();
    });

    container.querySelectorAll('[data-edit-exp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingExpId = Number(btn.dataset.editExp);
        render();
      });
    });

    container.querySelectorAll('[data-delete-exp]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.deleteExp);
        if (!confirm('Remove this experience entry?')) return;
        await api.deleteExperience(id);
        if (editingExpId === id) editingExpId = null;
        await onDataChanged();
        showToast('Experience entry removed.');
        render();
      });
    });

    container.querySelector('#cms-exp-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      const errEl = document.getElementById('cms-exp-error');
      errEl.textContent = '';
      try {
        if (editing) {
          await api.updateExperience(editing.id, payload);
          showToast('Experience updated.');
        } else {
          await api.createExperience(payload);
          showToast('Experience added.');
        }
        editingExpId = null;
        await onDataChanged();
        render();
      } catch (err) {
        errEl.textContent = err.message;
      }
    });
  }

  function renderInquiriesTab(container) {
    if (!inquiries.length) {
      container.innerHTML = `<p class="term-note">No messages in the private inbox.</p>`;
      return;
    }

    container.innerHTML = `
      <div class="cms-list">
        ${inquiries
          .map(
            (inq) => `
          <div class="cms-item">
            <div class="ansi-amber" style="font-size:11px;">
              ${inq.is_read ? 'READ' : 'UNREAD'} &middot; ${escapeHtml(inq.budget)} &middot; ${escapeHtml(formatDate(inq.created_at))}
            </div>
            <div class="ansi-white" style="font-weight:600; margin:4px 0;">${escapeHtml(inq.subject)}</div>
            <div class="ansi-dim" style="font-size:12px;">${escapeHtml(inq.sender_name)} &lt;${escapeHtml(inq.sender_email)}&gt;</div>
            <p style="margin:8px 0 0; font-size:13px;">${escapeHtml(inq.message)}</p>
            <div class="cms-item__actions">
              <button type="button" class="term-btn term-btn--small" data-toggle-inq="${inq.id}" data-read="${inq.is_read ? '0' : '1'}">
                Mark ${inq.is_read ? 'Unread' : 'Read'}
              </button>
              <a href="mailto:${escapeHtml(inq.sender_email)}?subject=Re:%20${encodeURIComponent(inq.subject)}" class="term-btn term-btn--primary term-btn--small">
                Reply
              </a>
              <button type="button" class="term-btn term-btn--danger term-btn--small" data-delete-inq="${inq.id}">Delete</button>
            </div>
          </div>`
          )
          .join('')}
      </div>
    `;

    container.querySelectorAll('[data-toggle-inq]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api.markInquiry(Number(btn.dataset.toggleInq), btn.dataset.read === '1');
        await loadInquiries();
        render();
      });
    });

    container.querySelectorAll('[data-delete-inq]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api.deleteInquiry(Number(btn.dataset.deleteInq));
        await loadInquiries();
        showToast('Message deleted.');
        render();
      });
    });
  }

  function renderGuestbookTab(container) {
    const entries = getState().guestbook;
    if (!entries.length) {
      container.innerHTML = `<p class="term-note">No guestbook notes yet.</p>`;
      return;
    }

    container.innerHTML = `
      <div class="cms-list">
        ${entries
          .map(
            (g) => `
          <div class="cms-item">
            <p style="margin:0 0 6px;">&ldquo;${escapeHtml(g.message)}&rdquo;</p>
            <div class="cms-item__top">
              <span class="ansi-dim" style="font-size:11.5px;">${escapeHtml(g.author_name)}, ${escapeHtml(g.author_city)} &middot; ${escapeHtml(formatDate(g.created_at))}</span>
              <button type="button" class="term-btn term-btn--danger term-btn--small" data-delete-gb="${g.id}">Remove</button>
            </div>
          </div>`
          )
          .join('')}
      </div>
    `;

    container.querySelectorAll('[data-delete-gb]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api.deleteGuestbook(Number(btn.dataset.deleteGb));
        await onDataChanged();
        showToast('Guestbook entry removed.');
        render();
      });
    });
  }

  return { open, close };
}
