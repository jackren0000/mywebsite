# Deploying THE FOLIO ’76 to a Google Cloud (GCP) Compute Engine VM

This guide walks you through hosting your full-stack portfolio on your own **Google Cloud Compute Engine Linux VM** using Docker Compose and Caddy (for automatic HTTPS).

Because the app uses Node.js 22 and embedded SQLite with zero external build dependencies, it runs comfortably on GCP's smallest **`e2-micro`** VM (eligible for Google Cloud's Always Free tier in supported US regions).

---

## 1. Create Your GCP Compute Engine VM

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and select (or create) a project with billing enabled.
2. Go to **Compute Engine → VM instances** and click **Create Instance**.
3. Configure the VM:
   - **Name**: `folio-vm`
   - **Region**: Pick an Always Free eligible region (`us-west1`, `us-central1`, or `us-east1`) if you want minimal/zero monthly cost, or a region close to your visitors.
   - **Machine type**: `e2-micro` (2 vCPU shared, 1 GB RAM) — or `e2-small` if you want extra headroom.
   - **Boot disk**: Click **Change** → **Ubuntu** → **Ubuntu 24.04 LTS** (x86/64), **Standard persistent disk**, **20–30 GB**.
   - **Firewall**: Check **both**:
     - `[x]` **Allow HTTP traffic** (port 80)
     - `[x]` **Allow HTTPS traffic** (port 443)
4. Click **Create** and wait ~30 seconds for the VM to start.

### Optional: Reserve a Static External IP
So your IP address doesn't change if the VM restarts:
1. Go to **VPC network → IP addresses**.
2. Find your `folio-vm` ephemeral IP and click **Reserve** (or **Promote to static IP address**).
3. If you own a domain name (e.g., `yourname.com`), add an **A record** at your DNS provider pointing `@` (and `www`) to this static IP.

---

## 2. Install Docker on the VM

Click the **SSH** button next to `folio-vm` in the Google Cloud Console to open a browser terminal, then install Docker & Docker Compose:

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
newgrp docker
docker --version && docker compose version
```

---

## 3. Copy Your Code & Configure Environment

Push your project to GitHub (or upload it via SSH/SCP), then clone it onto the VM:

```bash
git clone <YOUR_REPO_URL> ~/retro-portfolio
cd ~/retro-portfolio
cp .env.example .env
```

Generate a strong session secret and update `.env`:

```bash
openssl rand -hex 32
nano .env
```

Set these values in `.env`:

```env
PORT=3000
DB_PATH=/app/data/folio.sqlite
ADMIN_PASSWORD=your-strong-editor-passcode
SESSION_SECRET=paste-the-64-char-hex-string-here
NODE_ENV=production

# Option A: Testing via IP address only (HTTP on port 80)
SITE_ADDRESS=:80

# Option B: Custom domain with automatic Let's Encrypt HTTPS (uncomment once DNS A-record is live)
# SITE_ADDRESS=yourdomain.com
```

> **Note:** When using Option A (`SITE_ADDRESS=:80` over plain HTTP), set `NODE_ENV=development` temporarily so your browser accepts the login cookie over HTTP. Switch `NODE_ENV=production` once your domain + HTTPS (`SITE_ADDRESS=yourdomain.com`) is active!

---

## 4. Launch the Full-Stack App

```bash
mkdir -p data
docker compose up -d --build
```

Verify both containers are healthy:

```bash
docker compose ps
curl -s http://localhost/api/health
```

Visit `http://<YOUR_VM_EXTERNAL_IP>` (or `https://yourdomain.com`) in your browser — your 1970s magazine portfolio is live!

---

## 5. Updating & Backing Up Your SQLite Database

### Deploy Updates
```bash
cd ~/retro-portfolio
git pull
docker compose up -d --build
```

### Backup SQLite Data
All your profile edits, spreads, guestbook letters, and private commission inquiries live in `./data/folio.sqlite`. To create a safe snapshot:

```bash
cp ~/retro-portfolio/data/folio.sqlite ~/folio-backup-$(date +%F).sqlite
```
