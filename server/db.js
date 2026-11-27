import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function createDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      publication_name TEXT NOT NULL,
      issue_label TEXT NOT NULL,
      price_label TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      role_title TEXT NOT NULL,
      location TEXT NOT NULL,
      availability TEXT NOT NULL,
      hero_kicker TEXT NOT NULL,
      hero_headline TEXT NOT NULL,
      hero_deck TEXT NOT NULL,
      bio_lead TEXT NOT NULL,
      bio_body TEXT NOT NULL,
      email TEXT NOT NULL,
      github_url TEXT NOT NULL,
      linkedin_url TEXT NOT NULL,
      twitter_url TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      page_num TEXT NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      category TEXT NOT NULL,
      year TEXT NOT NULL,
      client TEXT NOT NULL,
      role TEXT NOT NULL,
      summary TEXT NOT NULL,
      story TEXT NOT NULL,
      pull_quote TEXT NOT NULL,
      tech_stack TEXT NOT NULL,
      motif TEXT NOT NULL DEFAULT 'sunburst',
      palette TEXT NOT NULL DEFAULT 'terracotta',
      live_url TEXT NOT NULL DEFAULT '',
      repo_url TEXT NOT NULL DEFAULT '',
      featured INTEGER NOT NULL DEFAULT 0,
      claps INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS experience (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      period TEXT NOT NULL,
      role TEXT NOT NULL,
      organization TEXT NOT NULL,
      location TEXT NOT NULL,
      highlights TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS guestbook (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_name TEXT NOT NULL,
      author_city TEXT NOT NULL,
      message TEXT NOT NULL,
      approved INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_name TEXT NOT NULL,
      sender_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      budget TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS page_views (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      count INTEGER NOT NULL DEFAULT 1976
    );

    CREATE TABLE IF NOT EXISTS feed_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL,
      origin TEXT NOT NULL,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      discuss_url TEXT NOT NULL,
      score INTEGER NOT NULL DEFAULT 0,
      comments INTEGER NOT NULL DEFAULT 0,
      author TEXT NOT NULL DEFAULT '',
      fetched_at TEXT NOT NULL
    );
  `);

  seedInitialData(db);
  return db;
}

function seedInitialData(db) {
  const now = new Date().toISOString();

  const existingViews = db.prepare('SELECT count FROM page_views WHERE id = 1').get();
  if (!existingViews) {
    db.prepare('INSERT INTO page_views (id, count) VALUES (1, 1976)').run();
  }

  const existingProfile = db.prepare('SELECT id FROM profile WHERE id = 1').get();
  if (!existingProfile) {
    db.prepare(`
      INSERT INTO profile (
        id, publication_name, issue_label, price_label, owner_name, role_title,
        location, availability, hero_kicker, hero_headline, hero_deck,
        bio_lead, bio_body, email, github_url, linkedin_url, twitter_url, updated_at
      ) VALUES (
        1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      )
    `).run(
      'SIHAN REN',
      'NODE #07 • MELBOURNE, AU',
      'SELF-HOSTED ON GCP VM',
      'Sihan Ren',
      'AI/ML & Cloud Engineer · Data Analyst',
      'Melbourne, VIC (Windsor 3181)',
      'OPEN TO ROLES · VISA TO JULY 2028',
      'UNLISTED ARCHIVE // ML · CLOUD · DATA',
      'Swapped soldering irons for servers — turning raw data and cloud ML into real-world decisions.',
      'Double-degree Mechatronics & Robotics Engineer (Monash University Honours AI Stream & Project 985 Central South University), AWS Certified ML Specialty & AI Practitioner, currently Data Analyst at TELUS Digital AI.',
      'Over the last four years I have combined machine learning, data visualization, and cloud engineering to turn messy datasets into clear decisions. Currently a remote Data Analyst at TELUS Digital AI, I build metrics pipelines and dashboards that guide resourcing calls and speed up time-to-insight.',
      'I am driven by curiosity and looking under the hood — whether falling down the Linux rabbit hole while programming an autonomous robot, shipping a suburb bin-collection app to the Apple App Store, cracking the Top 15 in the Matilda Data-Viz Competition, or training LightGBM models on industrial-scale financial data. With full Australian work rights through July 2028, I am ready to build people-first AI and cloud products long-term.',
      'sihanren409@gmail.com',
      'https://github.com/jackren0000',
      '',
      '',
      now
    );
  }

  const projectCount = db.prepare('SELECT COUNT(*) AS cnt FROM projects').get().cnt;
  if (projectCount === 0) {
    const insertProject = db.prepare(`
      INSERT INTO projects (
        slug, page_num, title, subtitle, category, year, client, role,
        summary, story, pull_quote, tech_stack, motif, palette,
        live_url, repo_url, featured, claps, sort_order, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedProjects = [
      [
        'amex-default-ml',
        'FILE 01',
        'AMEX Credit Default ML Pipeline',
        'End-to-end LightGBM pipeline on industrial-scale time-series behavioral data',
        'Machine Learning',
        '2025',
        'Kaggle Competition',
        'ML Engineer',
        'Engineered static customer profiles across 190 noisy time-series features, resolved >70% missingness and 119 multicollinear pairs, and trained 5-fold stratified LightGBM with a custom evaluation metric.',
        'The American Express Credit Default Prediction challenge required predicting credit default across millions of customer time-series records with nearly 200 raw behavioral features. Thorough Exploratory Data Analysis uncovered over 25 columns missing more than 70% of values (some exceeding 90%) alongside 119 unique pairs of highly correlated features (r > 0.7).\n\nTo tame the temporal complexity, I transformed each customer history into a rich static profile via pandas groupby().agg() — computing mean, std, min, max, and last values for numerical signals plus count and nunique for categoricals. After pruning high-null and redundant multicollinear features, I trained LightGBM under 5-fold stratified cross-validation with the competition custom evaluation metric directly integrated into the training loop.',
        'Real-world ML is won in EDA and disciplined feature engineering long before tuning hyperparameters.',
        JSON.stringify(['Python', 'LightGBM', 'Pandas', 'Stratified K-Fold', 'EDA', 'Feature Engineering']),
        'checker',
        'terracotta',
        '',
        'https://github.com/jackren0000',
        1,
        42,
        1,
        now
      ],
      [
        'medhack-assistive-app',
        'FILE 02',
        'MedHack Assistive Communication App',
        '2nd Place medical hackathon prototype helping children with communication barriers',
        'AI & Product',
        '2024',
        'Monash University MedHack',
        'Team Lead & Developer',
        'Led a cross-functional team in a 4-day medical hackathon to design, build, and pitch an assistive-communication app for children, earning 2nd Place.',
        'During Monash University MedHack 2024, our team had just four days to take a new medical product concept from blank slate to working prototype and judge pitch. Stepping up as team lead, I ran a strengths-mapping kickoff and intentionally freed our strongest visual storyteller from heavy coding so she could own user narrative, Gantt scheduling, and investor-grade pitch design while the engineering sub-team built the prototype.\n\nThrough structured technical syncs between engineering and design, we delivered a focused, compassionate assistive-communication app for children facing speech and communication barriers — winning 2nd Place overall.',
        'Great technical leadership means recognizing and empowering each teammate’s sharpest strength.',
        JSON.stringify(['Rapid Prototyping', 'UI/UX', 'Product Strategy', 'Cross-Functional Leadership']),
        'sunburst',
        'mustard',
        '',
        'https://github.com/jackren0000',
        1,
        38,
        2,
        now
      ],
      [
        'suburb-bin-app',
        'FILE 03',
        'Melbourne Bin Collection iOS App',
        'Location-aware council waste schedule app shipped to the Apple App Store',
        'Mobile & Apps',
        '2025',
        'Independent App Store Release',
        'Creator & Developer',
        'Built and published an iOS app that detects a resident’s location, maps it to the right Victorian city council, and automatically surfaces upcoming bin collection dates.',
        'The idea came from a real everyday annoyance: while helping clean a rental house in Melbourne, even Google could not give a direct answer for which bin went out on which night — residents had to hunt through individual council websites and manually enter addresses.\n\nI designed and built a clean iOS application that resolves user location to the corresponding local council, fetches and updates collection schedules automatically, and shipped it directly to the Apple App Store so residents can check their bin night in seconds.',
        'The best side projects start by deleting a real friction you hit in everyday life.',
        JSON.stringify(['iOS', 'Geolocation', 'Council Data Mapping', 'Apple App Store']),
        'waves',
        'olive',
        '',
        'https://github.com/jackren0000',
        0,
        31,
        3,
        now
      ],
      [
        'cv-nav-robot',
        'FILE 04',
        'Autonomous CV Navigation Robot',
        'From-scratch Monash Honours robot powered by simulation-first testing & computer vision',
        'Robotics & Linux',
        '2024',
        'Monash University Engineering',
        'Team Lead (Software & Electrical)',
        'Led software and electrical architecture for an autonomous navigational robot, cutting testing time by 50% with simulation-first tuning and guiding a unanimous pivot to Computer Vision.',
        'Tasked with building a fully functional autonomous navigational robot from scratch across hardware, Linux software, and AI, our team hit two major bottlenecks: slow physical lab testing and a tough sensor decision between safe ultrasonic sensors versus higher-reward Computer Vision.\n\nFirst, I introduced a simulation-first workflow after investigating how remote cohorts stayed ahead — cutting real-world tuning time by nearly 50%. Second, I structured a data-backed decision framework: mapping risks and unknowns, validating CV on a fast toy dataset, and running an anonymous team vote that unanimously backed Computer Vision. Working on this robot also sparked my deep dive into Linux internals (`ls`, `cat`, `ifconfig`, pipes) and server engineering.',
        'When facing uncertainty, pair a fast prototype experiment with transparent team alignment.',
        JSON.stringify(['Linux', 'Computer Vision', 'Robotics', 'Simulation', 'Python', 'Embedded Systems']),
        'rings',
        'espresso',
        '',
        'https://github.com/jackren0000',
        0,
        35,
        4,
        now
      ],
      [
        'matilda-dataviz-top15',
        'FILE 05',
        'Matilda Data-Viz Competition (Top 15)',
        'Interactive visual storytelling on mental health & substance use narratives',
        'Data & Viz',
        '2023',
        'The University of Sydney',
        'Data Analyst & Storyteller',
        'Placed Top 15 out of high-caliber national entries by translating complex mental health and substance use datasets into clear, human-centered visual narratives.',
        'Hosted by the Matilda Centre at The University of Sydney, this competition challenged analysts to communicate nuanced mental health and substance use research responsibly and clearly.\n\nBy focusing on clean visual hierarchy, accessible framing, and transparent statistical context rather than cluttered charts, my entry cracked the Top 15 — reinforcing my focus on turning complex data into stories stakeholders immediately understand.',
        'Clarity beats chart clutter — good data visualization respects the reader’s attention.',
        JSON.stringify(['Data Visualization', 'Statistical Storytelling', 'Analytics', 'Public Health Data']),
        'arch',
        'terracotta',
        '',
        'https://github.com/jackren0000',
        0,
        27,
        5,
        now
      ],
      [
        'aws-deepracer-rl',
        'FILE 06',
        'AWS DeepRacer & AI Engineering Labs',
        'Reinforcement learning autonomous racer + AWS AI/ML Scholarship & IBM AI Engineering',
        'Cloud & ML',
        '2024',
        'Amazon Web Services / IBM',
        'AWS AI & ML Scholar',
        'Awarded the global AWS AI & ML Scholarship and selected for Amazon ANZ ML Summer School 2024; trained an autonomous RL agent in AWS DeepRacer and completed IBM AI Engineering.',
        'Selected among global applicants for the AWS AI & ML Scholarship and invited to the Amazon ANZ Machine Learning Summer School 2024, I trained and tuned reinforcement learning reward functions for an autonomous vehicle in AWS DeepRacer — later earning both AWS Certified Machine Learning – Specialty and AWS Certified AI Practitioner certifications.\n\nAlongside AWS cloud pipelines, I completed the IBM AI Engineering Specialization and Google Data Analytics Specialization, publishing hands-on deep learning and ML engineering notebooks on GitHub.',
        'Strong cloud fundamentals turn ML experiments into dependable production systems.',
        JSON.stringify(['AWS ML Specialty', 'Reinforcement Learning', 'AWS DeepRacer', 'PyTorch / Keras', 'Cloud Pipelines']),
        'stripes',
        'olive',
        '',
        'https://github.com/jackren0000/IBM-AI-Engineering-Specialization',
        0,
        33,
        6,
        now
      ]
    ];

    for (const row of seedProjects) {
      insertProject.run(...row);
    }
  }

  const expCount = db.prepare('SELECT COUNT(*) AS cnt FROM experience').get().cnt;
  if (expCount === 0) {
    const insertExp = db.prepare(`
      INSERT INTO experience (period, role, organization, location, highlights, sort_order)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const seedExp = [
      [
        '04/2025 — PRESENT',
        'Data Analyst',
        'TELUS Digital AI Data Solutions',
        'Melbourne, VIC (Remote)',
        'Pull messy operational metrics into structured Excel reports and clear dashboards that guide stakeholder resourcing decisions and accelerate time-to-insight.',
        1
      ],
      [
        '2024 — CURRENT',
        'AWS Certified ML Specialty & AI Practitioner',
        'Amazon Web Services (AWS)',
        'Cloud Certifications',
        'Validated end-to-end AWS ML model building, training, tuning, deployment, generative AI best practices, and cloud security/cost architecture. Also selected for Amazon ANZ ML Summer School 2024 & AWS AI & ML Scholarship.',
        2
      ],
      [
        '07/2023',
        'ML & Data Analytics Virtual Internships',
        'Cognizant & KPMG',
        'Virtual / Australia',
        'Performed exploratory data analysis, statistical modeling, operational ML algorithm deployment, and executive insight communication across simulated enterprise engagements.',
        3
      ],
      [
        '09/2018 — 09/2022',
        'Research Assistant',
        'Central South University (Project 985)',
        'Changsha, Hunan',
        'Coordinated research support with faculty, arranged industry visits, acted as faculty-student liaison, and led study groups and academic workshops that measurably improved class performance.',
        4
      ],
      [
        'GRADUATED 09/2024',
        'Double Degree: B.Eng (Hons) Robotics & Mechatronics (AI Stream) + B.Eng Mechatronics',
        'Monash University & Central South University',
        'Melbourne, VIC & Changsha',
        'Selective Monash–CSU exchange (WAM 70, IELTS 8.0). MedHack 2024 2nd Place, Matilda Data-Viz Top 15, IBM AI Engineering & Google Data Analytics Specializations.',
        5
      ]
    ];

    for (const row of seedExp) {
      insertExp.run(...row);
    }
  }

  const guestCount = db.prepare('SELECT COUNT(*) AS cnt FROM guestbook').get().cnt;
  if (guestCount === 0) {
    const insertGuest = db.prepare(`
      INSERT INTO guestbook (author_name, author_city, message, approved, created_at)
      VALUES (?, ?, ?, 1, ?)
    `);

    insertGuest.run(
      'Node #07',
      'Melbourne, VIC',
      'System initialized on GCP-ready Linux stack. Welcome to Sihan Ren’s unlisted terminal archive.',
      now
    );
  }
}
