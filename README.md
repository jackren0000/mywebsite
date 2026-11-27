# THE FOLIO ’76 — Full-Stack 1970s Magazine Portfolio

A full-stack personal portfolio crafted in the style of a **1970s editorial print magazine** (warm newsprint, double-ruled mastheads, drop caps, procedural Bauhaus/op-art cover plates, and two-column article spreads), backed by **Node.js 22** and **SQLite** with zero runtime npm dependencies.

## Features

- **1970s Editorial Design System**: Warm cream paper stock, terracotta/mustard/olive spot colors, Fraunces & Newsreader typography, halftone grain texture, and a print-ready résumé mode (`Print Edition`).
- **Interactive Magazine Spreads**: Filterable project archive with procedural SVG cover plates, a two-column case study reader modal, pull quotes, and persistent **Clip / Appreciation** counters.
- **Public Guestbook ("Letters to the Editor")**: Visitors can publish signed notes persisted in SQLite.
- **Private Commission Desk ("Send a Wire")**: Contact form stored privately in SQLite for review in the Editorial Desk.
- **Built-in Editorial Desk (Admin CMS)**: Click **PRESSROOM** in the masthead to sign in and edit your masthead/bio, create/edit/delete portfolio projects, read commission inquiries, and moderate guestbook letters.
- **Self-Hosted GCP VM Ready**: Includes `Dockerfile`, `docker-compose.yml`, `Caddyfile` (automatic HTTPS), and [DEPLOY_GCP.md](./DEPLOY_GCP.md).

## Local Quickstart

Requires **Node.js 22.5+** (uses built-in `node:sqlite` — no `npm install` required).

```bash
npm start
```

Open **http://localhost:3000** in your browser.

- **Default local Editorial Desk passcode**: `pressroom76` (override with `ADMIN_PASSWORD` in `.env` before deploying).
- **Run automated tests**:

```bash
npm test
```

## Deploying to Google Cloud (GCP) VM

See [DEPLOY_GCP.md](./DEPLOY_GCP.md) for a step-by-step guide to launching on a Google Cloud Compute Engine VM with Docker Compose and Caddy.
