# dartslive-scorer

Web-based darts scoring app for the **DARTSLIVE Home dlb0003** dartboard via Web Bluetooth.

---

## Project phases

| Phase | File | Status |
|-------|------|--------|
| 1 — BLE discovery | `ble-scanner.html` | ✅ Ready |
| 2 — Segment byte map | `ble.js` | ⏳ After Phase 1 |
| 3 — Scoring app | `darts-scorer.html` + `scorer.js` | ⏳ After Phase 2 |

---

## Phase 1 — Running the BLE scanner

### Requirements

- **Chrome or Chromium** on desktop (Windows/Mac/Linux) or **Android Chrome**.  
  iOS, Safari, and Firefox do not support Web Bluetooth.
- The page must be served from `localhost` or `https://` — `file://` URLs block Web Bluetooth.
- Bluetooth must be enabled and Chrome must have OS-level Bluetooth permission  
  (macOS: System Settings → Privacy & Security → Bluetooth → enable for Chrome).

### Start the server

```bash
cd /path/to/dartslive-scorer
python3 -m http.server 8080
```

Open: **http://localhost:8080/ble-scanner.html**

### Connecting

1. Power on the DARTSLIVE board (it usually starts advertising immediately).
2. Click **Scan & Connect**.  
   The picker filters for names starting with `DARTSLIVE`, `DL-HOME`, `DL`, or `PHOENIX`.  
   If your board doesn't appear, tick **"Show all BLE devices"** and try again.
3. Select your board in the Chrome device picker and click Pair.
4. The scanner enumerates every GATT service and characteristic, then subscribes to all
   notifiable characteristics automatically.
5. Throw darts — each hit appears as a row in the Notification Log.

### Reading the log

| Column | What it tells you |
|--------|-------------------|
| **Service UUID** | Which GATT service sent the notification |
| **Char UUID** | Which characteristic — this is the one to hard-code in Phase 2 |
| **Hex bytes** | Raw payload, big-endian byte order |
| **ASCII** | Bytes rendered as text; printable characters show as-is, others as `.` |
| **Decimal** | Each byte as a decimal integer |
| **Segment guess** | Best-effort decode of each byte against the known map (see below) |

Throw at least one dart per segment you care about and note:
- Which characteristic fires (should be the same one every time)
- Which byte(s) change per hit
- What values correspond to known segments (use a double or triple to confirm)

Export the full log with **Export JSON** to keep it for Phase 2 analysis.

---

## Alternative: nRF Connect

Install **nRF Connect for Mobile** (Google Play / App Store).

1. Scan → find your board.
2. Connect → tap the board → **Expand all services**.
3. Each service and characteristic is listed with its UUID and properties.
4. Tap the down-arrow (subscribe) icon on each `NOTIFY` characteristic.
5. Throw a dart — the raw hex value appears next to the characteristic.

This gives you the UUIDs without a laptop. Cross-reference with the BLE scanner output.

---

## Confirmed BLE protocol (dlb0003, verified 2026-05-17)

### Connection

| Field | Value |
|-------|-------|
| Service UUID | `6e400001-b5a3-f393-e0a9-e50e24dcca9e` (Nordic UART) |
| Characteristic UUID | `6e40fff6-b5a3-f393-e0a9-e50e24dcca9e` |
| Direction | Board → app, notify |

### Payload format

Every dart hit sends exactly **5 bytes**:

```
[0xA2, 0x03, SEGMENT_BYTE, 0x00, 0x04]
  ^     ^     ^             ^     ^
  │     │     │             │     └─ frame end (constant)
  │     │     │             └─ reserved (constant 0)
  │     │     └─ dart segment (see map below)
  │     └─ message type (constant 0x03 = dart hit)
  └─ packet header (constant 0xA2)
```

Example captures:

| Threw | Hex payload | Seg byte |
|-------|-------------|----------|
| T20   | `A2 03 50 00 04` | 0x50 = 80 |
| D20   | `A2 03 3C 00 04` | 0x3C = 60 |
| Bull  | `A2 03 51 00 04` | 0x51 = 81 |
| DBull | `A2 03 52 00 04` | 0x52 = 82 |

### Segment byte map (fully confirmed)

```
Byte range    Zone             Formula
0x00          Miss/bounce-out  —
0x01–0x14     Single (1–20)    byte = number
0x15–0x28     Single (1–20)    byte = number + 20  (outer ring)
0x29–0x3c     Double (1–20)    byte = number + 40
0x3d–0x50     Triple (1–20)    byte = number + 60
0x51          Bull outer       25 pts
0x52          Bull inner       50 pts (double bull)
```

---

## File structure (full project)

```
dartslive-scorer/
├── ble-scanner.html   Phase 1 — standalone BLE discovery tool
├── darts-scorer.html  Phase 3 — main scoring app
├── scorer.js          Phase 3 — game logic (01 + Cricket)
├── ble.js             Phase 2/3 — BLE driver + segment decoder
├── overlay.html       Broadcast scoreboard overlay for OBS (live SSE feed)
├── style.css          Shared styles
└── README.md
```

---

## Running the network server (shared leaderboard)

The app includes a small Express server so leaderboard history is shared across all
devices on your network and persists on disk instead of in browser localStorage.

### One-time setup (on the always-on PC at 192.168.1.199)

```bash
git clone https://github.com/drfletcher2k/dartslive-scorer.git
cd dartslive-scorer
npm install
npm start
```

Open from **any device on the network**: `http://192.168.1.199:3180`

History is saved to `data/history.json` on that PC and is never committed to git.

### Keeping the server running

To survive reboots, add a startup task (Windows Task Scheduler) or use PM2:

```bash
npm install -g pm2
pm2 start server.js --name dartslive
pm2 save
pm2 startup   # follow the printed command to enable on boot
```

---

## OBS overlay (live scoreboard on another PC)

The scoring device holds the live game in its own browser, so a second browser
opening the app shows an *empty* game rather than a mirror. `overlay.html` solves
that: the scoring client mirrors its visible state to the server after every
throw, and the overlay streams it back over SSE.

In OBS, add a **Browser Source**:

| Setting | Value |
|---|---|
| URL | `http://192.168.1.199:3181/overlay.html` |
| Width / Height | `480` / `1080` |
| Shutdown source when not visible | **off** |
| Refresh browser when scene becomes active | off |

The overlay is a full-height **column** meant to sit beside the camera rather than
over it. It's tuned for roughly a quarter of a 1920-wide screen; set the source to
whatever column you've actually given it and the layout scales to fit (type size
follows the shorter of height/56 and width/26, so the narrow axis drives it).

Use **http on port 3181**, not https on 3180 — OBS's embedded browser can't
click through the self-signed certificate. The overlay never touches Web
Bluetooth, so it doesn't need a secure context.

It reuses the palette, fonts and dart styling from `style.css`, so thrown darts
appear exactly as they do on the tablet — `TRIPLE` / `20` / `60` boxes for x01 and
the diamond dart chips for Cricket, including the pulsing next-dart slot. The turn
that just finished stays on screen (dimmed, labelled `LAST TURN`) until the next
dart lands, since the board itself clears the boxes the instant a turn ends.

A **NOW THROWING** banner sits at the bottom and flashes when the turn changes;
it becomes a gold **WINNER** banner when someone checks out. The overlay renders
nothing at all between games, and the same URL works in any phone browser as a
spectator view.

The live state is memory-only — restart the server and the overlay goes blank
until the next dart lands.

---

## Serving for tablet use (legacy — no shared leaderboard)

```bash
# Find your LAN IP
ipconfig getifaddr en0   # macOS
ip -4 addr show          # Linux

# Serve with binding to all interfaces
python3 -m http.server 8080 --bind 0.0.0.0
```

Open `http://<your-lan-ip>:8080/index.html` in Chrome on the tablet.
Web Bluetooth works over LAN when the origin is a private IP (no HTTPS required for `192.168.x.x`).

Note: this legacy static server has no `/api/*` routes, so the shared leaderboard and the
LED ring integration below silently do nothing when the app is served this way — the
leaderboard panel falls back to browser `localStorage` instead. If the leaderboard looks
empty, check which of the two serving methods is actually running.

---

## LED ring integration (Home Assistant)

If a WLED-driven LED ring around the board is set up as a light entity in Home Assistant,
the server can trigger it on three events: no game in progress, a game in progress, and a
winner announced. The app never talks to WLED directly — it only calls Home Assistant,
and HA runs a script that activates the right WLED preset.

### One-time HA setup

Create three HA scripts that each activate a WLED preset on your ring's light entity
(e.g. `light.dojo_wled_dartboard`):

| Script entity_id | Should do |
|---|---|
| `script.dartboard_game_off` | Activate the WLED **GameOff** preset |
| `script.dartboard_game_on` | Activate the WLED **GameOn** preset |
| `script.dartboard_winner` | Activate the WLED **Winner** preset |

Then create a [Long-Lived Access Token](https://www.home-assistant.io/docs/authentication/#your-account-profile)
from your HA user profile.

### Server setup

On the PC running `server.js`, copy `.env.example` to `.env` and fill in:

```
HA_BASE_URL=http://homeassistant.local:8123
HA_TOKEN=<your long-lived access token>
```

Restart the server (`npm start` / `pm2 restart dartslive`). `.env` is gitignored and never
committed. If `HA_BASE_URL`/`HA_TOKEN` are left blank, the LED integration is skipped
entirely and the app behaves exactly as before.

Only override `HA_SCRIPT_GAME_ON` / `HA_SCRIPT_GAME_OFF` / `HA_SCRIPT_WINNER` in `.env` if
you named the HA scripts differently than the table above.
