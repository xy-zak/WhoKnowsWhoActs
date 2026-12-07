import { LET_IN, WEATHER_ROUNDS_TEXT } from "@wkwa/shared";

/**
 * Semantic icon table: every concept in the app has exactly ONE Iconoir icon (the play screen and
 * the board's controls, inside <LineIcons>) and at most one Allo glyph (everywhere else, GLYPHS
 * below). Components never import iconoir-react directly; they use <Icon name="…"/>, which shows
 * whichever the part of the page uses. docs/UI-RULES.md § 6 is generated from these tables.
 */
export const ICON_TABLE = {
  // navigation & structure
  setup: { iconoir: "Settings", meaning: "Setup tab, configuration" },
  live: { iconoir: "AntennaSignal", meaning: "Live tab and indicator, running session" },
  replay: { iconoir: "ClockRotateRight", meaning: "Replay tab" },
  database: { iconoir: "Database", meaning: "Database tab, stored sessions" },
  next: { iconoir: "NavArrowRight", meaning: "Next step" },
  back: { iconoir: "NavArrowLeft", meaning: "Previous step" },
  close: { iconoir: "Xmark", meaning: "Close a popup or panel, cancel" },
  help: { iconoir: "HelpCircle", meaning: "Help / keyboard shortcuts" },
  info: { iconoir: "InfoCircle", meaning: "Information callout" },
  // session flow
  scenario: { iconoir: "Map", meaning: "Scenario, map" },
  rounds: { iconoir: "Repeat", meaning: "Rounds, round rules" },
  visibility: { iconoir: "Eye", meaning: "Visibility, what players see, player mirrors" },
  onboarding: { iconoir: "Journal", meaning: "Onboarding, briefing" },
  consent: { iconoir: "ShieldCheck", meaning: "Consent" },
  demographics: { iconoir: "TextBox", meaning: "Demographics questionnaire" },
  tag: { iconoir: "Hashtag", meaning: "Session tags" },
  notes: { iconoir: "EditPencil", meaning: "Notes, facilitator annotations" },
  review: { iconoir: "List", meaning: "Review / summary, event log" },
  create: { iconoir: "Plus", meaning: "Create a new session" },
  start: { iconoir: "Play", meaning: "Start / resume (onboarding, round, replay playback)" },
  pause: { iconoir: "Pause", meaning: "Pause" },
  endRound: { iconoir: "SkipNext", meaning: "End the current round" },
  stop: { iconoir: "Prohibition", meaning: "End game early, abort session" },
  archive: { iconoir: "Archive", meaning: "Close (archive) a session" },
  resumeSession: { iconoir: "SystemRestart", meaning: "Re-attach an unfinished session" },
  // seats & players
  seat: { iconoir: "User", meaning: "A seat / player" },
  seats: { iconoir: "Group", meaning: "All seats" },
  client: { iconoir: "Computer", meaning: "A client: a connected player browser / PC" },
  bind: { iconoir: "UserPlus", meaning: "Bind a client to a seat" },
  withdraw: { iconoir: "UserXmark", meaning: "Withdraw a participant / unbind a seat" },
  agent: { iconoir: "Cpu", meaning: "A simulated player (agent) in a seat" },
  simulation: { iconoir: "Flask", meaning: "Simulated session, simulation database" },
  fake: {
    iconoir: "TestTube",
    meaning: "A fake player: a test client the server created, not a participant",
  },
  labels: {
    iconoir: "Label",
    meaning: "K/P labels; which seat holds which power (setup step 07, Edit powers)",
  },
  randomise: { iconoir: "DiceFive", meaning: "Random draw (a pairing drawn with a logged seed)" },
  connected: { iconoir: "Wifi", meaning: "Connected" },
  disconnected: { iconoir: "WifiOff", meaning: "Disconnected" },
  idle: { iconoir: "Hourglass", meaning: "Idle / waiting" },
  hidden: { iconoir: "EyeClosed", meaning: "Tab hidden / not visible" },
  // map actions
  propose: {
    iconoir: "ChatBubbleEmpty",
    meaning:
      "Propose a use: a suggestion, shown to everyone, that changes nothing (Part A; the feed; a proposal on the board)",
  },
  decide: {
    iconoir: "DoubleCheck",
    meaning: "Plan a use of your own power (Plan here, Change, Plan this; your uses this round)",
  },
  revoke: { iconoir: "Undo", meaning: "Withdraw a proposal" },
  // the game board (themed skins; a 'plain' skin draws letters and shapes instead)
  farm: { iconoir: "Farm", meaning: "Farm land on the map" },
  nature: { iconoir: "PineTree", meaning: "Nature on the map" },
  water: { iconoir: "Droplet", meaning: "Water: one droplet per level on the map" },
  wetter: { iconoir: "Rain", meaning: "Weather: wetter this round (+1)" },
  drier: { iconoir: "SunLight", meaning: "Weather: drier this round (−1)" },
  weather: {
    iconoir: "CloudSunny",
    meaning: `A round with weather (setup rounds ${WEATHER_ROUNDS_TEXT.forecast}, so it hits the start of rounds ${WEATHER_ROUNDS_TEXT.hits}); only the ground-types holder sees where it hits`,
  },
  shelter: {
    iconoir: "Umbrella",
    meaning: "The water board's Shelter: the weather skips a province this round",
  },
  drying: {
    iconoir: "DropletHalf",
    meaning: `Untended land dries out: −1 on a province in which no one use reaches at least ${LET_IN.tendCells} cells`,
  },
  rolePa: { iconoir: "SeaWaves", meaning: "Power Pa (water board): drain, wet or shelter a province" },
  rolePb: { iconoir: "OilIndustry", meaning: "Power Pb (water company): wells (a pump)" },
  rolePc: { iconoir: "Leaf", meaning: "Power Pc (nature fund): protecting a block" },
  rolePd: { iconoir: "Megaphone", meaning: "Power Pd (farm advisory): farming a block intensely" },
  unknown: { iconoir: "QuestionMark", meaning: "Not known yet: what another player will do" },
  health: { iconoir: "Heart", meaning: "System health: the shared score" },
  score: { iconoir: "Trophy", meaning: "A private score" },
  knowledge: { iconoir: "LightBulb", meaning: "A player's knowledge layer (their card in the hand)" },
  legend: { iconoir: "Book", meaning: "The key to the board's symbols" },
  results: { iconoir: "StatsReport", meaning: "A round's results" },
  zoomIn: { iconoir: "Plus", meaning: "Zoom in" },
  zoomOut: { iconoir: "Minus", meaning: "Zoom out" },
  zoomReset: { iconoir: "Expand", meaning: "Reset map view" },
  // communication & monitoring
  broadcast: { iconoir: "Megaphone", meaning: "Broadcast a message to players" },
  timeline: { iconoir: "Timer", meaning: "Timeline, round timer" },
  telemetry: { iconoir: "Activity", meaning: "Live telemetry" },
  clock: { iconoir: "Clock", meaning: "Session clock" },
  // audio (microphone recording, § 8.1)
  microphone: { iconoir: "Microphone", meaning: "Microphone being recorded (REC), mic OK" },
  microphoneOff: {
    iconoir: "MicrophoneMute",
    meaning: "Not recording: recording paused, audio off, mic skipped",
  },
  microphoneWarning: {
    iconoir: "MicrophoneWarning",
    meaning: "Microphone problem: no signal, permission denied, error",
  },
  voice: { iconoir: "Voice", meaning: "Mic calibration, a seat's speaking turn" },
  upload: { iconoir: "CloudUpload", meaning: "Audio upload backlog (recorded chunks not yet on the server)" },
  // data
  export: { iconoir: "DatabaseExport", meaning: "Export a session" },
  anonymise: { iconoir: "Fingerprint", meaning: "Anonymised export" },
  print: { iconoir: "Printer", meaning: "Print a page" },
  keysheet: { iconoir: "Key", meaning: "Key sheet (code ↔ handwritten name)" },
  cards: { iconoir: "MultiplePages", meaning: "Takedown cards" },
  erase: { iconoir: "Trash", meaning: "Erase participant data (irreversible)" },
  search: { iconoir: "Search", meaning: "Look up" },
  refresh: { iconoir: "Refresh", meaning: "Reload a list" },
  register: { iconoir: "Reports", meaning: "Erasure / export register" },
  // status & appearance
  ok: { iconoir: "Check", meaning: "Done, valid" },
  done: { iconoir: "CheckCircle", meaning: "Step complete" },
  warning: { iconoir: "WarningTriangle", meaning: "Warning, destructive confirmation" },
  error: { iconoir: "XmarkCircle", meaning: "Error" },
  lock: {
    iconoir: "Lock",
    meaning: "Locked: a setup step that can no longer change; uses locked in for the round (Lock in, Unlock)",
  },
  display: { iconoir: "Accessibility", meaning: "How the player screens look (one fixed display)" },
} as const;

export type IconName = keyof typeof ICON_TABLE;

/** Glyphs that mark a state (● ○): shown in status tags, never on a button. */
export const STATE_GLYPHS: ReadonlySet<IconName> = new Set([
  "connected",
  "disconnected",
  "idle",
  "hidden",
  "microphone",
  "microphoneOff",
]);

/**
 * Allo's own glyphs, set like the text around them, outside <LineIcons>. Only the concepts Allo
 * has a glyph for get one; elsewhere the word carries the meaning.
 */
export const GLYPHS: Partial<Record<IconName, string>> = {
  next: "→",
  back: "←",
  close: "✕",
  create: "+",
  start: "▸",
  endRound: "⇥",
  resumeSession: "↩",
  tag: "#",
  connected: "●",
  disconnected: "○",
  idle: "○",
  hidden: "○",
  revoke: "↺",
  zoomIn: "+",
  zoomOut: "−",
  microphone: "●",
  microphoneOff: "○",
  microphoneWarning: "⚠",
  upload: "↑",
  export: "↓",
  search: "⌕",
  refresh: "↻",
  ok: "✓",
  done: "✓",
  warning: "⚠",
  error: "✗",
  lock: "■",
};
