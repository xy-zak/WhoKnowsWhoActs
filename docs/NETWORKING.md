# Networking

*Change log: [NETWORKING-CHANGELOG.md](changelog/NETWORKING-CHANGELOG.md)*

This document covers how the harness uses the network: the physical setup on session day, the logical hub-and-spoke design, how browsers are identified and reconnect, how clocks are synchronised, every message that crosses the wire, and how the LAN is secured.

Related documents: [ARCHITECTURE.md](ARCHITECTURE.md), [DATA-MANAGEMENT.md](DATA-MANAGEMENT.md), [DATA-TYPES.md](DATA-TYPES.md).

## Contents

1. [Overview](#1-overview)
2. [Physical topology](#2-physical-topology)
3. [Logical topology: hub and spoke](#3-logical-topology-hub-and-spoke)
4. [Ports, interfaces and configuration](#4-ports-interfaces-and-configuration)
5. [Connecting and binding a seat](#5-connecting-and-binding-a-seat)
6. [Browser identity: terminal key and seat token](#6-browser-identity-terminal-key-and-seat-token)
7. [Disconnects and reconnects](#7-disconnects-and-reconnects)
8. [Clock synchronisation](#8-clock-synchronisation)
9. [Message catalogue](#9-message-catalogue)
10. [REST API](#10-rest-api)
11. [Security on the LAN](#11-security-on-the-lan)
12. [Session-day network checklist](#12-session-day-network-checklist)
13. [Troubleshooting](#13-troubleshooting)
14. [Microphone audio on the network](#14-microphone-audio-on-the-network)

---

## 1. Overview

- **One server, five browsers.** The facilitator laptop runs a single Node.js process. It serves the web pages, the WebSocket endpoints and the REST API on one port (default `3000`). Four player PCs and the facilitator open it in a browser. Nothing is installed on the player PCs.
- **A welcome page first.** The same process also serves a small **welcome page** over plain HTTP on a second port (`LANDING_PORT`, default `8080`). Participants open it first. Once a session is open it shows **Join live session**, which leads to the game page on port `3000` ([§ 4](#4-ports-interfaces-and-configuration)).
- **Hub and spoke.** Players never talk to each other directly. Every message goes to the server, which validates it, records it and sends each recipient **its own projection** of the state.
- **Low data rate.** The game is played in rounds of a few minutes, not in real time. A full player state is a few tens of kilobytes and is re-sent on every change. That is simpler and more robust than sending deltas, and amounts to well under 1 Mbit/s in total.
- **Offline by design.** All assets are bundled with the app (no CDNs, no web fonts, no analytics), so the LAN does not need an internet connection, and it is recommended not to have one.
- **Transport:** Socket.IO 4 (WebSocket, with HTTP long-polling as automatic fallback) on Fastify 5, over **HTTPS** with a certificate the server makes itself ([§ 11](#11-security-on-the-lan)). Browsers only allow the microphone on a secure page.

## 2. Physical topology

```mermaid
flowchart TB
  INET(("Internet"))
  R["Dedicated router or switch<br/>own SSID or cables, DHCP<br/>no client isolation"]
  L["Facilitator laptop<br/>server on 0.0.0.0:3000 (HTTPS)<br/>welcome page on 0.0.0.0:8080 (HTTP)<br/>dashboard via https://localhost:3000/facilitator"]
  P1["Player PC 1<br/>browser: http://LAPTOP-IP:8080 (welcome)<br/>then https://LAPTOP-IP:3000 (game)"]
  P2["Player PC 2<br/>browser"]
  P3["Player PC 3<br/>browser"]
  P4["Player PC 4<br/>browser"]
  INET -.-|"no uplink (recommended)"| R
  L ---|"cable (recommended)"| R
  R --- P1
  R --- P2
  R --- P3
  R --- P4
```

Recommendations:

| Item | Recommendation | Why |
| --- | --- | --- |
| Network | A **dedicated** small router or switch that you control | Venue and university Wi-Fi (e.g. eduroam) often isolates clients, so the PCs cannot reach the laptop. It also keeps research traffic off shared networks. |
| Uplink | None (unplug the WAN port) | Nothing in the harness needs the internet; this removes a whole class of risk. |
| Laptop connection | Ethernet cable | Stable, and keeps the laptop's IP address predictable. |
| Laptop IP | Fixed or DHCP-reserved (e.g. `192.168.1.10`) | Player PCs can bookmark the URL, and the server's certificate stays the same, so browsers that accepted it once are not warned again ([§ 11](#11-security-on-the-lan)). |
| Player PCs | Any modern browser (Chromium/Firefox/Edge), full-screen (F11), notifications off | Fewer distractions; focus and visibility telemetry stays meaningful. |

## 3. Logical topology: hub and spoke

```mermaid
flowchart LR
  subgraph Server["Server (authoritative hub)"]
    PNS["Socket.IO namespace: player"]
    FNS["Socket.IO namespace: facilitator<br/>localhost or ADMIN_TOKEN"]
    REST["REST: /api/*<br/>localhost or ADMIN_TOKEN"]
    CORE["SessionManager + rules engine"]
    PNS --> CORE
    FNS --> CORE
    REST --> CORE
  end
  P1["Seat 1"] <-->|"intents up, own projection down"| PNS
  P2["Seat 2"] <--> PNS
  P3["Seat 3"] <--> PNS
  P4["Seat 4"] <--> PNS
  FD["Facilitator dashboard"] <-->|"commands up, full state down"| FNS
  FD -->|"exports, printing, erasure"| REST
```

There is **no player-to-player channel**. Even a proposal, which every player sees at once (hatched on the map), works this way: the server records the event, then pushes each player an updated projection that contains it. A lock-in too: each player's projection says *that* the seat has locked in, never what it chose.

| Namespace | Clients | Receives | May send |
| --- | --- | --- | --- |
| `/player` | the 4 player browsers (and unbound clients) | own `PlayerView` only: the public map, the player's own knowledge layer, plan and score | `hello`, `clock:ping`, onboarding submissions, `intent`, `telemetry`, `presence` |
| `/facilitator` | the dashboard | full `GameState` of all seats (incl. participant codes, every plan and score), the scenario's boards with all four layers, live telemetry | session and seat commands, round control, revoke, unlock, broadcast, notes |

## 4. Ports, interfaces and configuration

The server binds to `HOST:PORT` (default `0.0.0.0:3000`, i.e. all interfaces) and speaks **HTTPS and secure WebSockets (WSS)** on that one port. It also serves the plain-HTTP **welcome page** on `HOST:LANDING_PORT` (default `8080`; see [below](#the-welcome-page)). On start it prints the welcome page URLs first, e.g. `http://192.168.1.10:8080/   (eth0)`, then the game page URLs of all non-internal IPv4 interfaces, e.g. `https://192.168.1.10:3000/   (eth0)`, and the SHA-256 fingerprint of its certificate (see [§ 11](#11-security-on-the-lan)).

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | TCP port for HTTPS (or HTTP) and WebSocket |
| `HOST` | `0.0.0.0` | Interface to bind. Set it to the LAN address to avoid exposing other interfaces. |
| `WKWA_DATA_DIR` | `./data` | Encrypted databases (`wkwa.db`, `wkwa-sim.db`), logs (`logs/server.log`) and the self-signed certificate (`tls/`) |
| `WKWA_EXPORTS_DIR` | `./exports` | Export output folder |
| `WKWA_DB_PASSPHRASE` | — | **Development and tests only.** On session day, type the passphrase at the hidden prompt instead. |
| `ADMIN_TOKEN` | — | Enables remote facilitator access with a bearer token (otherwise the facilitator is localhost-only) |
| `WKWA_TLS` | `auto` | `auto`: HTTPS with a **self-signed certificate** the server makes and keeps in `data/tls/` ([§ 11](#11-security-on-the-lan)). **Required for sessions with audio**: browsers only allow the microphone on a secure page. `off`: plain HTTP. `npm run dev`, the Playwright server and the unit tests use `off`; they run on `localhost`/`127.0.0.1`, which browsers treat as secure anyway. |
| `TLS_CERT`, `TLS_KEY` | — | Your own certificate and unencrypted key (PEM files), instead of the self-signed one. Set both or neither (one alone stops the server). When both are set they are used whatever `WKWA_TLS` says (mode `provided`). |
| `WKWA_SPEECH_MODEL` | on | Speaker attribution detects speech with the Silero VAD model ([AUDIO.md § 10](AUDIO.md#10-speaker-attribution)). `off`: speech is taken as energy above each mic's noise floor instead, and the quality report says so. Only for bots and demos, whose synthetic audio has no real voice in it; the e2e test server (`scripts/e2e-server.mjs`) sets it. |
| `LANDING_PORT` | `8080` | Plain-HTTP port of the **welcome page** participants open first ([below](#the-welcome-page)). `off`: no welcome page; players then open the game page directly. `80` lets them type just `http://LAPTOP-IP` (port 80 needs administrator rights on Linux). A value that is not a port or `off` stops the server at start (the data CLI still works). `npm run dev` and the e2e test server set `off`. It replaces the old `HTTP_REDIRECT_PORT`, which is gone. |

| URL | Who |
| --- | --- |
| `http://LAPTOP-IP:8080/` | Player PCs, first: the welcome page, with **Join live session** once a session is open |
| `https://LAPTOP-IP:3000/` | Player PCs: the game page (each browser accepts the certificate warning once) |
| `https://localhost:3000/facilitator` | Facilitator, on the laptop itself (accept the warning once there too) |
| `https://localhost:3000/api/…` | Dashboard / scripts (see [§ 10](#10-rest-api)) |

With `WKWA_TLS=off` the same URLs start with `http://`.

### The welcome page

The welcome page (`apps/server/src/landing.ts`, page `apps/client/landing.html`) is the address participants open first. It is plain HTTP on purpose: it is the one page that opens **without a certificate warning**, so it can explain that warning before the game page shows it.

- It shows the title and a short welcome text. While a session with real participants is open (phase `lobby`, `onboarding`, `round_active` or `round_complete`), it also shows **Join live session**. A simulated session never shows the button.
- When the server uses its self-signed certificate, a note above the button says that the next page shows a browser warning, what to click, and why the warning is there. It also shows the certificate fingerprint.
- The page asks `GET /api/landing` every 2 s, so the button appears by itself once the facilitator creates the session. Keep the page open on each player PC.
- **Join live session** goes to the game page on the same host name or address the browser used (from its `Host` header), on `PORT` and with the game server's scheme (`https://` unless `WKWA_TLS=off`). Then the usual flow follows: the certificate warning once, **Client N**, and the facilitator binds a seat ([§ 5](#5-connecting-and-binding-a-seat)).

The welcome page listener answers only three things. Any other path gets `302` to `/`.

| Path | Answer |
| --- | --- |
| `/` | The welcome page (`landing.html` from the built client; a short text if the client is not built yet) |
| `/assets/*` | Its scripts and styles |
| `GET /api/landing` | `LandingStatus { live, joinUrl, certificate: "self-signed" \| "own" \| "none", fingerprintSha256 }` |

The status carries no session id, no names and nothing a participant typed. The game server also serves the page at `https://LAPTOP-IP:3000/landing` and the same status at `/api/landing` (there with `joinUrl` `"/"`). In development (`npm run dev`) the page is `http://localhost:5173/landing`.

## 5. Connecting and binding a seat

A participant first opens the welcome page, then joins the game page from there. With `LANDING_PORT=off` they open the game page directly, and the diagram starts at the certificate warning.

```mermaid
sequenceDiagram
  autonumber
  participant B as Player browser
  participant W as Welcome page (HTTP, port 8080)
  participant S as Server (HTTPS, port 3000)
  participant F as Facilitator dashboard
  B->>W: GET / (http://LAPTOP-IP:8080)
  W-->>B: welcome page
  loop every 2 s
    B->>W: GET /api/landing
    W-->>B: live, joinUrl, certificate, fingerprint
  end
  Note over B,W: live turns true once the facilitator creates the session
  B->>B: participant clicks Join live session
  B->>S: open joinUrl (https://LAPTOP-IP:3000/)
  B->>B: certificate warning, accepted once per browser
  B->>B: read terminalKey from localStorage (create a random one if missing)
  B->>S: connect to the player namespace
  B->>S: hello (terminalKey, seatToken null)
  S->>S: map terminalKey to a client number (in memory)
  S-->>B: ack (terminal 3, seat null)
  S-->>B: terminal (3)
  B->>B: show "Client 3" in large type
  S->>F: dashboard (client 3 connected, unbound)
  F->>S: seat:bind (terminal 3, seat 2)
  S->>S: generate participant code and bindingId
  S->>S: append SeatBound, then PlayerConnected
  S-->>F: ack (ok, participantCode)
  S-->>B: bound (seat 2, sessionId, seatToken)
  B->>B: keep seatToken in localStorage (key wkwa.seat)
  S-->>B: state (PlayerView)
  Note over B,S: telemetry stays off until this seat has given consent
```

The facilitator matches the **Client N** shown on each physical screen to a seat on the dashboard. Binding generates the participant code; it is shown to the facilitator immediately (for the key sheet) and to the player only on the end screen.

**Fake players.** In setup step 08 (**Connect**) the facilitator can let the server create a *fake player* for an empty seat, one seat at a time (`fake:add` with that seat; it always plays at the normal pace). The server starts a socket.io client inside its own process, which connects to its own `/player` namespace over the loopback interface (or the configured `HOST`) and goes through exactly the steps in the diagram above. Before that client connects, the server registers its random terminal key, so the hub marks its client as fake (the dashboard's client list shows `fake: true`) and its `SeatBound` carries `fake: true` and no participant code. Fake players skip onboarding and send no telemetry. After a server restart the server starts them again; they re-claim their seats with their seat tokens, like a reloaded browser.

```mermaid
sequenceDiagram
  autonumber
  participant F as Facilitator dashboard
  participant H as Hub (server)
  participant FP as Fake player (client inside the server process)
  F->>H: fake:add (seats [3], pace normal)
  H->>H: register a random terminal key as fake
  H->>FP: start socket.io client with that key
  FP->>H: connect to /player over loopback, hello (terminalKey)
  H-->>FP: terminal (7), client marked fake
  H->>H: SeatBound (seat 3, terminal 7, fake true, no code), PlayerConnected
  H-->>FP: bound, state (PlayerView)
  H-->>F: ack (seats [3]), dashboard
  Note over FP,H: during rounds: intent messages (plan, propose, lock) like a browser, at random
```

A **simulated session** has no binding at all: its seats are taken by agents that run inside the server (`AgentBound`, see [ARCHITECTURE.md § 14](ARCHITECTURE.md#14-simulated-players)). They send no messages over the network, and `seat:bind` is refused. Player browsers that connect meanwhile stay on the waiting screen. The facilitator starts the game with `simulation:start` instead of `onboarding:start`.

## 6. Browser identity: terminal key and seat token

| Value | Created by | Stored in | Lifetime | Contains personal data? |
| --- | --- | --- | --- | --- |
| `terminalKey` (32 hex chars) | browser, random | `localStorage` of that PC's browser | until browser data is cleared | No. It identifies the *PC/browser*, never logged with game data. |
| Client number (`terminal`) | server | server memory only | while the server runs (numbers may change after a restart) | No |
| `seatToken` | server: `HMAC-SHA256(server_secret, "sessionId:seat:bindingId")` | `localStorage` key `wkwa.seat` (survives reloads and closed tabs) | while the binding exists | No. It is a capability, not an identifier. |
| `server_secret` | server, random at DB creation | `meta` table of the encrypted DB | lifetime of the DB | No |

The seat token is **derived, not stored**, so it stays valid across a server restart (same DB, same secret). Re-binding a seat creates a new `bindingId`, which invalidates the old token immediately.

**Seat re-claim is token-only.** Client numbers only help the facilitator match screens to seats in the lobby. They are kept in server memory and can differ after a restart, so a browser gets its seat back solely by presenting a valid seat token.

## 7. Disconnects and reconnects

```mermaid
sequenceDiagram
  autonumber
  participant B as Player browser (seat 2)
  participant S as Server
  participant O as Other players and facilitator
  Note over B,S: network drop, tab reload or browser crash
  S->>S: append PlayerDisconnected (reason)
  opt pauseOnDisconnect and a round is active
    S->>S: append GamePaused (reason disconnect, seat 2)
  end
  S->>O: updated projections (seat 2 offline, game paused)
  B->>S: reconnect, hello (terminalKey, seatToken)
  S->>S: verify token against HMAC of the current binding
  S->>S: append PlayerConnected (reconnect true)
  S-->>B: ack (terminal, seat 2)
  Note over B: seated again: unanswered actions may be sent
  S-->>B: state (fresh full snapshot)
  B->>S: resend unanswered intent (same clientSeq, same click time)
  S-->>B: original ack, nothing appended (deduplicated)
  B->>S: telemetry (items buffered while offline)
  Note over O,S: facilitator presses Resume, GameResumed is appended
```

- Socket.IO reconnects automatically with back-off. The player sees a "Reconnecting…" overlay.
- **Actions are never lost and never made twice.** The browser keeps every action (`intent`) until the server has answered it (the `resend` policy below). It sends an action only while its socket is *seated* (the server has answered `hello` with the seat, or sent `bound`), and sends every unanswered one again, unchanged (same `clientSeq` and click time), each time the socket is seated again. The server stores an action once and answers a resend with its first answer (`duplicate: true`); an action whose processing failed before anything was logged (a busy database, for example) is not remembered, so its resend is processed, not answered as a duplicate. It keeps the answers of each seat's last 50 actions and rebuilds them from the event log after a restart, so a resend gets the exact answer then too. An action still unanswered after 45 s is given up: the player is told to check the map, and it is never sent again.
- **Why the browser waits for `hello`'s answer.** On a reconnect, Socket.IO sends what was emitted while offline *before* the `connect` handler runs, so before `hello`: the server's new socket holds no seat yet and refuses it. Requests from a socket without a seat are refused as transient (`{ ok: false, error: "Not seated", retry: true }`), and the browser's onboarding requests (consent, mic check, demographics, briefing) also wait until the socket is seated before they are sent.
- **Audio uploads wait for the seat too.** The recorder's send queue (`apps/client/src/audio/queue.ts`) delivers one item at a time; each attempt waits until the socket is seated before it is emitted (within its 20 s budget). After a reconnect the queue gives up on the attempt in flight and sends it again; an attempt it gave up on while still waiting for the seat is cancelled (an `AbortSignal`), so the item is not sent twice.
- **One seat gate for every answered message.** The player connection (`apps/client/src/player/connection.ts`) holds the socket's seat in one place, the *seat gate* (`apps/client/src/net/delivery.ts`). `hello`'s answer, `bound`, a disconnect, `detached` and `unbound` reach it, the recorder and telemetry through one handler. Each kind of message picks a delivery policy:

  | Policy | Behaviour | Used by |
  | --- | --- | --- |
  | `once` | sent at once, no seat needed | `clock:ping` |
  | `whileSeated` | sent only while the socket is seated | `telemetry` |
  | `attempt` | waits for the seat, then sent once; can be cancelled | audio uploads (the send queue does the back-off) |
  | `retry` | like `attempt`, and sent again once seated after a `retry: true` refusal, within the same deadline | onboarding requests (consent, mic check, demographics, briefing) |
  | `resend` | like `retry`, and also sent again unchanged every time the socket is seated again | `intent` |

  A `retry: true` refusal that arrives while the socket is still seated (a server fault) is sent again after 1 s. An onboarding request that got no answer is **not** resent after a reconnect, because consent and the other onboarding steps must not be recorded twice; only actions, which the server deduplicates by `clientSeq`, are. A message still waiting for its seat fails at once when the seat is released (`unbound`).
- Telemetry produced while offline is buffered in the browser and sent once the socket is seated again (the server refuses telemetry from a socket without a seat). Its `clientTs` keeps the original timing.
- The facilitator dashboard does not queue commands while its socket is down: a command is refused at once (*Not connected to the server*), so nothing the screen already reported as failed runs later, on reconnect.
- A reload, or even closing and reopening the tab, keeps the seat, because the token is in `localStorage` (`wkwa.seat`). Clearing the browser's site data, or using a different browser profile, loses it.

### After a server restart

The game state is rebuilt from the event log, so a restart loses nothing that was acknowledged. When the facilitator re-attaches the session (*Resume* on the dashboard), the server broadcasts `rehello` to every player browser. Each one re-sends `hello` with its stored seat token and gets its seat back:

```mermaid
sequenceDiagram
  autonumber
  participant B as Player browsers
  participant S as Server (restarted)
  participant F as Facilitator dashboard
  S->>S: start, passphrase entered, DB opened
  B->>S: reconnect automatically, hello (terminalKey, seatToken)
  S-->>B: ack (new client number, seat null, no session attached yet)
  F->>S: session:resume (sessionId)
  S->>S: reduce the event log into GameState
  S->>B: rehello (broadcast)
  B->>S: hello (terminalKey, seatToken)
  S->>S: verify token, append PlayerConnected (reconnect true)
  S-->>B: ack (seat), then state (full snapshot)
```
- The game never resumes automatically. The facilitator decides when to press *Resume*, and the pause duration is logged.

### Switching sessions keeps the seats

A server restart is not the only way a session is detached: the facilitator may create or resume another session, an erasure reloads the attached session, and deleting a session detaches it. In each case the server sends **`detached`** (not `unbound`) to every seated browser. The browser drops its view and shows the waiting screen, but **keeps its seat token** (`wkwa.seat`); unanswered actions and unsent audio stay queued. When the session is attached again, `rehello` re-claims each seat exactly as after a restart. `unbound` is only sent when a seat itself is released (the facilitator unbinds it, or the seat is opened in another window); only then does the browser forget its token.

```mermaid
sequenceDiagram
  autonumber
  participant B as Player browser (seat 2 of session A)
  participant S as Server
  participant F as Facilitator
  F->>S: session:resume (session B)
  S-->>B: detached ("Switching session"), token kept
  S->>B: rehello (broadcast)
  B->>S: hello (seatToken of A)
  S-->>B: ack (seat null: B has no such seat)
  F->>S: session:resume (session A)
  S->>B: rehello (broadcast)
  B->>S: hello (seatToken of A)
  S-->>B: ack (seat 2), bound, state
```

## 8. Clock synchronisation

Player PCs' clocks are not trusted. Each client estimates the offset between its clock and the server clock, NTP-style:

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  loop 5 samples (on connect, then every 60 s)
    C->>S: clock:ping (t0 = client time)
    S-->>C: ack (t0, serverTs = server time)
    C->>C: t1 = client time, rtt = t1 - t0
  end
  C->>C: keep the sample with the smallest rtt
  C->>C: offset = serverTs - (t0 + t1) / 2
  C->>S: telemetry clock_sync (offsetMs, rttMs, samples)
  Note over C: every timestamp sent = client epoch ms + offset
```

$$\text{offset} = t_{server} - \frac{t_0 + t_1}{2}, \qquad \text{error} \le \frac{\text{rtt}}{2}$$

On a wired LAN the RTT is typically 1–5 ms, so corrected client timestamps are accurate to a few milliseconds. The offset used is stored with every telemetry row (`client_offset_ms`), and each re-sync is logged as `clock_sync`, so corrections can be audited or redone later.

Audio chunks use the same clock: `clientTs` of every chunk is the capture time on the server's clock, built from this offset ([AUDIO.md § 6](AUDIO.md#6-timing-model)). The offset in use is stored with each chunk.

## 9. Message catalogue

Every client→server payload is validated with the zod schema listed here. Invalid messages are dropped with an error acknowledgement, and no client input is trusted. The tables are generated from `packages/shared/src/protocol.ts`. `Ack` means `{ ok: true, data? } | { ok: false, error }`.

<!-- BEGIN GENERATED: message-catalogue -->
<!-- Generated by `npm run docs:generate` from packages/shared — do not edit by hand. -->

#### `/player` — client→server

| Message | Payload | Ack (callback) | Logged as | Description |
| --- | --- | --- | --- | --- |
| `hello` | `{ terminalKey: string (pattern), seatToken: string \| null }` | `{ terminal: number, seat: number \| null }` | PlayerConnected (only if the seat token is valid) | First message after connecting. Identifies the browser (client) and, if present, re-claims a seat. |
| `clock:ping` | `{ t0: number }` | `{ t0: number, serverTs: number }` | Result stored by the client as telemetry 'clock_sync' | Clock synchronisation sample (NTP-style). Sent 5× on connect and every 60 s. |
| `consent:submit` | `{ formVersion: string, textSha256: string (pattern), answers: map<string, boolean>, durationMs: number 0–86400000, clientTs: number }` | `Ack` | ConsentRecorded | Answers of the consent form. |
| `demographics:submit` | `{ formVersion: string, answers: map<string, string (≤ 64 chars)>, durationMs: number 0–86400000, clientTs: number }` | `Ack` | DemographicsSubmitted | Answers of the demographics questionnaire. |
| `mic:check` | `{ passed: boolean, attempts: integer 1–100, durationMs: number 0–86400000, settings: { sampleRate?: integer 8000–384000, echoCancellation?: boolean \| string (≤ 40 chars), noiseSuppression?: boolean, autoGainControl?: boolean, channelCount?: integer 1–32 }, noiseFloorDb: number -120–0, speechDb: number -120–0, speechMs: number ≥ 0, contextSampleRate?: integer 8000–384000, clientTs: number }` | `Ack` | MicCheckCompleted | Result of the player's own mic check (sessions that record audio; the last onboarding step, part 1 of 'Mic check & calibration'). Refused while PlayerView.audio.micCheckHeld (a seat has not finished the briefing yet). Only processing flags and the sample rate are sent, never the device name or id. |
| `briefing:ack` | `{ textSha256: string (pattern), durationMs: number 0–86400000, clientTs: number }` | `Ack` | BriefingAcknowledged | Player confirms having read the briefing. |
| `calibration:ready` | `{ clientTs: number }` | `Ack` | CalibrationReady, then CalibrationStarted when it was the last seat | The player is ready for the calibration (part 2 of 'Mic check & calibration'; only while PlayerView.audio.calibration.canSayReady). Once every recorded seat is ready, the server starts the turns. |
| `intent` | `{ clientSeq: integer ≥ 1, kind: "propose" \| "plan" \| "lock", use?: Use \| null, slot?: integer 1–5, clientTs: number }` | `{ ok: true, seq } \| { ok: false, reason, detail }` | [ActionRevoked (by = replaced)] + ProposalMade (+ RoundPartChanged once every active seat has proposed); UsePlanned; DecisionMade per planned use + SeatLockedIn (then RoundResolved, RoundCompleted … once every seat has locked in); or IntentRejected | Propose a use of the power the player's layer fits (Part A of a round only; a new proposal replaces the seat's earlier one), plan a use of their own power into a slot or clear it, or lock in their plan for the round (Part B only). Validated by the rules (game/uses.ts) and the round state. |
| `telemetry` | `{ clockOffsetMs: number, items: array<TelemetryItem> }` | `{ stored: number }` | telemetry table (one row per valid item) | Batch of UI telemetry items (every 2 s or 20 items). |
| `presence` | `{ regionId: string (pattern) \| null }` | — (no ack) | Not stored (ephemeral). The persisted record is telemetry 'region_hover'. Dropped, like telemetry, before consent, after a withdrawal and once the session ended. | Volatile 'currently hovering' signal for the facilitator's live mirrors. |
| `audio:start` | `{ trackId: string (uuid), reason: "mic_check" \| "resume" \| "reconnect" \| "reload" \| "permission_regained" \| "context_resumed" \| "clock_jump" \| "discontinuity" \| "cleared", sampleRate: 16000, chunkSamples?: integer 1–96000, clientTs: number, clockOffsetMs: number, inputLatencyMs?: number 0–10000, settings: { sampleRate?: integer 8000–384000, echoCancellation?: boolean \| string (≤ 40 chars), noiseSuppression?: boolean, autoGainControl?: boolean, channelCount?: integer 1–32 }, context?: { sampleRate: integer 8000–384000, baseLatencyMs: number \| null, outputLatencyMs: number \| null, timingMethod: string (≤ 40 chars) } }` | `AudioAck (ok, or refused with retry true = send again later / false = drop)` | AudioTrackStarted (the track is opened in the encrypted audio store) | A new audio track starts (one continuous capture run). Accepted only while the seat should record (PlayerView.audio.record: audio consent given, every seat done with consent, mic check reached and not skipped, recording not paused, game not complete, not a fake player or agent). A refused start is permanent (retry false): the browser drops the track's chunks too. |
| `audio:chunk` | `{ trackId: string (uuid), seq: integer ≥ 0, startSample: integer ≥ 0, sampleCount: integer 1–96000, clientTs: number, clockOffsetMs: number, rmsDb: number -120–0, peakDb: number -120–0, clippedSamples: integer ≥ 0, pcm: binary }` | `AudioAck<{ trackId, seq }>` | Encrypted audio store only (audio_chunks + the track's .wka file), never the event log | About 5 s of audio of an open track (16 kHz mono s16le, binary). The browser keeps unacknowledged chunks in memory only and resends them in order after a reconnect; a resend with the same trackId and seq is stored once (ack ok, duplicate true). Late chunks of a closed track (the server closes it on a disconnect, restart, recording pause or at game complete) are accepted for 35 minutes after the close or the previous late chunk; audio captured while recording was paused or after the game was complete is never stored (a chunk that starts before such a moment is cut there, one that starts after it is refused). |
| `audio:stop` | `{ trackId: string (uuid), reason: "paused" \| "game_complete" \| "closed" \| "aborted" \| "withdrawn" \| "disconnect" \| "permission_lost" \| "error" \| "client_stop" \| "skipped" \| "interrupted" \| "context_suspended" \| "context_interrupted" \| "clock_jump" \| "discontinuity" \| "track_ended" \| "cleared", chunks: integer ≥ 0, samples: integer ≥ 0, droppedChunks?: integer ≥ 0, clientTs: number, clockOffsetMs?: number }` | `AudioAck` | AudioTrackStopped | The browser stopped capturing a track (pause, game complete, unload, permission lost, error). Always accepted for the seat's own tracks, also after the server closed the track itself. |
| `audio:level` | `{ state: "recording" \| "no_signal" \| "denied" \| "error" \| "idle" \| "paused" \| "requesting", rmsDb: number -120–0, peakDb: number -120–0, pendingChunks: integer ≥ 0, pendingBytes: integer ≥ 0 }` | — (no ack) | Not stored (ephemeral). | Volatile microphone meter reading (about 4 Hz) for the facilitator's LIVE mic column; dropped when the network is busy. |

#### `/player` — server→client

| Message | Payload | Logged as | Description |
| --- | --- | --- | --- |
| `terminal` | `{ terminal: number }` | — | Client number assigned to this browser (shown in large type while unassigned). |
| `bound` | `{ seat: number, sessionId: string, seatToken: string }` | — (SeatBound is logged when the facilitator binds) | This browser was bound to a seat; carries the reconnect token. |
| `unbound` | `{ reason: string }` | — | The seat binding was removed (the facilitator unbound it, or it was opened in another window); the client forgets its seat token and returns to the waiting screen. |
| `detached` | `{ reason: string }` | — | The session was detached on the server (another session was resumed or created, it was reloaded after an erasure, or it was deleted). The client KEEPS its seat token and waits; when the session is attached again, `rehello` re-claims the seat. |
| `rehello` | `{}` | — | A session was (re)attached on the server; the client re-sends `hello` with its stored seat token so its seat is re-claimed. |
| `state` | `PlayerView` | Client acknowledges with telemetry 'state_received' | Full projected state for this player (PlayerView): phase, stage and round, own power, layer, plan, lock-in and private score, the other seats' powers and lock-ins, the public map (land, water, lost and bought cells, province rules, the round's weather), the bars and system health, the player's OWN knowledge layer only, the proposals, the latest round summary and the stage result. |

#### `/facilitator` — client→server

| Message | Payload | Ack (callback) | Logged as | Description |
| --- | --- | --- | --- | --- |
| `session:create` | `{ scenarioId: string, config: SessionConfig, notes?: string (≤ 1000 chars) }` | `Ack<{ sessionId }>` | SessionCreated [+ AgentBound per seat when simulated] | Create a new session from a scenario and config. With players = 'simulated' it goes into the simulation database and every seat gets an agent. |
| `session:resume` | `{ sessionId: string }` | `Ack` | — | Re-open an unfinished session (e.g. after a server restart). |
| `seat:bind` | `{ terminal: integer ≥ 1, seat: integer 1–4 }` | `Ack<{ participantCode }>` | SeatBound, PlayerConnected | Bind a connected client to a seat; generates the participant code (real sessions only: simulated seats are taken by agents). |
| `fake:add` | `{ seats?: array<integer 1–4> \| null, pace?: "normal" \| "fast" }` | `Ack<{ seats }>` | SeatBound (fake = true), PlayerConnected | Real sessions, lobby only: the server starts fake players (test clients that connect over the network like a browser) and binds them to the given seats. They skip onboarding, get no participant code, and propose, plan and lock in at random. |
| `seat:unbind` | `{ seat: integer 1–4, reason?: string (≤ 200 chars) }` | `Ack` | SeatUnbound | Remove a seat binding (lobby only). |
| `labels:set` | `{ assignments: array<{ seat: integer 1–4, p: "Pa" \| "Pb" \| "Pc" \| "Pd" }> }` | `Ack` | LabelsAssigned (method = manual) | Set the power (P) of every seat, kept for the whole session; the server gives each seat the layer (K) of the first stage's pairing. |
| `labels:randomise` | `{ shufflePowers?: boolean }` | `Ack` | LabelsAssigned (method = random, with seed) | Shuffle which seat gets which power (optional; otherwise seat n holds the n-th power). |
| `onboarding:start` | `{}` | `Ack` | OnboardingStarted | Lock seats and send players to consent / demographics / briefing. |
| `simulation:start` | `{}` | `Ack` | OnboardingStarted (no steps), RoundStarted | Simulated sessions only: start the game with the agents (no onboarding) and begin round 1; the agents then play by their policies. |
| `calibration:start` | `{}` | `Ack` | CalibrationStarted, then CalibrationTurn per seat, CalibrationCompleted and CalibrationChecked | Sessions that record audio: start the calibration once every seat is through its onboarding and every recorded seat has said it is ready (the server also starts it by itself then). The server times the turns (each seat reads a sentence aloud while the others stay quiet) and runs a quick quality check. |
| `calibration:redo` | `{}` | `Ack` | CalibrationRequested (it ends a running run); then as calibration:start | Run the calibration again (e.g. after a seat moved closer to its microphone): ends a running one, then asks every recorded seat again to say it is ready; the turns start once all are. |
| `calibration:skip` | `{ reason?: string (≤ 200 chars) }` | `Ack` | CalibrationSkipped | Skip (or cancel) the calibration, after confirmation; round 1 may then start without it. |
| `mic:skip` | `{ seat: integer 1–4, reason?: string (≤ 200 chars) }` | `Ack` | MicCheckSkipped | Skip a seat's mic check (e.g. no working microphone): the player continues onboarding and the seat is not recorded. |
| `recording:pause` | `{ reason?: string (≤ 200 chars) }` | `Ack` | RecordingPaused (+ AudioTrackStopped per recording seat) | Pause audio recording for every seat, after confirmation (players cannot mute themselves). The game goes on. |
| `recording:resume` | `{}` | `Ack` | RecordingResumed (+ AudioTrackStarted per recording seat) | Resume audio recording; every recorded seat starts a new track. |
| `round:start` | `{}` | `Ack` | RoundStarted | Start the next round. |
| `round:end` | `{}` | `Ack` | DecisionMade + SeatLockedIn (by = facilitator) per seat not locked in, RoundResolved, RoundCompleted (reason = facilitator) [+ StageCompleted at the end of a stage, GameCompleted after the last round] | End the current round now (in either part): every seat that has not locked in is locked in with what it planned (in Part A nothing: every use is a pass), and the round resolves. |
| `round:act` | `{ reason?: string (≤ 200 chars) }` | `Ack` | RoundPartChanged (reason = facilitator, note = the facilitator's reason) | Move the active round from Part A (propose) to Part B (act) now, without waiting for the seats that have not proposed (e.g. a stalled seat in a pilot). Only while the round is in Part A. |
| `game:pause` | `{}` | `Ack` | GamePaused | Pause the active round. |
| `game:resume` | `{}` | `Ack` | GameResumed | Resume after a pause. |
| `action:revoke` | `{ seq: integer ≥ 1, reason?: string (≤ 200 chars) }` | `Ack` | ActionRevoked | Withdraw a proposal of the current round (e.g. a misclick). |
| `seat:unlock` | `{ seat: integer 1–4, reason?: string (≤ 200 chars) }` | `Ack` | SeatUnlocked | Unlock a seat that has locked in, before the round resolves (e.g. a misclick): its locked-in uses are undone and it plans and locks in again. |
| `broadcast` | `{ text: string (≤ 300 chars) }` | `Ack` | FacilitatorBroadcast | Show a message on every player's screen. |
| `note` | `{ text: string (≤ 500 chars) }` | `Ack` | SessionNote | Add a facilitator annotation to the log. |
| `participant:withdraw` | `{ seat: integer 1–4 }` | `Ack` | ParticipantWithdrawn | Mark a participant as withdrawn during the session. |
| `game:end` | `{}` | `Ack` | [RoundCompleted] + GameCompleted (reason = facilitator) | End the game early. |
| `session:close` | `{}` | `Ack` | SessionClosed | Archive the session; players return to the waiting screen. |
| `session:abort` | `{ reason?: string (≤ 200 chars) }` | `Ack` | SessionAborted | Abandon the session (data kept, marked aborted). |

#### `/facilitator` — server→client

| Message | Payload | Logged as | Description |
| --- | --- | --- | --- |
| `dashboard` | `DashboardMsg` | — | Full session state (all seats incl. participant codes), connected clients and live per-seat statistics. |
| `scenario` | `Scenario \| null` | — | The loaded scenario: its three boards with all four knowledge layers (for the facilitator's map). Sent when a session is loaded. |
| `events` | `{ events: StoredEvent[], reset: boolean }` | — | New events for the live log (demographic answers redacted). The backlog is sent on connect. |
| `telemetry:live` | `{ items: StoredTelemetry[], reset: boolean }` | — | Newly stored telemetry rows (chatty types such as state_received are omitted). |
| `presence:live` | `{ seat: number, regionId: string \| null }` | — | Relayed hover presence of a seat for the live mirrors; null when the seat withdraws, is unbound or disconnects. |

<!-- END GENERATED: message-catalogue -->

Server→client payload types are TypeScript interfaces in `packages/shared/src/projections.ts` (`PlayerView`) and `protocol.ts` (`DashboardMsg`, `TerminalInfo`, `SeatLiveStats`); the REST response types are in `packages/shared/src/rest.ts`. Stored event and telemetry rows are described in [DATA-TYPES.md](DATA-TYPES.md).

**One source for the protocol, checked by the compiler.** `protocol.ts` holds one table per namespace that says which zod schema validates which message (`PLAYER_SCHEMAS`, `FACILITATOR_SCHEMAS`). The typed Socket.IO event maps in `packages/shared/src/socket.ts` are derived from them (payload = the schema's input type, plus each message's acknowledgement and every server→client payload), and every socket uses them: `Socket<PlayerServerToClient, PlayerClientToServer>` in the browsers and test clients, and on the server `Namespace<ServerSide<…>, …>`, where an incoming payload stays `unknown` until the handler has validated it with the schema from the table. The catalogue above (`MESSAGES`) is typed so that it must document exactly the messages in the tables and maps, with the same schema; a message added in one place and not the others does not compile.

### A round on the wire

A player does everything in a round with one message, `intent`, of three kinds: `plan` puts a use of their own power into a slot (or clears it), `propose` shows everyone a use of the power their layer fits, and `lock` locks in the plan. The answer's `seq` is that of the event logged: `UsePlanned`, `ProposalMade` or `SeatLockedIn`. A separated round has two parts (`PlayerView.roundPart`): in Part A (`propose`) only `propose` is accepted (a new proposal replaces the seat's earlier one), in Part B (`act`) only `plan` and `lock`; the last seat's proposal moves the round to Part B (`RoundPartChanged`), and so does the facilitator's `round:act`. Aligned rounds open in Part B. A refused intent is logged as `IntentRejected` and answered with its reason (for example `locked`: a plan or lock-in after the seat has locked in; `propose_first`: a plan or lock-in in Part A; `proposals_closed`: a proposal in Part B). The round resolves on the server, in one go, when the last active seat locks in.

```mermaid
sequenceDiagram
  autonumber
  participant F as Facilitator dashboard
  participant S as Server
  participant B as Player browser (seat 2)
  participant O as Other player browsers
  F->>S: round:start
  S->>S: append StageStarted and LabelsAssigned (first round of a stage only), then RoundStarted with the weather
  S-->>B: state (map, weather, own layer)
  S-->>O: state
  B->>S: intent (clientSeq 7, plan, slot 1, well at B2)
  S->>S: append UsePlanned
  S-->>B: ack (ok, seq), state with the plan
  S-->>O: state, without the plan
  B->>S: intent (clientSeq 8, propose, Drain NW)
  S->>S: append ProposalMade (power Pa, forSeat 1)
  S-->>B: ack (ok, seq)
  S-->>O: state with the proposal, hatched
  B->>S: intent (clientSeq 9, lock)
  S->>S: append DecisionMade per planned use, then SeatLockedIn
  S-->>B: ack (ok, seq of SeatLockedIn)
  S-->>O: state (seat 2 locked in, not what it chose)
  Note over S: the last active seat locks in, or the time limit runs out, or round:end
  S->>S: append RoundResolved, RoundCompleted (+ StageCompleted, GameCompleted)
  S-->>B: state (round summary, own points and effects)
  S-->>O: state (round summary)
```

- **Rule `manual`** (`defaultRound.rule`): the round does not resolve when everyone has locked in; it waits for the facilitator's `round:end` or the time limit.
- **Time limit or `round:end`:** every seat that has not locked in is locked in with what it planned (`DecisionMade.lockedBy` `time_limit` or `facilitator`, no `client_ts`).
- **Before the round resolves** the facilitator can withdraw a proposal (`action:revoke`, logged as `ActionRevoked`) or unlock a seat (`seat:unlock`, logged as `SeatUnlocked`); an unlocked seat plans and locks in again.
- **The round summary** shows every seat's uses and how each cell changed, but the effect of a use (for example *delivered 12 (well site)*) only to the seat that made it: it would give that seat's layer and score away ([GAME-RULES.md § 8](GAME-RULES.md#8-what-players-see)).

## 10. REST API

Used by the dashboard's data pages and by scripts. **Localhost-only** (except `/api/health` and `/api/landing`) unless `ADMIN_TOKEN` is set; then send `Authorization: Bearer <token>`. Routes with `:id` find the session in whichever database holds it. Participant look-up and erasure only search the participant database. A refused request answers with its status (400 invalid, 404 unknown session, 409 not now) and `{ "error": "<reason>" }`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness check (no data) |
| `GET` | `/api/scenarios` | Available scenarios (`ScenarioInfo`): id, title, version, description, `board` (the map size) and `boards` (the three board files: practice, A and B), or the `error` of a scenario that does not load |
| `GET` | `/api/scenarios/:id` | Full scenario for the setup preview: its three board files, the same boards read (starting map and all four layers) and its hash |
| `GET` | `/api/skins` | Every skin in `config/skins/` (the names players see; setup step 01 offers them). A skin file that does not load is left out and logged. |
| `GET` | `/api/landing` | The welcome page's status: `{ live, joinUrl: "/", certificate, fingerprintSha256 }` ([§ 4](#the-welcome-page)). Open to every client, like `/api/health`: it says only whether a session with real participants is open. |
| `GET` | `/api/server-info` | Player URLs on this machine's LAN interfaces, `landingUrls` (the welcome page URLs; empty with `LANDING_PORT=off`) for setup step 08 **Connect**, and `tls: { enabled, mode: "auto" \| "provided" \| "off", fingerprintSha256, sans, expires }` (see [§ 11](#11-security-on-the-lan)) |
| `GET` | `/api/config/session-defaults` | Default session configuration for the setup form (`config/session.default.json`, validated) |
| `GET` | `/api/sessions` | All sessions of both databases with status, newest first; `players` is `"real"` (participant database) or `"simulated"` (simulation database); `fakeSeats` lists seats played by fake players |
| `GET` | `/api/sessions/:id` | One session (metadata + reduced state + `players`) |
| `GET` | `/api/sessions/:id/events` | Full event log (for replay); demographic answers redacted |
| `GET` | `/api/sessions/:id/telemetry` | Telemetry rows of the session (`?afterId=&limit=` for paging) |
| `GET` | `/api/sessions/:id/scenario` | Scenario of the session (its boards with all four layers) + whether its files still match the recorded hash. Replay warns when they do not, but draws the board files the session recorded (`SessionCreated.boards`). |
| `POST` | `/api/sessions/:id/export` | Write a standard (pseudonymised) export to `exports/` (simulated sessions: to `exports/simulations/`) |
| `POST` | `/api/sessions/:id/anonymise` | Write an anonymised export to `exports/` |
| `GET` | `/api/sessions/:id/print/keysheet` | Printable key sheet (seat → code, blank name column). 400 for a simulated session. |
| `GET` | `/api/sessions/:id/cards` | Seats that have a takedown card. 400 for a simulated session. |
| `GET` | `/api/sessions/:id/cards/:seat` | One takedown card as a PDF (A6, in Allo, the app's font), downloaded as `takedown-card-<session>-seat<n>.pdf` |
| `POST` | `/api/sessions/:id/delete` | Delete the entire session. Body `{ "confirm": "<session id>", "deleteExports"?: true }`. Refused (409) while it is running, and while a speaker attribution of it is queued or running or an audio export of it is being written. |
| `GET` | `/api/session-deletions` | Session-deletion registers of both databases (`players` per entry) |
| `GET` | `/api/participants/:code` | Look up a participant code (typos tolerated): sessions and row counts, exports containing it, earlier erasures |
| `POST` | `/api/participants/:code/erase` | Erase all data of a code. Body `{ "confirm": "<code>", "note"?: "…" }` must repeat the code. Refused (409) while the participant is in a session that is still running, and while a speaker attribution or an audio export of one of their sessions is in progress. |
| `GET` | `/api/erasures` | Erasure register |
| `GET` | `/api/exports` | Export registers of both databases (`players` per entry; audio exports have `kind` `audio`) |
| `GET` | `/api/sessions/:id/audio` | Everything about a session's audio: tracks (no keys, no file names), cleaned tracks, jobs, deletion register, audio exports, per-seat totals, the attribution summary. A simulated session returns an empty summary. |
| `POST` | `/api/sessions/:id/audio/attribution` | Queue a speaker attribution (`202` and the job). Refused (409) while the session is still running, once the raw audio is deleted, while an audio export of it is being written, and when a job of it is already queued or running (one per session). |
| `GET` | `/api/audio/jobs/:jobId` | Job status: progress, the attribution summary when done (engine version, talk time, overlap, grade, and a quality block with the speech detector, calibration status, margin, drift and coverage per seat, ambiguous share and warnings), the error when failed |
| `GET` | `/api/sessions/:id/audio/segments` | Who spoke when (JSON, timing only); empty until an attribution has run |
| `POST` | `/api/sessions/:id/audio/export` | **Export audio**, the only way sound leaves the encrypted store. Body: `kind` (`raw`, `clean` or `both`), optional `seats`, optional `note`. Writes WAV files and a manifest to `exports/<sessionId>/audio-AU-….partial/`, registers the export, then renames the folder to `audio-AU-…/` (half-written folders are removed at the next start); no browser download. Refused (409) while the session is still running and while a speaker attribution of it is queued or running. |
| `POST` | `/api/sessions/:id/audio/delete` | Delete raw audio (`scope` `raw`) or all audio (`all`). The body must repeat the session id. Refused (409) while the session is still running, while a speaker attribution of it is queued or running, and while an audio export of it is being written. |

## 11. Security on the LAN

| Threat | Control |
| --- | --- |
| A player opens the facilitator dashboard or the API from their PC | `/facilitator` page, `/facilitator` namespace and `/api/*` accept only loopback connections (`127.0.0.1`, `::1`) unless `ADMIN_TOKEN` is set. The remote address is used **only** for this check; it is never logged or stored. |
| Remote facilitator access needed (e.g. a second laptop) | Set a long random `ADMIN_TOKEN`. The dashboard sends it as a bearer header and in the socket `auth` payload. Do not put it in URLs (URLs can end up in logs and browser history). The dashboard keeps it in the tab's `sessionStorage` (it survives a reload, not a closed tab), never in `localStorage`, which the player pages on the same address could read. |
| A player reads other players' data via browser devtools | Not possible: the server never sends a player another seat's knowledge layer, plan or private score, nor the effect of another seat's use (see [ARCHITECTURE.md § 8](ARCHITECTURE.md#8-projections-who-sees-what)). |
| A player forges messages (e.g. acting for another seat) | The seat comes from the server-side socket binding, never from the payload. Every payload is schema-validated, and rules are enforced on the server. |
| A browser pretends to be a fake player to skip consent | Not possible: a client is fake only if the server registered its terminal key before starting it. Nothing a client sends can set the flag. |
| Eavesdropping on the LAN | HTTPS is on by default (`WKWA_TLS=auto`), so game actions, consent and demographic answers (all pseudonymised) and any microphone audio are **encrypted** on the LAN. Only with `WKWA_TLS=off` do they cross it in plaintext; use that for development and tests on `localhost` only. |
| A device on the LAN poses as the server (man in the middle) | The certificate is self-signed, so a browser cannot tell by itself that it is talking to the real laptop: it warns, and the participant accepts the warning. A rogue device would show a warning too, for a certificate with a **different fingerprint**. Controls: a dedicated network that only you control, the address taken from the facilitator, and the fingerprint compared in setup step 08 ([SESSION-RUNBOOK.md § 10](SESSION-RUNBOOK.md#10-https-and-the-certificate-warning)). |
| Someone copies the certificate's private key | `data/tls/self-signed-key.pem` is readable only by the laptop user (mode `0600` on Linux and macOS), lives in the git-ignored `data/` folder, and is never sent anywhere. On Windows, and on FAT/exFAT drives, file modes do not apply: the key has the folder's permissions, so keep `data/` in your own user profile on a laptop no one else logs in to. Delete `data/tls/` to make a new key at the next start (participants then accept a new warning). |
| Someone learns from the welcome page that a session is running | The welcome page is plain HTTP, so anyone on the LAN can open it. Its status says only whether a session with real participants is open, the join link and the certificate's kind and fingerprint (both public anyway). No session id, no names, nothing a participant typed. It opens no socket. |
| A device on the LAN alters the plain-HTTP welcome page (e.g. a link to a rogue server) | Plain HTTP is not protected against tampering. The game page itself is HTTPS, so a rogue server still shows a warning for a certificate with a different fingerprint. Compare the fingerprint with setup step 08, not only with the one on the welcome page (that copy came over plain HTTP). And use a dedicated network that only you control. |
| Rogue devices on the network | Use WPA2/3 with a password only you know, or wired connections; switch off the router's WAN. |

**HTTPS with a self-signed certificate (default).** Browsers only give a page the microphone (`getUserMedia`) in a *secure context*: a page loaded over HTTPS, or from `localhost`. Player PCs open the server by its LAN address, so the server must speak HTTPS. A closed LAN has no internet and no public domain name, so no publicly trusted certificate is possible, and the participants' own laptops cannot have a local certificate authority (such as [mkcert](https://github.com/FiloSottile/mkcert)'s) installed beforehand. The server therefore makes its own certificate at start-up (`apps/server/src/tls.ts`, with the [`selfsigned`](https://www.npmjs.com/package/selfsigned) library; no `openssl` needed, so it works on every OS):

| Property | Value |
| --- | --- |
| Key | ECDSA P-256, made on the laptop, never leaves it |
| Validity | 397 days (from one day in the past, so a PC whose clock is slightly behind still accepts it) |
| Extensions | `basicConstraints CA:false` (it cannot sign other certificates), `keyUsage digitalSignature`, `extKeyUsage serverAuth` |
| Names (SANs) | DNS `localhost`, the laptop's host name and `<host name>.local`; IP `127.0.0.1`, `::1` and **every non-internal IPv4 address** of the laptop |
| Files | `data/tls/self-signed-cert.pem` and `data/tls/self-signed-key.pem` (mode `0600`); names, expiry and fingerprint are read from the certificate itself |
| Fingerprint | SHA-256 of the certificate, as `AB:CD:…` (32 pairs). Printed at start-up, shown in setup step 08 and returned by `GET /api/server-info`. Browsers show the same value in their certificate viewer (some with spaces instead of colons). |

```mermaid
flowchart TD
  S["Server start"] --> P{"TLS_CERT and TLS_KEY set?"}
  P -->|"yes"| PR["HTTPS with your certificate<br/>mode provided"]
  P -->|"no"| O{"WKWA_TLS"}
  O -->|"off"| H["Plain HTTP<br/>dev and tests only"]
  O -->|"auto (default)"| E{"data/tls/ has a certificate<br/>and its matching key?"}
  E -->|"no"| C["Make a new certificate<br/>(or a new one if the files are damaged)"]
  E -->|"yes"| N{"Covers every current<br/>address and host name?"}
  N -->|"no: the laptop is on another network"| R["Make a new certificate<br/>browsers warn again"]
  N -->|"yes"| X{"Expires within 30 days?"}
  X -->|"yes"| R
  X -->|"no"| U["Reuse it<br/>accepted warnings stay accepted"]
```

The certificate is **reused across restarts**, so a browser that accepted it once is not warned again. Addresses that have gone away (e.g. Wi-Fi switched off) do not count: only a *new* address or host name, near expiry (or a certificate that is not valid yet because the clock was set back), or missing or damaged files make a new one. A new certificate keeps the names of the old one as well, so a laptop that moves between two networks (lab and home) settles on one certificate that covers both. Virtual network adapters count too (VPN, Docker, WSL or Hyper-V adapters): switch on the ones you need *before* the first start, because one that comes up with a new address later makes a new certificate. The start-up banner says which case applied, and names the missing addresses; the server log only records the case, never addresses or host names. Each new certificate has a new fingerprint and makes every browser warn once more, so keep the laptop's IP address fixed ([§ 2](#2-physical-topology)).

Each participant accepts the warning **once per browser**, talked through it by the facilitator: [SESSION-RUNBOOK.md § 10](SESSION-RUNBOOK.md#10-https-and-the-certificate-warning) has the steps for Chrome, Edge, Firefox and Safari. The facilitator accepts it once too, for `https://localhost:3000/facilitator`. Fake players and `npm run bots` connect to the server without checking its certificate: they are the server's own test clients, over loopback. For bots against another machine, `--insecure` must be given explicitly.

**Your own certificate.** If you have a certificate the player PCs trust (for example from a university CA, or mkcert where you control the PCs), start with `TLS_CERT=… TLS_KEY=… npm start`. It takes precedence over `WKWA_TLS`, its fingerprint is shown in the same places, and the browsers show no warning.

**The welcome page is plain HTTP on purpose.** It must open before the browser has accepted the certificate, so it can explain the warning. It is not a secure context, so it cannot and does not open the microphone; it sends nothing but its own status. The microphone, consent and every game message are only on the HTTPS game page.

**Plain HTTP** (`WKWA_TLS=off`) is meant for development and tests on the laptop itself. Browsers on other PCs then have no microphone, and traffic crosses the LAN unencrypted. Record the TLS set-up in your data management plan.

**Firewall.** The laptop must accept incoming TCP connections on `PORT` and on `LANDING_PORT` (unless it is `off`):

| OS | Command / action |
| --- | --- |
| Linux (ufw) | `sudo ufw allow 3000,8080/tcp` |
| Linux (firewalld) | `sudo firewall-cmd --add-port=3000/tcp --add-port=8080/tcp` |
| Windows | Allow Node.js on *private* networks when prompted, or add an inbound rule for TCP 3000 and 8080 |
| macOS | System Settings → Network → Firewall → allow incoming connections for `node` |

## 12. Session-day network checklist

- [ ] Router powered on, WAN unplugged, SSID/password known only to the research team
- [ ] Laptop connected (cable) and has its expected IP (`ip addr` / `ipconfig`)
- [ ] Firewall allows TCP `3000` and `8080`
- [ ] `npm start` → passphrase entered → server prints the `http://…:8080` welcome page URL, the `https://` player URL and the certificate fingerprint (and *reusing* the certificate, if the laptop's address has not changed)
- [ ] Facilitator dashboard opens at `https://localhost:3000/facilitator` (certificate warning accepted once)
- [ ] Each player PC opens the welcome page (`http://LAPTOP-IP:8080`); once the session is created it clicks **Join live session**, accepts the certificate warning ([SESSION-RUNBOOK.md § 10](SESSION-RUNBOOK.md#10-https-and-the-certificate-warning)) and shows **Client N**, and all 4 clients appear on the dashboard
- [ ] Sessions with audio: the player URL is `https://`, and every player PC has accepted the warning (otherwise it has no microphone)
- [ ] Optional: run `npm run bots -- --count 4` *before* participants arrive, for a full rehearsal on the real network
- [ ] Player browsers in full-screen, notifications and screen savers off, power-saving sleep disabled

## 13. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Player PC: "This site can't be reached" | Wrong IP, firewall, or the server is bound to another interface | Check the `https://` URL printed by the server; open the firewall port; set `HOST=0.0.0.0` |
| Works on the laptop, not on PCs | Wi-Fi client isolation (common on venue/guest networks) | Use your own router; disable "AP/client isolation" |
| Client never appears on the dashboard | Page loaded from a cached or old URL; JavaScript blocked | Hard-reload (Ctrl+Shift+R); check the browser console |
| Two PCs show the same client number | Same browser profile synced or copied (identical `localStorage`) | Clear site data on one PC and reload |
| Repeated "Reconnecting…" | Wi-Fi power saving, weak signal | Use cables; disable power saving on the network adapter |
| Player's browser says the microphone is blocked, or never asks for it | The page is not a secure context (typed `http://`, or the server runs with `WKWA_TLS=off`), or the permission was refused earlier | Open the `https://` URL and accept the certificate warning; then follow the fix steps on the player's screen (Chrome, Edge, Firefox, Safari and macOS, Windows, Linux each have their own) |
| LIVE shows a Mic column of `[NO SIGNAL]`, a growing upload backlog `↑ n`, or *mics 3/4* | A muted or unplugged microphone, or a weak or interrupted connection (chunks wait in the browser and are resent) | Ask the participant to check the mic and the connection; the backlog drains after a reconnect. A track that ended with `disconnect` shows in the wrap-up audio check. |
| Large `rttMs` / clock offset jumps on the dashboard | Congested Wi-Fi, PC under load | Move closer to the router or use cables; close other apps |
| Facilitator page says "forbidden" | Opened from another machine without `ADMIN_TOKEN` | Open it on the laptop via `https://localhost:3000/facilitator`, or set `ADMIN_TOKEN` |
| "Your connection is not private" (Chrome, Edge), "Warning: Potential Security Risk Ahead" (Firefox), "This Connection Is Not Private" (Safari) | Expected: the server's certificate is self-signed | Accept it once per browser: [SESSION-RUNBOOK.md § 10](SESSION-RUNBOOK.md#10-https-and-the-certificate-warning). Compare the fingerprint with setup step 08 if in doubt. |
| The warning is back on a PC that had accepted it | The server made a new certificate (new LAN address or host name, near expiry, or `data/tls/` deleted; the start-up banner says which), or another browser, profile or private window is used | Accept it again. Keep the laptop's IP address fixed (DHCP reservation) so the certificate stays the same. |
| `NET::ERR_CERT_COMMON_NAME_INVALID` (Chrome, Edge) or `SSL_ERROR_BAD_CERT_DOMAIN` (Firefox) | The address in the URL is not in the certificate: the laptop got a new address while the server was running, or the page was opened by another name | Restart the server (it makes a certificate that covers the current addresses) and open one of the URLs it prints |
| `NET::ERR_CERT_DATE_INVALID` | The PC's clock is more than a day off, or the certificate expired while the server kept running | Set the PC's clock right; restart the server |
| "didn't send any data" (`ERR_EMPTY_RESPONSE`), "the connection was reset" or "the server unexpectedly dropped the connection" | The URL starts with `http://`, but the server speaks HTTPS on that port | Type `https://`. Or open the welcome page (`http://LAPTOP-IP:8080`) and click **Join live session**. |
| No "Proceed"/"Accept the risk" link on the warning page | The browser is managed (company or school policy forbids certificate exceptions) | Use another browser on that PC, or another device |
| Safari: the page loads but stays on "Reconnecting…", or reacts slowly | Safari may refuse secure WebSockets to a self-signed server; Socket.IO then falls back to HTTP long-polling | Usually it still works, just more slowly. Otherwise use Chrome, Edge or Firefox on that Mac. |
| Server stops at start with "Set both TLS_CERT and TLS_KEY" or "TLS_KEY does not belong…" | Only one of the two is set, or they are not a pair | Set both to a matching pair, or unset both to use the self-signed certificate |
| Server stops at start with "WKWA_TLS must be…" or "LANDING_PORT must be…" | A typo in the environment | Use `auto` or `off` for `WKWA_TLS`, and a port number or `off` for `LANDING_PORT` (the data CLI, `npm run cli`, still works meanwhile) |
| Start-up banner: "LANDING_PORT 8080: welcome page not started (…)" | Another program uses the port, or the port needs administrator rights (below 1024 on Linux) | Set `LANDING_PORT` to a free port, or `off` and give players the game page URL. The game server runs either way. |
| Welcome page: no **Join live session** button | No session with real participants is open yet (simulated sessions never show it), or the session has ended | Create the session (setup step 07); the button appears within 2 s |
| Welcome page: "cannot reach the game server" | The server stopped, or the PC lost the network | Check the laptop and the connection; the page tries again every 2 s |
| Welcome page: "The welcome page is not built yet" | The client was not built | Run `npm run build`, then restart the server |
| A new certificate at every start, although the laptop stays on the same network | A virtual adapter (VPN, Docker, WSL, Hyper-V) gets a new address each time | Switch that adapter off before starting the server for sessions. The start-up banner names the address that was missing. |

## 14. Microphone audio on the network

Audio uses the existing `/player` socket and the HTTPS port, so it needs no extra port. Design and storage: [AUDIO.md](AUDIO.md). The message tables are in [§ 9](#9-message-catalogue).

| Topic | Detail |
| --- | --- |
| Secure context | Browsers expose the microphone only on HTTPS pages (or `localhost`), so a session with audio needs the default `WKWA_TLS=auto` ([§ 11](#11-security-on-the-lan)). Setup step 05 warns when the server runs plain HTTP. The welcome page is plain HTTP and never uses the microphone. |
| Messages | Players send `mic:check`, `calibration:ready`, `audio:start`, `audio:chunk`, `audio:stop` and `audio:level`. The facilitator sends `calibration:start`, `calibration:redo`, `calibration:skip`, `mic:skip`, `recording:pause` and `recording:resume`. |
| Chunk size | A chunk is 5 s of 16 kHz mono 16-bit PCM, about 160 KB, sent as a binary attachment (not base64). The server accepts 1 to 96 000 samples (up to 6 s); the Socket.IO limit is 1 MB per message. |
| Data rate | About 32 kB/s per seat, so about 130 kB/s for four players: far below a LAN's capacity, but more than the rest of the game together. Use cables where you can. |
| Acknowledgements | `audio:start`, `audio:chunk` and `audio:stop` carry an acknowledgement `{ ok: true }` (also for a repeat) or `{ ok: false, error, retry }`. `retry: false` is permanent and the browser drops the item; `retry: true` is transient and it sends again with back-off. `audio:level` has none. |
| Retries | The browser keeps unacknowledged chunks in memory (up to 30 minutes), sends them in order, one at a time, and resends at once after a reconnect. A chunk with the same `trackId` and `seq` is stored once. |
| Late chunks | The server closes a seat's track when its socket drops. The track accepts chunks for 35 minutes after the close, then refuses them. Audio captured during a recording pause or after the game was complete is never stored. |
| Volatile levels | `audio:level` is about 4 per second and may be dropped when the network is busy. It is never stored and only feeds the LIVE mic column. |
| Reconnect | After a drop the browser reconnects with its seat token ([§ 7](#7-disconnects-and-reconnects)), resends what is pending, and starts a new track with reason `reconnect`. A game auto-pause does not stop recording; only the facilitator's *Pause recording* does. |
| Certificates | The certificate is for the laptop's addresses only. Participants accept the browser warning and **compare the fingerprint** with setup step 08 instead of installing any certificate: nobody should install a root certificate on their own laptop for this study ([§ 11](#11-security-on-the-lan)). |
