import { api } from './api.js?v=19';
import { renderAsciiBanner } from './art.js?v=19';
import {
  buildVirtualFS,
  escapeHtml,
  formatPromptPath,
  getHeadlineFeeds,
  normalizePath,
  renderFeedsHtml,
  renderProjectsIndexHtml,
  renderWelcomePageHtml,
  resolveNode
} from './fs.js?v=19';
import {
  answerQuestionAboutSihan,
  createCipherGame,
  renderTopFrame
} from './interactive.js?v=19';

const COMMAND_LIST = [
  'welcome', 'home', 'help', 'man', 'ls', 'cd', 'pwd', 'cat', 'tree', 'grep', 'head', 'tail', 'wc',
  'news', 'hn', 'reddit', 'ideas', 'wire', 'open', 'ask', 'hack', 'game', 'top', 'unlock', 'decode', 'scan', 'ifconfig',
  'neofetch', 'banner', 'coffee', 'fortune', 'status', 'theme', 'reboot', 'dmesg',
  'whoami', 'uname', 'uptime', 'date', 'ps', 'df', 'free', 'history', 'echo', 'clear',
  'star', 'sign', 'mail', 'login', 'admin', 'edit', 'new', 'nano', 'vim',
  'sudo', 'inbox', 'rm', 'guestbook', 'sysop-ui', 'logout', 'exit'
];

const FORTUNES = [
  'Small, calm software running on your own VM outlasts trends.',
  'Good tools feel like a clean desk, not a cockpit.',
  'Every thoughtful system hides a quiet detail behind ls -a.',
  'Clarity is what remains after removing distraction.',
  'A single SQLite file on a steady Linux box can carry a whole studio.'
];

export function createLinuxShell({
  state,
  welcomeEl,
  outputEl,
  viewportEl,
  promptLabelEl,
  inputEl,
  statusCwdEl,
  statusUserEl,
  onCycleTheme,
  onSetTheme,
  onToggleStatusBar,
  onOpenSysopUi,
  onRefreshData
}) {
  let cwd = '/home/guest';
  let isRoot = false;
  let vaultUnlocked = false;
  let cmdHistory = [];
  let historyIdx = -1;
  let interactiveFlow = null;
  let liveSession = null; // Interactive modes: 'ask' Q&A, 'hack' cipher game, 'top' live monitor
  let topTimer = null;
  const bootTime = Date.now();

  const KERNEL_DMESG_LINES = [
    `<span class="t-dim">[    0.000000]</span> Linux version 6.8.0-49-generic (gcc 13.2.0) #49-Ubuntu SMP PREEMPT_DYNAMIC x86_64`,
    `<span class="t-dim">[    0.004112]</span> Command line: BOOT_IMAGE=/boot/vmlinuz-6.8.0-49-generic root=/dev/sda1 ro quiet`,
    `<span class="t-dim">[    0.089420]</span> BIOS-provided physical RAM map: 1024 MiB usable`,
    `<span class="t-dim">[    0.142615]</span> ACPI: Core revision 20230628`,
    `<span class="t-dim">[    0.294810]</span> EXT4-fs (sda1): mounted filesystem 8f3a1c0b-4e2d with ordered data mode`,
    `<span class="t-dim">[    0.412004]</span> systemd[1]: systemd 255.4-1ubuntu8 running in system mode (+PAM +AUDIT +SELINUX)`
  ];

  function getFS() {
    return buildVirtualFS(state, isRoot, vaultUnlocked);
  }

  function getUserName() {
    return isRoot ? 'admin' : 'guest';
  }

  function requireAdminCmd(cmdName, echo) {
    if (isRoot) return true;
    printHtml(
      `<span class="t-red">${escapeHtml(cmdName)}: permission denied (guest is read-only).</span> <span class="t-dim">Run <span class="t-amber">login</span> to enter admin mode.</span>`,
      { echoCmd: echo }
    );
    return false;
  }

  function updatePrompt() {
    const shortPath = formatPromptPath(cwd);
    statusCwdEl.textContent = cwd;
    statusUserEl.textContent = `${getUserName()}@sihan`;

    if (liveSession) {
      inputEl.type = 'text';
      inputEl.placeholder = liveSession.placeholder || '';
      promptLabelEl.innerHTML = `<span class="t-green">${escapeHtml(liveSession.prompt)}</span>`;
      return;
    }

    if (interactiveFlow) {
      const step = interactiveFlow.steps[interactiveFlow.stepIdx];
      promptLabelEl.innerHTML = `<span class="t-amber">${escapeHtml(step.prompt)}</span>`;
      inputEl.type = step.secret ? 'password' : 'text';
      inputEl.placeholder = step.placeholder || '';
      return;
    }

    inputEl.type = 'text';
    inputEl.placeholder = cmdHistory.length === 0 ? 'type a command (e.g. 1-6, ls projects, hn, ideas, help)...' : '';
    const userCls = isRoot ? 't-red' : 't-amber';
    const sigil = isRoot ? '#' : '$';
    promptLabelEl.innerHTML =
      `<span class="${userCls}">${getUserName()}@sihan</span><span class="t-dim">:${escapeHtml(shortPath)}${sigil}</span>`;
  }

  function scrollToBottom() {
    viewportEl.scrollTop = viewportEl.scrollHeight;
  }

  function printHtml(html, { echoCmd = null, rawPre = false } = {}) {
    const entry = document.createElement('div');
    entry.className = 'tty-entry';

    if (echoCmd !== null) {
      const echo = document.createElement('div');
      echo.className = 'tty-cmd-echo';
      echo.innerHTML = `${promptLabelEl.innerHTML} <span class="t-white">${escapeHtml(echoCmd)}</span>`;
      entry.appendChild(echo);
    }

    if (html) {
      const out = document.createElement('div');
      out.className = `tty-out${rawPre ? ' tty-out--pre' : ''}`;
      out.innerHTML = html;
      entry.appendChild(out);
    }

    outputEl.appendChild(entry);
    scrollToBottom();
  }

  function renderPinnedWelcome() {
    if (!welcomeEl || !state.profile) return;
    welcomeEl.innerHTML = renderWelcomePageHtml(state, isRoot);
    welcomeEl.hidden = false;
  }

  function showWelcomePage({ clearFirst = true } = {}) {
    renderPinnedWelcome();
    if (clearFirst) outputEl.innerHTML = '';
    updatePrompt();
    viewportEl.scrollTop = 0;
  }

  /**
   * Realistic 3-stage Linux boot (UEFI POST -> kernel/systemd -> structured Welcome Page + CLI).
   */
  async function runBootSequence(formEl) {
    if (welcomeEl) welcomeEl.hidden = true;
    outputEl.innerHTML = '';
    formEl.hidden = true;

    let skipped = false;
    const skip = () => {
      skipped = true;
    };
    window.addEventListener('keydown', skip, { once: true });

    const wait = (ms) => new Promise((r) => setTimeout(r, ms));

    // Stage 1: Dial-up / UEFI POST
    const postLines = [
      { ms: 100, html: `<span class="t-white t-bold">FOLIO UEFI v2.14.0</span> <span class="t-dim">// UNLISTED NODE #07</span>` },
      { ms: 110, html: `<span class="t-dim">ATDT NODE-07 ...</span> <span class="t-green">CONNECT 9600/ARQ</span>` },
      { ms: 120, html: `<span class="t-dim">Memory Test:</span> 1048576K <span class="t-green">OK</span>` },
      { ms: 120, html: `<span class="t-dim">Volume:</span> /dev/mapper/folio-vault (ext4, clean)` },
      { ms: 190, html: `<span class="t-dim">Loading /boot/vmlinuz-6.8.0-49-generic...</span>` }
    ];

    for (const line of postLines) {
      if (skipped) break;
      printHtml(line.html);
      await wait(line.ms);
    }

    if (!skipped) {
      outputEl.innerHTML = '';
      await wait(70);
    }

    // Stage 2: Kernel dmesg + systemd units
    const initLines = [
      { ms: 75, html: KERNEL_DMESG_LINES[0] },
      { ms: 75, html: KERNEL_DMESG_LINES[4] },
      { ms: 85, html: KERNEL_DMESG_LINES[5] },
      { ms: 85, html: `<span class="t-dim">[</span>  <span class="t-green t-bold">OK</span>  <span class="t-dim">]</span> Started <span class="t-white">systemd-journald.service</span> - Journal Service.` },
      { ms: 100, html: `<span class="t-dim">[</span>  <span class="t-green t-bold">OK</span>  <span class="t-dim">]</span> Unlocked <span class="t-white">/dev/mapper/folio-vault</span> - Private SQLite Archive.` },
      { ms: 85, html: `<span class="t-dim">[</span>  <span class="t-green t-bold">OK</span>  <span class="t-dim">]</span> Reached target <span class="t-white">local-fs.target</span> - Local File Systems.` },
      { ms: 95, html: `<span class="t-dim">[</span>  <span class="t-green t-bold">OK</span>  <span class="t-dim">]</span> Started <span class="t-white">wire-intercept.service</span> - HN &amp; Reddit Feed Listener.` },
      { ms: 105, html: `<span class="t-dim">[</span>  <span class="t-green t-bold">OK</span>  <span class="t-dim">]</span> Started <span class="t-white">folio-node.service</span> - Unlisted Node #07 (Read-Only Guest).` },
      { ms: 180, html: `<span class="t-dim">[</span>  <span class="t-green t-bold">OK</span>  <span class="t-dim">]</span> Started <span class="t-white">getty@tty1.service</span> - Getty on tty1.` }
    ];

    for (const line of initLines) {
      if (skipped) break;
      printHtml(line.html);
      await wait(line.ms);
    }

    window.removeEventListener('keydown', skip);

    // Stage 3: Transition cleanly to the organized Welcome Page + active prompt
    formEl.hidden = false;
    showWelcomePage({ clearFirst: true });
    inputEl.focus();
  }

  function stopTopMonitor() {
    if (topTimer) {
      clearInterval(topTimer);
      topTimer = null;
    }
  }

  function cancelInteractive() {
    if (liveSession) {
      stopTopMonitor();
      const label = liveSession.kind;
      liveSession = null;
      printHtml(`<span class="t-dim">Exited ${escapeHtml(label)} session.</span>`);
      updatePrompt();
      return;
    }
    if (!interactiveFlow) return;
    printHtml(`<span class="t-dim">^C cancelled.</span>`);
    interactiveFlow = null;
    updatePrompt();
  }

  function handleLiveSessionInput(raw) {
    const val = String(raw || '').trim();
    const low = val.toLowerCase();

    if (liveSession.kind === 'top') {
      if (low === 'q' || low === 'exit' || low === 'quit') {
        cancelInteractive();
      }
      return;
    }

    if (liveSession.kind === 'ask') {
      printHtml('', { echoCmd: val });
      if (!val || low === 'exit' || low === 'quit' || low === 'q') {
        liveSession = null;
        printHtml(`<span class="t-dim">Closed interactive Q&amp;A.</span>`);
        updatePrompt();
        return;
      }
      printHtml(answerQuestionAboutSihan(val, state));
      return;
    }

    if (liveSession.kind === 'hack') {
      printHtml('', { echoCmd: val });
      if (low === 'exit' || low === 'quit' || low === 'q') {
        liveSession = null;
        printHtml(`<span class="t-dim">Aborted cipher lock.</span>`);
        updatePrompt();
        return;
      }
      if (!/^\d{4}$/.test(val)) {
        printHtml(`<span class="t-red">Enter exactly 4 digits (e.g. 1976), or 'q' to quit.</span>`);
        return;
      }
      const res = liveSession.game.evaluate(val);
      const exactDots = '●'.repeat(res.exact);
      const nearDots = '○'.repeat(res.misplaced);
      const blankDots = '·'.repeat(Math.max(0, 4 - res.exact - res.misplaced));
      printHtml(
        `<span class="t-dim">[${liveSession.game.attempts}/${liveSession.game.maxAttempts}]</span> ` +
          `<span class="t-white t-bold">${val}</span>  ` +
          `<span class="t-green">${exactDots}</span><span class="t-amber">${nearDots}</span><span class="t-dim">${blankDots}</span>  ` +
          `<span class="t-dim">(${res.exact} exact, ${res.misplaced} misplaced)</span>`
      );

      if (res.won) {
        vaultUnlocked = true;
        liveSession = null;
        updatePrompt();
        printHtml(
          `<span class="t-green t-bold">LOCK CRACKED!</span> Sealed file <span class="t-amber">~/projects/prototype-00.md</span> is now unlocked. Run <span class="t-amber">cat projects/prototype-00.md</span>.`
        );
        return;
      }
      if (res.lost) {
        const code = liveSession.game.secret;
        liveSession = null;
        updatePrompt();
        printHtml(
          `<span class="t-red">LOCKOUT.</span> Cipher was <span class="t-amber">${code}</span>. Run <span class="t-amber">hack</span> to try a new sequence.`
        );
        return;
      }
      liveSession.prompt = `cipher [${liveSession.game.attempts + 1}/${liveSession.game.maxAttempts}]> `;
      updatePrompt();
    }
  }

  async function handleInteractiveInput(value) {
    const step = interactiveFlow.steps[interactiveFlow.stepIdx];
    const displayVal = step.secret ? '•'.repeat(value.length) : value;
    printHtml('', { echoCmd: displayVal });

    const trimmed = value.trim();
    if (step.required && !trimmed) {
      printHtml(`<span class="t-dim">This field is required (press Ctrl+C to cancel).</span>`);
      return;
    }

    interactiveFlow.data[step.key] = trimmed || step.defaultValue || '';
    interactiveFlow.stepIdx += 1;

    if (interactiveFlow.stepIdx < interactiveFlow.steps.length) {
      updatePrompt();
      return;
    }

    const finished = interactiveFlow;
    interactiveFlow = null;
    updatePrompt();

    try {
      await finished.onComplete(finished.data);
    } catch (err) {
      printHtml(`<span class="t-red">error: ${escapeHtml(err.message)}</span>`);
    }
  }

  function startInteractive(steps, onComplete) {
    interactiveFlow = { steps, stepIdx: 0, data: {}, onComplete };
    updatePrompt();
  }

  function tokenize(line) {
    const tokens = [];
    let cur = '';
    let quote = null;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quote) {
        if (ch === quote) quote = null;
        else cur += ch;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (/\s/.test(ch)) {
        if (cur) {
          tokens.push(cur);
          cur = '';
        }
      } else {
        cur += ch;
      }
    }
    if (cur) tokens.push(cur);
    return tokens;
  }

  /**
   * Resolves plain-text output of readable commands for Unix pipe support (`cmd | grep/wc/head/tail`).
   */
  function getPipeSourceText(cmdStr) {
    const t = tokenize(cmdStr);
    const c = (t[0] || '').toLowerCase();
    const a = t.slice(1);
    const fsRoot = getFS();

    if (c === 'cat' && a[0]) {
      const node = resolveNode(fsRoot, normalizePath(cwd, a[0]));
      if (node?.type === 'file') return node.readText();
      return null;
    }
    if (c === 'ls') {
      const showAll = a.some((x) => x.startsWith('-') && x.includes('a'));
      const target = a.find((x) => !x.startsWith('-')) || '';
      const node = resolveNode(fsRoot, normalizePath(cwd, target || cwd));
      if (node?.type === 'dir') {
        return Object.values(node.children)
          .filter((ch) => showAll || !ch.hidden)
          .map((ch) => (ch.type === 'dir' ? `${ch.name}/` : ch.name))
          .join('\n');
      }
      return null;
    }
    if (c === 'dmesg') {
      return KERNEL_DMESG_LINES.map((l) => l.replace(/<[^>]+>/g, '')).join('\n');
    }
    if (c === 'hn' || c === 'ideas' || c === 'reddit' || c === 'news') {
      const src = c === 'hn' ? 'hn' : c === 'reddit' || c === 'ideas' ? 'reddit' : 'all';
      return (state.feeds?.items || [])
        .filter((f) => src === 'all' || f.source === src)
        .map((f) => `[${f.origin}] (${f.score} pts) ${f.title}`)
        .join('\n');
    }
    if (c === 'history') {
      return cmdHistory.map((h, i) => `${i + 1}  ${h}`).join('\n');
    }
    return null;
  }

  async function execute(rawLine, { silentEcho = false } = {}) {
    if (liveSession) {
      handleLiveSessionInput(rawLine);
      return;
    }

    if (interactiveFlow) {
      await handleInteractiveInput(rawLine);
      return;
    }

    let trimmed = String(rawLine || '').trim();
    if (!trimmed) {
      if (!silentEcho) printHtml('', { echoCmd: '' });
      return;
    }

    // Classic Bash `!!` repeat last command
    if (trimmed === '!!') {
      if (!cmdHistory.length) {
        printHtml(`<span class="t-dim">bash: !!: event not found</span>`, { echoCmd: '!!' });
        return;
      }
      trimmed = cmdHistory[cmdHistory.length - 1];
    }

    cmdHistory.push(trimmed);
    historyIdx = cmdHistory.length;
    inputEl.placeholder = '';

    // Real Unix pipe support: e.g. `cat about.txt | grep AWS`, `ls -la | grep .`, `cat experience.log | wc`
    if (trimmed.includes(' | ')) {
      const stages = trimmed.split(/\s*\|\s*/);
      let text = getPipeSourceText(stages[0]);
      if (text === null) {
        printHtml(
          `<span class="t-red">pipe: unsupported source '${escapeHtml(stages[0])}' (try cat, ls, dmesg, hn, news, history)</span>`,
          { echoCmd: silentEcho ? null : trimmed }
        );
        return;
      }

      let highlightRe = null;
      for (const stage of stages.slice(1)) {
        const st = tokenize(stage);
        const sc = (st[0] || '').toLowerCase();
        const sa = st.slice(1);
        if (sc === 'grep' && sa[0]) {
          highlightRe = new RegExp(sa[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
          text = text
            .split('\n')
            .filter((line) => highlightRe.test(line))
            .join('\n');
        } else if (sc === 'head') {
          const n = Number(sa[0]?.replace('-n', '') || sa[1] || 5) || 5;
          text = text.split('\n').slice(0, n).join('\n');
        } else if (sc === 'tail') {
          const n = Number(sa[0]?.replace('-n', '') || sa[1] || 5) || 5;
          text = text.split('\n').slice(-n).join('\n');
        } else if (sc === 'wc') {
          const lines = text ? text.split('\n').length : 0;
          const words = text.trim() ? text.trim().split(/\s+/).length : 0;
          text = `${lines} lines, ${words} words, ${text.length} bytes`;
          highlightRe = null;
        } else if (sc === 'sort') {
          text = text.split('\n').sort().join('\n');
        } else {
          printHtml(`<span class="t-red">pipe: unknown filter '${escapeHtml(sc)}' (supported: grep, head, tail, wc, sort)</span>`, {
            echoCmd: silentEcho ? null : trimmed
          });
          return;
        }
      }

      let rendered = escapeHtml(text || '(no output)');
      if (highlightRe && text) {
        rendered = rendered.replace(highlightRe, (m) => `<span class="grep-hit">${m}</span>`);
      }
      printHtml(rendered, { echoCmd: silentEcho ? null : trimmed, rawPre: true });
      return;
    }

    const tokens = tokenize(trimmed);
    const cmd = tokens[0].toLowerCase();
    const args = tokens.slice(1);
    const echo = silentEcho ? null : trimmed;

    const fsRoot = getFS();

    // Support p1..p9 shortcuts to open project #N directly via CLI
    if (/^p(\d+)$/.test(cmd)) {
      const idx = Number(cmd.slice(1)) - 1;
      const proj = state.projects[idx];
      if (!proj) {
        printHtml(`<span class="t-red">${escapeHtml(cmd)}: project not found (run 'ls projects').</span>`, { echoCmd: echo });
        return;
      }
      await execute(`cat ~/projects/${proj.slug}.md`);
      return;
    }

    // Support n1..n20 shortcuts to open news / startup idea #N
    if (/^n(\d+)$/.test(cmd)) {
      const idx = Number(cmd.slice(1)) - 1;
      const list = state.lastFeedList || getHeadlineFeeds(state);
      const item = list[idx];
      if (!item) {
        printHtml(`<span class="t-red">${escapeHtml(cmd)}: news item not found (run 'news', 'hn', or 'ideas').</span>`, { echoCmd: echo });
        return;
      }
      const detail = `
        <div class="doc-block">
          <div class="doc-eyebrow">${escapeHtml(item.origin)} &middot; ${item.score} pts &middot; ${item.comments} comments &middot; ${escapeHtml(item.author)}</div>
          <h2 class="doc-title">${escapeHtml(item.title)}</h2>
          <p class="doc-p">
            Article: <a class="tty-url" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.url)}</a>
          </p>
          ${
            item.discuss_url && item.discuss_url !== item.url
              ? `<p class="doc-p">Discussion: <a class="tty-url" href="${escapeHtml(item.discuss_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.discuss_url)}</a></p>`
              : ''
          }
          <div class="doc-footer">
            <span>cmds: <span class="t-amber">news</span> &middot; <span class="t-amber">hn</span> &middot; <span class="t-amber">ideas</span> &middot; <span class="t-amber">welcome</span></span>
          </div>
        </div>
      `.trim();
      printHtml(detail, { echoCmd: echo });
      return;
    }

    switch (cmd) {
      case 'open': {
        const idx = Number(args[0]) - 1;
        const proj = state.projects[idx];
        if (!proj) {
          printHtml(`<span class="t-dim">Usage: open &lt;number&gt; (or p1..p${state.projects.length})</span>`, { echoCmd: echo });
          return;
        }
        await execute(`cat ~/projects/${proj.slug}.md`);
        return;
      }

      case '1': {
        await execute('cat ~/about.txt');
        return;
      }

      case '2': {
        await execute('ls projects');
        return;
      }

      case '3': {
        await execute('cat ~/experience.log');
        return;
      }

      case '4': {
        await execute('cat ~/guestbook.log');
        return;
      }

      case '5': {
        await execute('cat ~/contact.txt');
        return;
      }

      case '6':
      case 'news':
      case 'hn':
      case 'reddit':
      case 'ideas': {
        const refresh = args.includes('--refresh') || args.includes('-r');
        let source = 'all';
        if (cmd === 'hn' || args.includes('hn')) source = 'hn';
        else if (cmd === 'reddit' || cmd === 'ideas' || args.includes('reddit') || args.includes('ideas')) {
          source = 'reddit';
        }

        try {
          const data = await api.getFeeds({ source, refresh });
          if (source === 'all') {
            state.feeds = data;
          }
          state.lastFeedList = data.items || [];

          const title =
            source === 'hn'
              ? 'Hacker News — Front Page'
              : source === 'reddit'
                ? 'Reddit — Startup Ideas & Side Projects'
                : 'Today\'s News — Hacker News & Reddit Startup Ideas';
          const eyebrow =
            source === 'hn'
              ? '~/feeds/hackernews.log'
              : source === 'reddit'
                ? '~/feeds/reddit-ideas.log'
                : '~/feeds/*';

          printHtml(
            renderFeedsHtml({
              title,
              eyebrow,
              items: data.items || [],
              mode: data.mode
            }),
            { echoCmd: echo }
          );
        } catch (err) {
          printHtml(`<span class="t-red">feed error: ${escapeHtml(err.message)}</span>`, { echoCmd: echo });
        }
        return;
      }

      case 'welcome':
      case 'home': {
        cwd = '/home/guest';
        showWelcomePage({ clearFirst: true });
        return;
      }

      case 'clear':
      case 'cls': {
        outputEl.innerHTML = '';
        viewportEl.scrollTop = 0;
        updatePrompt();
        return;
      }

      case 'reboot': {
        const formEl = document.getElementById('tty-form');
        await runBootSequence(formEl);
        return;
      }

      case 'dmesg': {
        printHtml(KERNEL_DMESG_LINES.join('\n'), { echoCmd: echo, rawPre: true });
        return;
      }

      case 'help':
      case 'man': {
        const helpHtml = `
          <div class="doc-block" style="max-width:none;">
            <div class="doc-eyebrow">Manual &middot; folio-vm shell (command-only navigation)</div>
            <h2 class="doc-title" style="font-size:22px;">Commands</h2>
            <table class="dir-table">
              <thead>
                <tr><th>Command</th><th>Description</th></tr>
              </thead>
              <tbody>
                <tr><td class="dir-table__path t-amber">1 - 6</td><td class="dir-table__desc">Open Subject, Vault, Field Log, Dead Drop, Relay, or Wire</td></tr>
                <tr><td class="dir-table__path t-amber">ask [question]</td><td class="dir-table__desc">Interactive Q&amp;A with Sihan's node (e.g. <span class="t-amber">ask why linux?</span>)</td></tr>
                <tr><td class="dir-table__path t-amber">hack / scan / top</td><td class="dir-table__desc">Cipher lock mini-game, live system sweep, or live process monitor</td></tr>
                <tr><td class="dir-table__path t-amber">news / hn / ideas</td><td class="dir-table__desc">Hacker News &amp; Reddit Startup Ideas (<span class="t-amber">news --refresh</span>, <span class="t-amber">n1-n8</span>)</td></tr>
                <tr><td class="dir-table__path t-amber">p1 - p${state.projects.length}</td><td class="dir-table__desc">Open a portfolio project directly (or <span class="t-amber">open 1</span>)</td></tr>
                <tr><td class="dir-table__path t-amber">cmd | grep / wc</td><td class="dir-table__desc">Real Unix pipes (e.g. <span class="t-amber">cat about.txt | grep AWS</span>, <span class="t-amber">!!</span>)</td></tr>
                <tr><td class="dir-table__path t-amber">welcome</td><td class="dir-table__desc">Return to the Welcome Page</td></tr>
                <tr><td class="dir-table__path t-amber">ls [-la] [dir]</td><td class="dir-table__desc">List files (<span class="t-amber">ls -a</span> reveals hidden dotfiles)</td></tr>
                <tr><td class="dir-table__path t-amber">cd &lt;dir&gt;</td><td class="dir-table__desc">Change directory (projects, .., ~)</td></tr>
                <tr><td class="dir-table__path t-amber">cat &lt;file&gt;</td><td class="dir-table__desc">Read any text file or project case study</td></tr>
                <tr><td class="dir-table__path t-amber">tree / grep &lt;word&gt;</td><td class="dir-table__desc">Show directory tree or search across all files</td></tr>
                <tr><td class="dir-table__path t-amber">sign / mail / star</td><td class="dir-table__desc">Sign guestbook, send private mail, or star a project</td></tr>
                <tr><td class="dir-table__path t-amber">theme / dmesg / reboot</td><td class="dir-table__desc">Switch palette (warm/paper/slate), kernel log, or reboot</td></tr>
                <tr><td class="dir-table__path t-amber">login / logout</td><td class="dir-table__desc">Switch between Guest (read-only) and Admin (read/write)</td></tr>
                ${
                  isRoot
                    ? `<tr><td class="dir-table__path t-red">admin / edit / new / rm / inbox</td><td class="dir-table__desc">Admin tools to modify profile, projects, experience &amp; inbox</td></tr>`
                    : ''
                }
              </tbody>
            </table>
          </div>
        `.trim();
        printHtml(helpHtml, { echoCmd: echo });
        return;
      }

      case 'decode': {
        const input = args.join(' ');
        if (!input) {
          printHtml(`<span class="t-dim">Usage: decode "&lt;rot13 text&gt;"</span>`, { echoCmd: echo });
          return;
        }
        const decoded = input.replace(/[a-zA-Z]/g, (c) => {
          const base = c <= 'Z' ? 65 : 97;
          return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
        });
        printHtml(`<span class="t-green">ROT13 DECODED:</span> <span class="t-white t-bold">${escapeHtml(decoded)}</span>`, { echoCmd: echo });
        return;
      }

      case 'ask': {
        if (args.length > 0) {
          printHtml(answerQuestionAboutSihan(args.join(' '), state), { echoCmd: echo });
          return;
        }
        printHtml(
          `<span class="t-green">Interactive Q&amp;A started.</span> Ask anything about Sihan (type <span class="t-amber">topics</span> for ideas, or <span class="t-amber">q</span> / Ctrl+C to exit).`,
          { echoCmd: echo }
        );
        liveSession = {
          kind: 'ask',
          prompt: 'ask> ',
          placeholder: 'e.g. why linux? / tell me about amex / aws certs?'
        };
        updatePrompt();
        return;
      }

      case 'hack':
      case 'game': {
        const game = createCipherGame();
        printHtml(
          [
            `<span class="t-amber t-bold">NODE #07 — CIPHER LOCK CHALLENGE</span>`,
            `Crack the 4-digit unique code in 6 tries to unseal <span class="t-white">~/projects/prototype-00.md</span>.`,
            `<span class="t-green">●</span> = right digit &amp; slot   <span class="t-amber">○</span> = right digit, wrong slot   <span class="t-dim">(type 'q' to abort)</span>`
          ].join('\n'),
          { echoCmd: echo }
        );
        liveSession = {
          kind: 'hack',
          game,
          prompt: 'cipher [1/6]> ',
          placeholder: 'enter 4 digits (e.g. 1976)...'
        };
        updatePrompt();
        return;
      }

      case 'top': {
        stopTopMonitor();
        const entry = document.createElement('div');
        entry.className = 'tty-entry';
        if (echo !== null) {
          const echoEl = document.createElement('div');
          echoEl.className = 'tty-cmd-echo';
          echoEl.innerHTML = `${promptLabelEl.innerHTML} <span class="t-white">${escapeHtml(echo)}</span>`;
          entry.appendChild(echoEl);
        }
        const pre = document.createElement('div');
        pre.className = 'tty-out tty-out--pre';
        entry.appendChild(pre);
        outputEl.appendChild(entry);

        const refreshFrame = () => {
          pre.innerHTML = renderTopFrame({
            state,
            bootTime,
            userName: getUserName(),
            isRoot,
            vaultUnlocked
          });
          scrollToBottom();
        };

        refreshFrame();
        topTimer = setInterval(refreshFrame, 1000);
        liveSession = {
          kind: 'top',
          prompt: 'top (q to quit)> ',
          placeholder: "press 'q' or Ctrl+C"
        };
        updatePrompt();
        return;
      }

      case 'scan': {
        const entry = document.createElement('div');
        entry.className = 'tty-entry';
        if (echo !== null) {
          const echoEl = document.createElement('div');
          echoEl.className = 'tty-cmd-echo';
          echoEl.innerHTML = `${promptLabelEl.innerHTML} <span class="t-white">${escapeHtml(echo)}</span>`;
          entry.appendChild(echoEl);
        }
        const box = document.createElement('div');
        box.className = 'tty-out tty-out--pre';
        entry.appendChild(box);
        outputEl.appendChild(entry);

        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const phases = [
          { pct: 20, bar: '##........', msg: 'probing /home/guest ...' },
          { pct: 45, bar: '####......', msg: 'checking /etc/folio/lab.cfg ...' },
          { pct: 70, bar: '#######...', msg: 'reading /var/log/signals.log ...' },
          { pct: 90, bar: '#########.', msg: 'verifying SQLite WAL & wire stream ...' }
        ];

        for (const ph of phases) {
          box.innerHTML = `<span class="t-amber">SCAN [${ph.bar}] ${ph.pct}%</span> <span class="t-dim">${ph.msg}</span>`;
          scrollToBottom();
          await wait(160);
        }

        const hnCount = (state.feeds?.items || []).filter((i) => i.source === 'hn').length;
        const rdCount = (state.feeds?.items || []).filter((i) => i.source === 'reddit').length;
        box.innerHTML = [
          `<span class="t-green">SCAN [##########] 100% COMPLETE</span>`,
          `  /home/guest/          public archive (+2 hidden dotfiles via <span class="t-amber">ls -a</span>)`,
          `  /etc/folio/lab.cfg    operator config &amp; vault key hint`,
          `  /var/log/signals.log  carrier &amp; vault telemetry`,
          `  vault status          ${vaultUnlocked ? '<span class="t-green">UNLOCKED (~/projects/prototype-00.md)</span>' : '<span class="t-amber">SEALED (try `hack` or `unlock <key>`)</span>'}`,
          `  wire stream           HN (${hnCount}) + Reddit Startup Ideas (${rdCount})`
        ].join('\n');
        scrollToBottom();
        return;
      }

      case 'unlock': {
        const key = (args[0] || '').trim();
        if (key !== '1976') {
          printHtml(
            `<span class="t-red">vault: invalid key.</span> <span class="t-dim">(Check /etc/folio/lab.cfg or ~/.manifest via ls -a)</span>`,
            { echoCmd: echo }
          );
          return;
        }
        vaultUnlocked = true;
        const blueprint = `
          <div class="doc-block">
            <div class="doc-eyebrow">VAULT UNLOCKED &middot; PROTOTYPE-00 MOUNTED</div>
            <h2 class="doc-title">Project Folio — Sealed Blueprint</h2>
            <pre class="ascii-plate">
+--------------------------------------------------+
|  [BROWSER TTY] <---> [CADDY TLS :443]            |
|                            |                     |
|                     [NODE 22 API :3000]          |
|                      /              \\            |
|             [SQLITE WAL]       [HN + REDDIT]     |
+--------------------------------------------------+</pre>
            <p class="doc-p">Unlisted file <span class="t-amber">~/projects/prototype-00.md</span> is now mounted and readable via <span class="t-amber">cat projects/prototype-00.md</span>.</p>
          </div>
        `.trim();
        printHtml(blueprint, { echoCmd: echo });
        return;
      }

      case 'banner': {
        const p = state.profile;
        const art = renderAsciiBanner(p.publication_name);
        const out = [
          `<div class="ascii-banner">${art}</div>`,
          `<span class="t-dim">${escapeHtml(p.owner_name)} &middot; ${escapeHtml(p.role_title)}</span>`
        ].join('\n');
        printHtml(out, { echoCmd: echo });
        return;
      }

      case 'coffee':
      case 'tea': {
        const mug = [
          `<span class="t-dim">      (  )   (   )</span>`,
          `<span class="t-dim">       ) (   )  (</span>`,
          `      _____________`,
          `     |             |___`,
          `     |             |   \\`,
          `     |_____________|___/`,
          `     \\_____________/`,
          '',
          `<span class="t-dim">Fresh cup ready.</span>`
        ].join('\n');
        printHtml(mug, { echoCmd: echo, rawPre: true });
        return;
      }

      case 'fortune': {
        const pick = FORTUNES[Math.floor(Math.random() * FORTUNES.length)];
        printHtml(`<blockquote class="doc-quote" style="margin:6px 0;">&ldquo;${escapeHtml(pick)}&rdquo;</blockquote>`, { echoCmd: echo });
        return;
      }

      case 'status':
      case 'bar': {
        const visible = onToggleStatusBar();
        printHtml(`<span class="t-dim">Status bar ${visible ? 'enabled' : 'hidden'}.</span>`, { echoCmd: echo });
        return;
      }

      case 'theme': {
        if (args[0]) {
          const ok = onSetTheme(args[0].toLowerCase());
          if (!ok) {
            printHtml(`<span class="t-dim">Available themes: warm &middot; paper &middot; slate</span>`, { echoCmd: echo });
            return;
          }
          printHtml(`<span class="t-dim">Palette set to <span class="t-white">${escapeHtml(args[0].toLowerCase())}</span>.</span>`, { echoCmd: echo });
        } else {
          const next = onCycleTheme();
          printHtml(`<span class="t-dim">Palette switched to <span class="t-white">${escapeHtml(next.toLowerCase())}</span>.</span>`, { echoCmd: echo });
        }
        return;
      }

      case 'pwd': {
        printHtml(escapeHtml(cwd), { echoCmd: echo });
        return;
      }

      case 'whoami': {
        printHtml(escapeHtml(getUserName()), { echoCmd: echo });
        return;
      }

      case 'uname': {
        printHtml(
          args.includes('-a')
            ? 'Linux folio-vm 6.8.0-49-generic #49-Ubuntu SMP PREEMPT_DYNAMIC x86_64 GNU/Linux'
            : 'Linux',
          { echoCmd: echo }
        );
        return;
      }

      case 'date': {
        printHtml(escapeHtml(new Date().toLocaleString()), { echoCmd: echo });
        return;
      }

      case 'uptime': {
        const secs = Math.floor((Date.now() - bootTime) / 1000);
        const mins = Math.floor(secs / 60);
        printHtml(`up ${mins}m ${secs % 60}s, 1 user, load average: 0.04, 0.03, 0.01`, { echoCmd: echo });
        return;
      }

      case 'ifconfig': {
        const net = [
          `ens4: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1460`,
          `        inet 10.128.0.7  netmask 255.255.255.255  broadcast 10.128.0.7`,
          `        ether 42:01:0a:80:00:07  txqueuelen 1000  (GCP Virtual NIC)`,
          `        RX packets 1976  bytes 482910 (471.5 KiB)`,
          `        TX packets 2026  bytes 914204 (892.7 KiB)`,
          ``,
          `lo: flags=73<UP,LOOPBACK,RUNNING>  mtu 65536`,
          `        inet 127.0.0.1  netmask 255.0.0.0  (node:sqlite WAL active)`
        ].join('\n');
        printHtml(net, { echoCmd: echo, rawPre: true });
        return;
      }

      case 'ps': {
        const out = [
          'USER      PID  COMMAND',
          'root        1  /sbin/init',
          'caddy     412  caddy run --config /etc/caddy/Caddyfile',
          'node      518  node server/index.js (sqlite-wal)',
          `${getUserName().padEnd(9)} 902  -bash (tty1)`
        ].join('\n');
        printHtml(out, { echoCmd: echo, rawPre: true });
        return;
      }

      case 'df': {
        const out = [
          'Filesystem      Size  Used Avail Use% Mounted on',
          '/dev/sda1        29G  2.4G   26G   9% /',
          'sqlite-wal      256M  128K  256M   1% /var/lib/folio/folio.sqlite'
        ].join('\n');
        printHtml(out, { echoCmd: echo, rawPre: true });
        return;
      }

      case 'free': {
        const out = [
          '               total        used        free   available',
          'Mem:            972M        118M        642M        784M'
        ].join('\n');
        printHtml(out, { echoCmd: echo, rawPre: true });
        return;
      }

      case 'echo': {
        printHtml(escapeHtml(args.join(' ')), { echoCmd: echo });
        return;
      }

      case 'history': {
        const out = cmdHistory
          .map((c, idx) => `<span class="t-dim">${String(idx + 1).padStart(3, ' ')}</span>  ${escapeHtml(c)}`)
          .join('\n');
        printHtml(out, { echoCmd: echo });
        return;
      }

      case 'neofetch': {
        const p = state.profile;
        const art = [
          '     .--------.     ',
          '    /  .====.  \\    ',
          '   |  | >_   |  |   ',
          '   |  |______|  |   ',
          '    \\__________/    ',
          '     _|______|_     ',
          '    /__________\\    '
        ];
        const info = [
          `<span class="t-amber t-bold">${getUserName()}@folio</span>`,
          `<span class="t-dim">──────────────────────</span>`,
          `<span class="t-dim">OS</span>       Ubuntu 24.04 LTS (GCP Compute Engine)`,
          `<span class="t-dim">Owner</span>    ${escapeHtml(p.owner_name)} (${escapeHtml(p.location)})`,
          `<span class="t-dim">Role</span>     ${escapeHtml(p.role_title)}`,
          `<span class="t-dim">Runtime</span>  Node.js 22 &middot; SQLite WAL &middot; Caddy`,
          `<span class="t-dim">Archive</span>  ${state.stats.views} visits &middot; ${state.stats.projectCount} projects &middot; ${state.stats.totalClaps} stars`
        ];
        const combined = art
          .map((line, i) => `<span class="t-dim">${escapeHtml(line)}</span>  ${info[i] || ''}`)
          .join('\n');
        printHtml(combined, { echoCmd: echo, rawPre: true });
        return;
      }

      case 'ls': {
        const flags = args.filter((a) => a.startsWith('-')).join('');
        const showAll = flags.includes('a');
        const longFmt = flags.includes('l');
        const targetArg = args.find((a) => !a.startsWith('-')) || '';
        const absPath = normalizePath(cwd, targetArg || cwd);
        const node = resolveNode(fsRoot, absPath);

        if (!node) {
          printHtml(`<span class="t-red">ls: cannot access '${escapeHtml(targetArg)}': No such file or directory</span>`, { echoCmd: echo });
          return;
        }

        // Structured, readable project showcase when listing ~/projects without -l/-a
        if (absPath === '/home/guest/projects' && !longFmt && !showAll) {
          printHtml(renderProjectsIndexHtml(state.projects, isRoot), { echoCmd: echo });
          return;
        }

        if (node.type === 'file') {
          printHtml(`<span class="t-white">${escapeHtml(node.name)}</span>`, { echoCmd: echo });
          return;
        }

        const entries = Object.values(node.children).filter((child) => showAll || !child.hidden);
        if (!longFmt) {
          const row = entries
            .map((child) => {
              if (child.type === 'dir') {
                return `<span class="t-amber t-bold">${escapeHtml(child.name)}/</span>`;
              }
              if (child.hidden) {
                return `<span class="t-dim">${escapeHtml(child.name)}</span>`;
              }
              return `<span class="t-white">${escapeHtml(child.name)}</span>`;
            })
            .join('    ');
          printHtml(row || '<span class="t-dim">(empty)</span>', { echoCmd: echo });
          return;
        }

        const lines = [];
        for (const child of entries) {
          const perms = child.perms || (child.type === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--');
          const size = String(child.size || 0).padStart(5, ' ');
          const mtime = child.mtime || 'Nov 27 2026';
          const cls = child.type === 'dir' ? 't-amber t-bold' : child.hidden ? 't-dim' : 't-white';
          const display = child.type === 'dir' ? `${child.name}/` : child.name;
          const extra = child.project
            ? `  <span class="t-dim">&mdash; ${escapeHtml(child.project.title)} (${escapeHtml(child.project.year)})</span>`
            : '';
          lines.push(
            `<span class="t-dim">${perms} ${size} ${mtime}</span>  <span class="${cls}">${escapeHtml(display)}</span>${extra}`
          );
        }
        printHtml(lines.join('\n'), { echoCmd: echo, rawPre: true });
        return;
      }

      case 'cd': {
        const target = args[0] || '~';
        const nextPath = normalizePath(cwd, target);
        const node = resolveNode(fsRoot, nextPath);
        if (!node) {
          printHtml(`<span class="t-red">cd: ${escapeHtml(target)}: No such file or directory</span>`, { echoCmd: echo });
          return;
        }
        if (node.type !== 'dir') {
          printHtml(`<span class="t-red">cd: ${escapeHtml(target)}: Not a directory</span>`, { echoCmd: echo });
          return;
        }
        printHtml('', { echoCmd: echo });
        cwd = nextPath;
        updatePrompt();
        return;
      }

      case 'tree': {
        const home = resolveNode(fsRoot, '/home/guest');
        const projFiles = Object.keys(home.children.projects.children);
        const lines = [
          `<span class="t-amber t-bold">~</span>`,
          `├── <span class="t-white">about.txt</span>`,
          `├── <span class="t-white">experience.log</span>`,
          `├── <span class="t-white">skills.conf</span>`,
          `├── <span class="t-white">guestbook.log</span>`,
          `├── <span class="t-white">contact.txt</span>`,
          `├── <span class="t-amber t-bold">feeds/</span>`,
          `│   ├── <span class="t-white">hackernews.log</span>`,
          `│   └── <span class="t-white">reddit-ideas.log</span>`,
          `└── <span class="t-amber t-bold">projects/</span>`,
          ...projFiles.map((f, i) => {
            const b = i === projFiles.length - 1 ? '└──' : '├──';
            return `    ${b} <span class="t-white">${escapeHtml(f)}</span>`;
          })
        ];
        printHtml(lines.join('\n'), { echoCmd: echo, rawPre: true });
        return;
      }

      case 'cat':
      case 'less':
      case 'head':
      case 'tail': {
        const target = args[0];
        if (!target) {
          printHtml(`<span class="t-dim">Usage: cat &lt;file&gt; (for example: <span class="t-amber">cat about.txt</span>)</span>`, { echoCmd: echo });
          return;
        }
        const absPath = normalizePath(cwd, target);
        const node = resolveNode(fsRoot, absPath);
        if (!node) {
          printHtml(`<span class="t-red">${cmd}: ${escapeHtml(target)}: No such file or directory</span>`, { echoCmd: echo });
          return;
        }
        if (node.type === 'dir') {
          printHtml(`<span class="t-dim">'${escapeHtml(target)}' is a directory — try <span class="t-amber">ls ${escapeHtml(target)}</span>.</span>`, { echoCmd: echo });
          return;
        }

        if (cmd === 'head' || cmd === 'tail') {
          const allLines = node.readText().split('\n');
          const sliced = cmd === 'head' ? allLines.slice(0, 6) : allLines.slice(-6);
          printHtml(escapeHtml(sliced.join('\n')), { echoCmd: echo });
          return;
        }

        printHtml(node.readHtml(), { echoCmd: echo });
        return;
      }

      case 'grep': {
        const pattern = args[0];
        if (!pattern) {
          printHtml(`<span class="t-dim">Usage: grep &lt;pattern&gt;</span>`, { echoCmd: echo });
          return;
        }
        const re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        const home = resolveNode(fsRoot, '/home/guest');
        const filesToSearch = [
          ...Object.values(home.children).filter((n) => n.type === 'file' && !n.hidden).map((n) => ({ path: n.name, node: n })),
          ...Object.values(home.children.projects.children).map((n) => ({ path: `projects/${n.name}`, node: n }))
        ];

        const hits = [];
        for (const item of filesToSearch) {
          for (const line of item.node.readText().split('\n')) {
            if (re.test(line)) {
              re.lastIndex = 0;
              const highlighted = escapeHtml(line).replace(re, (m) => `<span class="grep-hit">${m}</span>`);
              hits.push(`<span class="t-amber">${escapeHtml(item.path)}</span><span class="t-dim">:</span> ${highlighted}`);
            }
          }
        }
        printHtml(
          hits.length ? hits.slice(0, 20).join('\n') : `<span class="t-dim">No matches for "${escapeHtml(pattern)}".</span>`,
          { echoCmd: echo }
        );
        return;
      }

      case 'star':
      case 'clap': {
        const query = (args[0] || '').replace(/\.md$/, '').toLowerCase();
        if (!query) {
          printHtml(`<span class="t-dim">Usage: star &lt;project-slug&gt;</span>`, { echoCmd: echo });
          return;
        }
        const match = state.projects.find(
          (pr) => pr.slug.toLowerCase().includes(query) || pr.title.toLowerCase().includes(query)
        );
        if (!match) {
          printHtml(`<span class="t-red">star: project '${escapeHtml(query)}' not found.</span>`, { echoCmd: echo });
          return;
        }
        try {
          const updated = await api.clapProject(match.id);
          match.claps = updated.claps;
          state.stats.totalClaps += 1;
          printHtml(
            `<span class="t-green">Recorded star for ${escapeHtml(match.title)} (total: ${updated.claps}).</span>`,
            { echoCmd: echo }
          );
        } catch (err) {
          printHtml(`<span class="t-red">error: ${escapeHtml(err.message)}</span>`, { echoCmd: echo });
        }
        return;
      }

      case 'sign': {
        printHtml(`<span class="t-dim">Appending a note to ~/guestbook.log (Ctrl+C to cancel)</span>`, { echoCmd: echo });
        startInteractive(
          [
            { key: 'authorName', prompt: 'Name:    ', required: true, placeholder: 'Your name' },
            { key: 'authorCity', prompt: 'City:    ', required: true, placeholder: 'City or location' },
            { key: 'message', prompt: 'Message: ', required: true, placeholder: 'Write a brief note...' }
          ],
          async (data) => {
            const entry = await api.postGuestbook(data);
            state.guestbook.unshift(entry);
            state.stats.guestbookCount += 1;
            printHtml(
              `<span class="t-green">Saved entry #${entry.id}.</span> <span class="t-dim">Run <span class="t-amber">cat guestbook.log</span> to view.</span>`
            );
          }
        );
        return;
      }

      case 'mail':
      case 'wire':
      case 'contact': {
        printHtml(`<span class="t-dim">Composing private message (Ctrl+C to cancel)</span>`, { echoCmd: echo });
        startInteractive(
          [
            { key: 'senderName', prompt: 'Name:    ', required: true, placeholder: 'Your name' },
            { key: 'senderEmail', prompt: 'Email:   ', required: true, placeholder: 'you@example.com' },
            { key: 'subject', prompt: 'Subject: ', required: true, placeholder: 'Topic or project' },
            { key: 'budget', prompt: 'Scope:   ', required: false, defaultValue: 'General Inquiry', placeholder: 'Optional (Enter to skip)' },
            { key: 'message', prompt: 'Message: ', required: true, placeholder: 'Write your message...' }
          ],
          async (data) => {
            await api.postInquiry(data);
            printHtml(`<span class="t-green">Message delivered to private inbox.</span>`);
          }
        );
        return;
      }

      case 'sudo':
      case 'su':
      case 'login':
      case 'sysop': {
        if (isRoot) {
          printHtml(
            `<span class="t-green">Already in admin mode (read/write).</span> ` +
              `Commands: <span class="t-amber">admin</span> &middot; <span class="t-amber">edit about</span> &middot; <span class="t-amber">new project</span> &middot; <span class="t-amber">inbox</span> &middot; <span class="t-amber">logout</span>`,
            { echoCmd: echo }
          );
          return;
        }
        const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
        printHtml(
          `<span class="t-dim">Admin login${isLocal ? ' (local dev password: pressroom76)' : ''}</span>`,
          { echoCmd: echo }
        );
        startInteractive(
          [{ key: 'password', prompt: 'Password: ', required: true, secret: true }],
          async ({ password }) => {
            await api.login(password);
            isRoot = true;
            if (welcomeEl && !welcomeEl.hidden) renderPinnedWelcome();
            updatePrompt();
            printHtml(
              `<span class="t-green">Admin mode active (read/write).</span> ` +
                `Commands: <span class="t-amber">admin</span> &middot; <span class="t-amber">edit about</span> &middot; <span class="t-amber">new project</span> &middot; <span class="t-amber">inbox</span> &middot; <span class="t-amber">welcome</span> &middot; <span class="t-amber">logout</span>`
            );
          }
        );
        return;
      }

      case 'admin':
      case 'sysop-ui': {
        if (!requireAdminCmd(cmd, echo)) return;
        printHtml(`<span class="t-dim">Opening admin panel...</span>`, { echoCmd: echo });
        onOpenSysopUi('profile', null);
        return;
      }

      case 'edit':
      case 'nano':
      case 'vim': {
        if (!requireAdminCmd(cmd, echo)) return;
        const target = (args[0] || 'profile').toLowerCase();
        if (target.includes('exp') || target.includes('cv')) {
          printHtml(`<span class="t-dim">Opening experience editor...</span>`, { echoCmd: echo });
          onOpenSysopUi('experience', null);
          return;
        }
        if (target.includes('guest')) {
          printHtml(`<span class="t-dim">Opening guestbook moderation...</span>`, { echoCmd: echo });
          onOpenSysopUi('guestbook', null);
          return;
        }
        if (target.includes('inbox') || target.includes('mail')) {
          printHtml(`<span class="t-dim">Opening inbox...</span>`, { echoCmd: echo });
          onOpenSysopUi('inquiries', null);
          return;
        }
        if (target.includes('project') || target.endsWith('.md')) {
          const slug = target.replace(/^.*projects\//, '').replace(/\.md$/, '');
          const match = state.projects.find((pr) => pr.slug === slug);
          printHtml(`<span class="t-dim">Opening project editor${match ? ` (${escapeHtml(match.title)})` : ''}...</span>`, { echoCmd: echo });
          onOpenSysopUi('projects', match?.id ?? null);
          return;
        }
        printHtml(`<span class="t-dim">Opening profile &amp; about editor...</span>`, { echoCmd: echo });
        onOpenSysopUi('profile', null);
        return;
      }

      case 'new':
      case 'add': {
        if (!requireAdminCmd(cmd, echo)) return;
        const what = (args[0] || 'project').toLowerCase();
        if (what.startsWith('exp')) {
          printHtml(`<span class="t-dim">Opening experience editor to add an entry...</span>`, { echoCmd: echo });
          onOpenSysopUi('experience', null);
          return;
        }
        printHtml(`<span class="t-dim">Creating a new project in SQLite (Ctrl+C to cancel)</span>`, { echoCmd: echo });
        startInteractive(
          [
            { key: 'title', prompt: 'Title:      ', required: true, placeholder: 'Project title' },
            { key: 'subtitle', prompt: 'Subtitle:   ', required: true, placeholder: 'Short tagline' },
            { key: 'category', prompt: 'Category:   ', required: false, defaultValue: 'Web Systems', placeholder: 'Web Systems' },
            { key: 'year', prompt: 'Year:       ', required: false, defaultValue: '2026', placeholder: '2026' },
            { key: 'techStack', prompt: 'Tech Stack: ', required: false, defaultValue: 'Node.js, SQLite', placeholder: 'Comma separated' },
            { key: 'summary', prompt: 'Summary:    ', required: true, placeholder: '1-2 sentence overview' },
            { key: 'story', prompt: 'Details:    ', required: true, placeholder: 'Full description' }
          ],
          async (data) => {
            const created = await api.createProject({
              ...data,
              client: 'Independent',
              role: state.profile.role_title,
              pullQuote: data.subtitle,
              motif: 'sunburst',
              palette: 'terracotta'
            });
            await onRefreshData();
            printHtml(
              `<span class="t-green">Published ~/projects/${escapeHtml(created.slug)}.md.</span> <span class="t-dim">Run <span class="t-amber">cat projects/${escapeHtml(created.slug)}.md</span> to read.</span>`
            );
          }
        );
        return;
      }

      case 'inbox': {
        if (!requireAdminCmd('inbox', echo)) return;
        try {
          if (args[0] === 'rm' && args[1]) {
            await api.deleteInquiry(Number(args[1]));
            printHtml(`<span class="t-green">Deleted inquiry #${escapeHtml(args[1])}.</span>`, { echoCmd: echo });
            return;
          }
          if (args[0] === 'read' && args[1]) {
            await api.markInquiry(Number(args[1]), true);
            printHtml(`<span class="t-green">Marked inquiry #${escapeHtml(args[1])} as read.</span>`, { echoCmd: echo });
            return;
          }
          const { inquiries } = await api.listInquiries();
          if (!inquiries.length) {
            printHtml(`<span class="t-dim">Inbox empty (0 messages).</span>`, { echoCmd: echo });
            return;
          }
          const rows = inquiries
            .map(
              (q) =>
                `<span class="${q.is_read ? 't-dim' : 't-amber t-bold'}">[#${q.id} ${q.is_read ? 'read' : 'new'}]</span> <span class="t-white t-bold">${escapeHtml(q.subject)}</span> <span class="t-dim">&lt;${escapeHtml(q.sender_email)}&gt;</span>\n    ${escapeHtml(q.message)}`
            )
            .join('\n\n');
          printHtml(rows, { echoCmd: echo });
        } catch (err) {
          printHtml(`<span class="t-red">error: ${escapeHtml(err.message)}</span>`, { echoCmd: echo });
        }
        return;
      }

      case 'guestbook': {
        if (args[0] === 'rm' && args[1]) {
          if (!isRoot) {
            printHtml(`<span class="t-red">guestbook rm: permission denied.</span>`, { echoCmd: echo });
            return;
          }
          try {
            await api.deleteGuestbook(Number(args[1]));
            await onRefreshData();
            printHtml(`<span class="t-green">Removed guestbook entry #${escapeHtml(args[1])}.</span>`, { echoCmd: echo });
          } catch (err) {
            printHtml(`<span class="t-red">error: ${escapeHtml(err.message)}</span>`, { echoCmd: echo });
          }
          return;
        }
        await execute('cat ~/guestbook.log', { silentEcho: false });
        return;
      }

      case 'rm': {
        const target = args.find((a) => !a.startsWith('-'));
        if (!target) {
          printHtml(`<span class="t-dim">Usage: rm projects/&lt;slug&gt;.md</span>`, { echoCmd: echo });
          return;
        }
        const absPath = normalizePath(cwd, target);
        const node = resolveNode(fsRoot, absPath);
        if (!node) {
          printHtml(`<span class="t-red">rm: cannot remove '${escapeHtml(target)}': No such file</span>`, { echoCmd: echo });
          return;
        }
        if (!isRoot) {
          printHtml(`<span class="t-red">rm: permission denied (run 'sudo login' first).</span>`, { echoCmd: echo });
          return;
        }
        if (!node.project) {
          printHtml(`<span class="t-red">rm: '${escapeHtml(target)}' is read-only.</span>`, { echoCmd: echo });
          return;
        }
        try {
          await api.deleteProject(node.project.id);
          await onRefreshData();
          printHtml(`<span class="t-green">Removed ${escapeHtml(target)}.</span>`, { echoCmd: echo });
        } catch (err) {
          printHtml(`<span class="t-red">error: ${escapeHtml(err.message)}</span>`, { echoCmd: echo });
        }
        return;
      }

      case 'logout':
      case 'exit': {
        if (isRoot) {
          await api.logout();
          isRoot = false;
          if (welcomeEl && !welcomeEl.hidden) renderPinnedWelcome();
          updatePrompt();
          printHtml(`<span class="t-dim">Logged out — switched to guest (read-only) mode. Run <span class="t-amber">welcome</span> to refresh.</span>`, { echoCmd: echo });
        } else {
          printHtml(`<span class="t-dim">Currently in guest (read-only) mode. Run <span class="t-amber">login</span> for admin access.</span>`, { echoCmd: echo });
        }
        return;
      }

      default: {
        printHtml(
          `<span class="t-dim">Command not found: <span class="t-white">${escapeHtml(cmd)}</span> &mdash; run <span class="t-amber">help</span> or <span class="t-amber">welcome</span>.</span>`,
          { echoCmd: echo }
        );
      }
    }
  }

  function autocomplete(currentValue) {
    if (interactiveFlow) return currentValue;
    const parts = currentValue.split(/\s+/);
    if (parts.length <= 1) {
      const prefix = (parts[0] || '').toLowerCase();
      const matches = COMMAND_LIST.filter((c) => c.startsWith(prefix));
      if (matches.length === 1) return matches[0] + ' ';
      if (matches.length > 1) {
        printHtml(`<span class="t-dim">${matches.join('   ')}</span>`);
      }
      return currentValue;
    }

    const last = parts[parts.length - 1];
    const slashIdx = last.lastIndexOf('/');
    const dirPart = slashIdx === -1 ? '' : last.slice(0, slashIdx + 1);
    const basePart = slashIdx === -1 ? last : last.slice(slashIdx + 1);

    const fsRoot = getFS();
    const searchDirPath = normalizePath(cwd, dirPart || cwd);
    const dirNode = resolveNode(fsRoot, searchDirPath);
    if (!dirNode || dirNode.type !== 'dir') return currentValue;

    const names = Object.values(dirNode.children)
      .filter((c) => !c.hidden || basePart.startsWith('.'))
      .map((c) => (c.type === 'dir' ? `${c.name}/` : c.name))
      .filter((name) => name.startsWith(basePart));

    if (names.length === 1) {
      parts[parts.length - 1] = dirPart + names[0];
      return parts.join(' ');
    }
    if (names.length > 1) {
      printHtml(`<span class="t-dim">${names.map(escapeHtml).join('   ')}</span>`);
    }
    return currentValue;
  }

  function navigateHistory(dir) {
    if (interactiveFlow || !cmdHistory.length) return null;
    if (dir === 'up') {
      historyIdx = Math.max(0, historyIdx - 1);
      return cmdHistory[historyIdx];
    }
    if (dir === 'down') {
      historyIdx = Math.min(cmdHistory.length, historyIdx + 1);
      return cmdHistory[historyIdx] ?? '';
    }
    return null;
  }

  async function syncAuthStatus() {
    try {
      const res = await api.authStatus();
      isRoot = Boolean(res.authenticated);
      updatePrompt();
    } catch {
      isRoot = false;
    }
  }

  function setAdminState(authed) {
    isRoot = Boolean(authed);
    if (welcomeEl && !welcomeEl.hidden) renderPinnedWelcome();
    updatePrompt();
  }

  function isLiveMonitorActive() {
    return liveSession?.kind === 'top';
  }

  return {
    runBootSequence,
    execute,
    autocomplete,
    navigateHistory,
    cancelInteractive,
    syncAuthStatus,
    setAdminState,
    isLiveMonitorActive,
    updatePrompt
  };
}
