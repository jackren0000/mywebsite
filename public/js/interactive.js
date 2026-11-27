import { escapeHtml } from './fs.js?v=18';

/**
 * Answers recruiter / visitor questions about Sihan Ren using real resume,
 * elevator pitch, and behavioral story facts.
 */
export function answerQuestionAboutSihan(rawQuestion, state) {
  const q = String(rawQuestion || '').toLowerCase().trim();
  const p = state.profile;

  if (!q || q === 'help' || q === 'topics') {
    return [
      `<span class="t-amber">ASK SIHAN'S NODE — EXAMPLE QUESTIONS:</span>`,
      `  &middot; who are you / elevator pitch`,
      `  &middot; why linux?`,
      `  &middot; tell me about the amex kaggle project`,
      `  &middot; tell me about medhack / bin app / robot / matilda`,
      `  &middot; what are your aws certifications &amp; skills?`,
      `  &middot; work rights / visa / location / education`,
      `  &middot; current role at telus`
    ].join('\n');
  }

  if (/(visa|work right|citizen|sponsor|stay|2028|australia)/.test(q)) {
    return `Sihan holds full Australian work rights with his visa secured through <span class="t-green">July 2028</span>, based in <span class="t-white">${escapeHtml(p.location)}</span>, and ready for long-term AI/ML, data, or cloud engineering roles.`;
  }

  if (/(linux|terminal|cli|ifconfig|rabbit hole|why.*web)/.test(q)) {
    return `Sihan fell down the Linux rabbit hole while leading software and electrical setup on an autonomous robot at Monash. Linux felt like a "familiar stranger" compared to macOS/Windows — he taught himself systematically with open-source courses and daily drills (<span class="t-amber">ls</span>, <span class="t-amber">cat</span>, <span class="t-amber">ifconfig</span>, pipes), which led straight into cloud servers and this self-hosted Linux node.`;
  }

  if (/(amex|kaggle|credit|default|lightgbm|multicollinear|dataset)/.test(q)) {
    return `In the <span class="t-white">American Express Credit Default Prediction</span> Kaggle competition, Sihan tackled millions of time-series records across ~190 features. His EDA uncovered 25+ columns with &gt;70% missing values and 119 multicollinear pairs (r &gt; 0.7). He engineered static customer profiles with <span class="t-amber">pandas groupby().agg()</span>, pruned redundant features, and trained <span class="t-green">5-fold stratified LightGBM</span> with the custom competition metric. (Run <span class="t-amber">cat projects/amex-default-ml.md</span>)`;
  }

  if (/(medhack|hackathon|2nd|second|delegate|delegat|pitch|storyteller)/.test(q)) {
    return `At <span class="t-white">Monash MedHack 2024</span> (4-day medical hackathon), Sihan led a cross-functional team building an assistive-communication app for children with communication barriers. By identifying a teammate's visual storytelling strength and empowering her to own the pitch and Gantt tracking while engineers built the prototype, the team won <span class="t-green">2nd Place</span>. (Run <span class="t-amber">cat projects/medhack-assistive-app.md</span>)`;
  }

  if (/(bin|apple|ios|app store|council|suburb)/.test(q)) {
    return `After struggling to look up Melbourne bin collection nights while cleaning a rental house, Sihan built and shipped a location-aware <span class="t-white">Bin Collection iOS App</span> to the Apple App Store that maps a resident's location to their local council and updates schedules automatically. (Run <span class="t-amber">cat projects/suburb-bin-app.md</span>)`;
  }

  if (/(robot|monash|vision|cv|ultrasonic|simulat|failure|fail|decision)/.test(q)) {
    return `On Monash autonomous navigation robot projects, Sihan: (1) cut physical testing bottlenecks by <span class="t-green">~50%</span> by introducing a simulation-first tuning strategy, and (2) led a data-backed pivot from ultrasonic sensors to <span class="t-white">Computer Vision</span> by mapping unknowns, testing on a toy dataset, and securing a unanimous anonymous team vote. (Run <span class="t-amber">cat projects/cv-nav-robot.md</span>)`;
  }

  if (/(matilda|viz|visual|sydney|top 15)/.test(q)) {
    return `Sihan placed <span class="t-green">Top 15</span> in The University of Sydney's <span class="t-white">Matilda Data Visualization Competition</span> (Oct 2023), crafting clear, accessible visual narratives on mental health and substance use data. (Run <span class="t-amber">cat projects/matilda-dataviz-top15.md</span>)`;
  }

  if (/(aws|cert|cloud|deepracer|scholarship|summer school|gcp)/.test(q)) {
    return `Sihan holds both <span class="t-green">AWS Certified Machine Learning – Specialty</span> and <span class="t-green">AWS Certified AI Practitioner</span>, earned the global <span class="t-white">AWS AI &amp; ML Scholarship</span> (training an RL autonomous vehicle in AWS DeepRacer), attended <span class="t-white">Amazon ANZ ML Summer School 2024</span>, and self-hosts this full-stack Node.js + SQLite app for GCP Compute Engine.`;
  }

  if (/(telus|current|job|work|analyst|experience|intern|kpmg|cognizant)/.test(q)) {
    return `Since April 2025, Sihan has worked remotely as a <span class="t-white">Data Analyst at TELUS Digital AI</span> (Melbourne, VIC), pulling messy operational metrics into clear dashboards that guide resourcing calls. Previously he completed Cognizant ML and KPMG Data Analytics virtual internships and spent 4 years as a Research Assistant at Central South University. (Run <span class="t-amber">cat experience.log</span>)`;
  }

  if (/(edu|degree|university|monash|csu|central south|wam|ielts|language|mandarin)/.test(q)) {
    return `Sihan graduated in September 2024 with a <span class="t-white">double engineering degree</span>: B.Eng (Honours) in Robotics &amp; Mechatronics (AI Stream) from <span class="t-amber">Monash University</span> and B.Eng in Mechatronics from <span class="t-amber">Central South University (Project 985)</span>, with WAM 70, IELTS 8.0, and bilingual English &amp; Mandarin fluency.`;
  }

  if (/(contact|email|github|reach|hire)/.test(q)) {
    return `Reach Sihan at <span class="t-amber">${escapeHtml(p.email)}</span>, view code at <a class="tty-url" href="${escapeHtml(p.github_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(p.github_url)}</a>, or run <span class="t-amber">mail</span> right here to drop a message into his private SQLite inbox.`;
  }

  if (/(who|about|pitch|intro|hello|hi|summary)/.test(q)) {
    return `<span class="t-white">${escapeHtml(p.owner_name)}</span> is a double-degree mechatronics engineer (Monash &amp; Project 985 CSU) who swapped soldering irons for servers — combining <span class="t-green">AWS-certified ML/cloud engineering</span>, <span class="t-white">data visualization</span>, and hands-on product building. Run <span class="t-amber">1</span> for his full dossier or <span class="t-amber">2</span> for all ${state.projects.length} projects.`;
  }

  return `<span class="t-dim">No exact dossier match for "${escapeHtml(rawQuestion)}". Try asking about: <span class="t-amber">linux</span>, <span class="t-amber">amex</span>, <span class="t-amber">medhack</span>, <span class="t-amber">bin app</span>, <span class="t-amber">robot</span>, <span class="t-amber">aws</span>, <span class="t-amber">telus</span>, <span class="t-amber">education</span>, or <span class="t-amber">visa</span> — or run <span class="t-amber">grep ${escapeHtml(q.split(/\s+/)[0])}</span>.</span>`;
}

/**
 * Generates a 4-digit unique-digit secret code for the Node #07 Cipher Lock mini-game.
 */
export function createCipherGame() {
  const digits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  for (let i = digits.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [digits[i], digits[j]] = [digits[j], digits[i]];
  }
  const secret = digits.slice(0, 4).join('');
  return {
    secret,
    attempts: 0,
    maxAttempts: 6,
    evaluate(guess) {
      let exact = 0;
      let misplaced = 0;
      for (let i = 0; i < 4; i++) {
        if (guess[i] === secret[i]) exact += 1;
        else if (secret.includes(guess[i])) misplaced += 1;
      }
      this.attempts += 1;
      return {
        exact,
        misplaced,
        won: exact === 4,
        lost: exact !== 4 && this.attempts >= this.maxAttempts,
        remaining: this.maxAttempts - this.attempts
      };
    }
  };
}

/**
 * Renders one live frame of the interactive `top` process & node monitor.
 */
export function renderTopFrame({ state, bootTime, userName, isRoot, vaultUnlocked }) {
  const upSecs = Math.floor((Date.now() - bootTime) / 1000);
  const mins = Math.floor(upSecs / 60);
  const rem = upSecs % 60;
  const clock = new Date().toTimeString().slice(0, 8);
  const cpuNode = (0.3 + Math.random() * 0.9).toFixed(1);
  const cpuCaddy = (0.1 + Math.random() * 0.4).toFixed(1);
  const memUsed = Math.round(116 + Math.random() * 6);
  const feedCount = (state.feeds?.items || []).length;

  return [
    `<span class="t-white t-bold">top - ${clock} up ${mins}m ${String(rem).padStart(2, '0')}s,  1 user,  load average: 0.04, 0.03, 0.01</span>`,
    `Tasks:   5 total,   1 running,   4 sleeping   |  Vault: ${vaultUnlocked ? '<span class="t-green">UNLOCKED</span>' : '<span class="t-amber">SEALED</span>'}`,
    `MiB Mem:  972.0 total,  ${(972 - memUsed - 210).toFixed(1)} free,  ${memUsed}.0 used,  210.0 buff/cache`,
    `Archive:  ${state.stats.views} visits  |  ${state.projects.length} projects  |  ${state.stats.totalClaps} stars  |  ${feedCount} wire items`,
    ``,
    `<span class="t-amber">  PID USER      %CPU  %MEM  STATE  COMMAND</span>`,
    `    1 root       0.0   0.4  S      /sbin/init`,
    `  412 caddy      ${cpuCaddy.padStart(4)}   1.9  S      caddy run --config /etc/caddy/Caddyfile`,
    `  518 node       ${cpuNode.padStart(4)}   3.4  R      node server/index.js (sqlite-wal)`,
    `  604 wire       0.1   0.6  S      wire-intercept (hn + r/Startup_Ideas)`,
    `  902 ${(isRoot ? 'admin' : userName).padEnd(9)}  0.0   0.3  S      -bash (tty1)`,
    ``,
    `<span class="t-dim">[LIVE MONITOR — refreshes every 1s · press 'q' or Ctrl+C to exit]</span>`
  ].join('\n');
}
