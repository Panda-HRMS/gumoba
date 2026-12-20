<div align="center">

# Gumoba

**Build Android apps visually. Publish changes without shipping a new APK.**

Gumoba (short for *GoUmkit Mobile Builder Apps*) is an open-source, self-hosted app builder.
You design screens in the browser, and the apps already installed on phones pick up the new design the next time they open.

[Installation](#installation) · [Features](#features) · [How it works](#how-it-works) · [Building the app](#building-the-app) · [Connect an AI](#connect-an-ai)

![The Gumoba builder](site/assets/builder.webp)

</div>

## Why Gumoba

Most mobile app changes are small: a new field on a form, a different color, one more chart on the dashboard. In a normal React Native project, each of those means a new build, a new APK, and asking every user to update.

Gumoba separates the two things that change at different speeds:

- **The app shell** is a real Expo / React Native app. You build it once and install it like any other Android app.
- **The design** (screens, components, data sources, colors) lives on your Gumoba server. When you press **Publish**, every installed copy loads it on its next launch.

You only rebuild when something the phone itself needs to know changes, such as the app name, the icon, or a new permission.

It's built for the kind of apps small teams and small businesses actually use: a shop cashbook, a stock tracker, a field form, a member app.

## Features

**Visual builder**
- Drag and drop stacks, rows, columns, lists, tables, forms, stat cards, charts and more
- Set width, height, spacing, color and corners on each component, with live measurements
- Phone and tablet previews, undo and redo, and a layer tree for nested layouts
- Copy and paste components with Ctrl+C and Ctrl+V, even between apps
- Your own app icon and splash screen, made from a logo you upload
- Every Ionicons icon, shown exactly as it will look on the phone
- Insert groups that open and close, plus ready-made blocks: Google sign-in, login form, sign-up form and sign-out button

**Media**
- Upload pictures, videos and sounds into each app's media library, or paste a link
- Video player, music player with a seek bar, and web pages inside a screen (like an iframe)
- The phone downloads each file once and keeps it, so it opens instantly the next time

**Data**
- Local tables stored on the phone with SQLite
- Any REST API: `GET`, `POST`, `PUT`, `PATCH` and `DELETE`, with headers, custom paths and query values
- Sensible handling of every status class: redirects are followed, `4xx` errors show the API's own message, and `5xx` errors are retried for safe methods only (a `POST` is never sent twice)
- A **Test** button in the builder that calls your API and shows the real status code, timing and fields

**Workflows for your own API**
- Register your API's endpoints once: base URL, shared headers, and a success rule for APIs that answer `200` with `{"status": false}`
- Test an endpoint from the panel, then click a value in the answer to use it as the message or data
- Give a button a workflow by dragging blocks: validate input, call API, if/else, set value, success or failure pop-up, go to screen, loops
- Field checks: call your API when a field is filled or a code is scanned, and show ✓ or ✗ under it
- Spinner in the button or a loading pop-up while it runs, and a step-by-step test run against your real API

**Accounts and backup**
- Google sign-in with a ready-made profile card
- Backup and restore to the user's own Google Drive, in a hidden app folder (`drive.appdata` scope)
- Optional daily automatic backup

**Builds**
- Three build modes: EAS Cloud, EAS on your own server, or plain Gradle with no Expo account
- Build logs stream live in the browser
- Downloads are named after the app and resume if the connection drops
- Each build shows the SHA-1 of its signing key, which Google sign-in needs

**AI, through MCP**
- Gumoba is an MCP server, so Claude, Cursor or VS Code can create and edit designs for you
- The AI reads the component guide, validates its design, and saves a draft for you to review

**Built-in guides**
- Step-by-step guides inside the panel, from your first app to HTTPS, Google sign-in and troubleshooting

## How it works

```
 ┌──────────────┐    publish     ┌──────────────┐    on launch    ┌──────────────┐
 │ Gumoba panel │ ─────────────▶ │ Gumoba server│ ◀────────────── │  App on the  │
 │  (browser)   │                │  + Postgres  │   loads design  │    phone     │
 └──────────────┘                └──────┬───────┘                 └──────────────┘
                                        │ build once
                                        ▼
                                 ┌──────────────┐
                                 │ Build worker │  EAS Cloud, EAS local or Gradle
                                 └──────────────┘
```

1. **Design** your screens in the panel.
2. **Publish** the design. Installed apps fetch it the next time they open.
3. **Build** an APK (for testing) or an AAB (for Google Play) once.
4. **Install** it on a phone. From then on, most changes are just a publish.

## Installation

Gumoba runs in Docker, so the steps are almost the same everywhere. Pick your system:

- [Linux server](#linux-server) (recommended for real use: phones can always reach it)
- [macOS](#macos) (good for trying it out and for building on your own machine)

On Windows, install Docker Desktop with WSL 2 and follow the Linux steps inside a WSL terminal.

### Get the code

From the GitHub page, either clone the repository:

```bash
git clone https://github.com/Panda-HRMS/gumoba.git
cd gumoba
```

or press **Code → Download ZIP**, unpack it, and open a terminal in the unpacked folder.

---

### Linux server

Tested on Ubuntu 24.04. Any 64-bit Linux with Docker works.

#### 1. Install Docker

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER   # use Docker without sudo; log out and back in once
docker compose version          # should print v2 or newer
```

This is Docker's official install script. If you prefer installing from Docker's apt repository, follow [docs.docker.com/engine/install/ubuntu](https://docs.docker.com/engine/install/ubuntu/).

#### 2. Add swap (servers with 4 GB of RAM or less)

Android builds need a lot of memory. Skip this if you only use EAS Cloud.

```bash
sudo fallocate -l 8G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h                          # Swap should now show 8.0Gi
```

#### 3. Configure

Create your settings file and fill in three random secrets:

```bash
cp .env.example .env
sed -i "s|^DB_PASSWORD=.*|DB_PASSWORD=$(openssl rand -hex 24)|" .env
sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -hex 32)|" .env
sed -i "s|^SECRET_ENCRYPTION_KEY=.*|SECRET_ENCRYPTION_KEY=$(openssl rand -base64 32)|" .env
```

Then open `.env` (for example with `nano .env`) and set the server's address, so phones know where to load designs from. Use your server's public IP or domain, not `localhost`:

```ini
PUBLIC_URL=http://203.0.113.10:3000
PUBLIC_API_URL=http://203.0.113.10:4000
```

> Keep `.env` private and back it up. `SECRET_ENCRYPTION_KEY` encrypts the keys you save in Settings; if it's lost, those keys must be entered again.

#### 4. Start Gumoba

```bash
docker compose up -d --build
```

The first start takes a few minutes. When `docker compose ps` shows `db`, `server` and `web` as running, open the ports in the firewall:

```bash
sudo ufw allow 3000/tcp   # the panel
sudo ufw allow 4000/tcp   # the API that installed apps talk to
```

Open `http://YOUR-SERVER-IP:3000` in a browser and create the first admin account.

#### 5. Turn on Android builds on the server (optional)

You can skip this and use **EAS Cloud**, which builds on Expo's servers. To build on your own server instead, start the build worker:

```bash
docker compose --profile build up -d --build worker
```

Then, in the panel, open **Settings** and press **Install Android SDK**. It downloads about 3 to 4 GB once and keeps it across restarts.

#### 6. Use a domain with HTTPS (recommended)

With a domain, downloads are smoother and Claude connectors can reach your server. The **Domain and HTTPS** guide inside the panel sets this up with Caddy in about ten minutes.

---

### macOS

Works on Apple Silicon (M1 and newer) and Intel Macs.

#### 1. Install Docker Desktop

Download it from [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/) and start it once. Then, in Docker Desktop's **Settings**:

- **Resources → Memory**: at least 6 GB if you want to build Android apps on this Mac, 8 GB is better.
- **General → Use Rosetta for x86_64/amd64 emulation on Apple Silicon**: turn it on (Apple Silicon only). The Android build tools are only published for Intel-type Linux, so the build worker runs through Rosetta.

#### 2. Configure

macOS uses a slightly different `sed`, so note the empty `''`:

```bash
cp .env.example .env
sed -i '' "s|^DB_PASSWORD=.*|DB_PASSWORD=$(openssl rand -hex 24)|" .env
sed -i '' "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -hex 32)|" .env
sed -i '' "s|^SECRET_ENCRYPTION_KEY=.*|SECRET_ENCRYPTION_KEY=$(openssl rand -base64 32)|" .env
```

To test the app on a phone, the phone must be able to reach your Mac. Put both on the same Wi-Fi, find the Mac's address, and use it in `.env`:

```bash
ipconfig getifaddr en0     # for example 192.168.1.20
```

```ini
PUBLIC_URL=http://192.168.1.20:3000
PUBLIC_API_URL=http://192.168.1.20:4000
```

#### 3. Start Gumoba

```bash
docker compose up -d --build
```

Open [http://localhost:3000](http://localhost:3000) and create the first admin account.

#### 4. Turn on Android builds on the Mac (optional)

On **Apple Silicon**, add the ARM64 file so the worker runs as an Intel container:

```bash
docker compose -f docker-compose.yml -f docker-compose.arm64.yml --profile build up -d --build worker
```

On an **Intel Mac**:

```bash
docker compose --profile build up -d --build worker
```

Then press **Install Android SDK** under **Settings** in the panel. Builds on Apple Silicon run through Rosetta and take a little longer than on an Intel machine. If you'd rather not build locally, **EAS Cloud** needs nothing extra.

> Your Mac needs to stay awake while a build runs, and phones can only load designs while the Mac is on the same network. For apps other people use, run Gumoba on a server.

---

### Updating

From the project folder, on any system:

```bash
git pull                  # or unpack the new ZIP over the old folder
bash scripts/update.sh
```

The script rebuilds every service, uses the ARM64 file by itself on Apple Silicon and ARM servers, and prints the new version. Your database, settings, built apps and the Android SDK are kept. Press **Ctrl+F5** (or **Cmd+Shift+R** on a Mac) in the browser afterwards.

## Your first Android app

1. In the panel, open **Apps → New app** and give it a name.
2. On the **Design** tab, drag components from **Insert** onto the phone, and press **Publish**.
3. On the **Icon & splash** tab, upload your logo.
4. On the **Build** tab, choose a mode (see below) and **Test APK**, then start the build. The log streams live.
5. When the build says **Finished**, press **Download**.
6. Copy the APK to an Android phone and open it. Allow installs from that source when Android asks, then tap **Install**.

From now on, changing the design and pressing **Publish** is enough. The app picks it up the next time it opens. Build again only after changing the app name, icon, permissions or Android versions.

## Building the app

| Mode | Needs | Best for |
|---|---|---|
| **EAS Cloud** | A free [Expo](https://expo.dev) account | The easiest start. Your server does no heavy work. |
| **EAS on your server** | An Expo account and the Android SDK | Builds without Expo's monthly limit |
| **Gradle only** | The Android SDK | Testing without any account |

Each mode can produce a test APK or a Play Store bundle (AAB). The **Build with EAS** and **Build on this server** guides in the panel walk through each one.

## Requirements

| | |
|---|---|
| Server | 64-bit Linux with Docker. Tested on Ubuntu 24.04. |
| Mac | macOS with Docker Desktop, Apple Silicon or Intel. 16 GB of RAM is comfortable for local builds. |
| EAS Cloud builds only | 2 CPU cores, 4 GB RAM |
| Builds on your server | 4 cores and 8 GB RAM recommended. 4 GB works with 8 GB of swap. |
| Disk | About 10 GB, plus about 6 GB for the Android SDK |
| Apps | Android 7.0 (API 24) and newer. Expo SDK 58, React Native 0.88. |

On ARM64 machines (Apple Silicon, ARM Linux servers) the build worker runs as an x86-64 container, because Google publishes the Android build tools for x86-64 Linux only. ARM Linux servers need QEMU emulation for that: run `docker run --privileged --rm tonistiigi/binfmt --install amd64` once.

iOS isn't supported yet. iOS builds need macOS, and that's planned for later.

## Connect an AI

Create a token under **Settings → AI tools (MCP)**. The panel shows ready-to-copy setup for each tool. For Claude Code:

```bash
claude mcp add-json gumoba '{"type":"http","url":"https://your-server/api/mcp","headers":{"Authorization":"Bearer mb_..."}}'
```

Then ask in plain words, for example: *"Create an app called Kas Toko with today's sales total, a list of sales and a form to add a sale. Validate it and publish it."*

Available tools: `get_design_guide`, `list_apps`, `create_app`, `get_design`, `validate_design`, `save_design`, `publish_app`, `start_build`, `get_build`. The AI can't delete apps or read your keys.

## Project structure

```
apps/
  web/            Next.js panel: builder, builds, settings, guides
  server/         Fastify API (MVC), MCP server, live build events
  worker-build/   Build queue on Postgres: EAS Cloud, EAS local, Gradle
  runtime-app/    The Expo app that renders published designs
packages/
  schema/         Component catalog, design validator, Android permissions
  models/         Shared data models (Zod) and the version number
  core/           Secret encryption and password hashing
docker/           Dockerfiles for each service
site/             Landing page (static, deployed with GitHub Pages)
docs/             Extra documentation
```

## Development

```bash
npm install
npm run app:install        # the Expo app keeps its own dependencies
npm run dev:server         # needs DATABASE_URL, JWT_SECRET and SECRET_ENCRYPTION_KEY
npm run dev:web
npm run typecheck
npm test
```

## Contributing

Issues and pull requests are welcome. For larger changes, please open an issue first so we can talk about the approach. Before sending a pull request, run `npm run typecheck` and `npm test`.

## License

Gumoba is released under the [MIT License](LICENSE).
