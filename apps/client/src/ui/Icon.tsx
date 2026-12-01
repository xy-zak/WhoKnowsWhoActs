import {
  Accessibility,
  Activity,
  AntennaSignal,
  Archive,
  Brightness,
  Check,
  CheckCircle,
  Clock,
  ClockRotateRight,
  CloudUpload,
  Computer,
  Cpu,
  Database,
  DatabaseExport,
  DiceFive,
  DoubleCheck,
  EditPencil,
  Expand,
  Eye,
  EyeClosed,
  Fingerprint,
  Flask,
  Group,
  HalfMoon,
  Hashtag,
  HelpCircle,
  Hourglass,
  InfoCircle,
  Journal,
  Key,
  Label,
  List,
  Lock,
  Map as MapIcon,
  MapPin,
  Megaphone,
  Microphone,
  MicrophoneMute,
  MicrophoneWarning,
  Minus,
  MultiplePages,
  NavArrowLeft,
  NavArrowRight,
  Pause,
  Play,
  Plus,
  Printer,
  Prohibition,
  Refresh,
  Repeat,
  Reports,
  Search,
  Settings,
  ShieldCheck,
  SkipNext,
  Sparks,
  SunLight,
  SystemRestart,
  TestTube,
  Text,
  TextArrowsUpDown,
  TextBox,
  Timer,
  Trash,
  Undo,
  User,
  UserPlus,
  UserXmark,
  Voice,
  WarningTriangle,
  Wifi,
  WifiOff,
  Xmark,
  XmarkCircle,
} from "iconoir-react";
import type { ComponentType, SVGProps } from "react";
import { GLYPHS, type IconName, STATE_GLYPHS } from "./icons";

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

/** Semantic name → Iconoir component. Must match ICON_TABLE in ./icons.ts (checked by a unit test). */
export const ICONS: Record<IconName, IconComponent> = {
  setup: Settings,
  live: AntennaSignal,
  replay: ClockRotateRight,
  database: Database,
  next: NavArrowRight,
  back: NavArrowLeft,
  close: Xmark,
  help: HelpCircle,
  info: InfoCircle,
  scenario: MapIcon,
  rounds: Repeat,
  visibility: Eye,
  onboarding: Journal,
  consent: ShieldCheck,
  demographics: TextBox,
  tag: Hashtag,
  notes: EditPencil,
  review: List,
  create: Plus,
  start: Play,
  pause: Pause,
  endRound: SkipNext,
  stop: Prohibition,
  archive: Archive,
  resumeSession: SystemRestart,
  seat: User,
  seats: Group,
  client: Computer,
  bind: UserPlus,
  withdraw: UserXmark,
  agent: Cpu,
  simulation: Flask,
  fake: TestTube,
  labels: Label,
  randomise: DiceFive,
  connected: Wifi,
  disconnected: WifiOff,
  idle: Hourglass,
  hidden: EyeClosed,
  propose: MapPin,
  decide: DoubleCheck,
  revoke: Undo,
  zoomIn: Plus,
  zoomOut: Minus,
  zoomReset: Expand,
  broadcast: Megaphone,
  timeline: Timer,
  telemetry: Activity,
  clock: Clock,
  microphone: Microphone,
  microphoneOff: MicrophoneMute,
  microphoneWarning: MicrophoneWarning,
  voice: Voice,
  upload: CloudUpload,
  export: DatabaseExport,
  anonymise: Fingerprint,
  print: Printer,
  keysheet: Key,
  cards: MultiplePages,
  erase: Trash,
  search: Search,
  refresh: Refresh,
  register: Reports,
  ok: Check,
  done: CheckCircle,
  warning: WarningTriangle,
  error: XmarkCircle,
  lock: Lock,
  themeLight: SunLight,
  themeDark: HalfMoon,
  themeContrast: Brightness,
  display: Accessibility,
  font: Text,
  textSize: TextArrowsUpDown,
  animations: Sparks,
};

/**
 * Icon sizes: 16 inline (default), 20 buttons/headers, 24 popup titles. Stroke is always 1.5.
 * Renders the Iconoir icon for the play screen's look and, when the concept has one, the Allo glyph
 * for the harness look; the stylesheet shows only the one the look uses (ui/log.css).
 */
export function Icon({ name, size = 16, label }: { name: IconName; size?: 16 | 20 | 24; label?: string }) {
  const C = ICONS[name];
  const glyph = GLYPHS[name];
  const a11y = label ? { role: "img" as const, "aria-label": label } : { "aria-hidden": true as const };
  return (
    <>
      <C
        width={size}
        height={size}
        style={{
          width: `calc(${size}px * var(--icon-scale, 1))`,
          height: `calc(${size}px * var(--icon-scale, 1))`,
        }}
        strokeWidth={1.5}
        className="icon"
        {...a11y}
      />
      {glyph && (
        <span className={STATE_GLYPHS.has(name) ? "gicon gicon-state" : "gicon"} {...a11y}>
          {glyph}
        </span>
      )}
    </>
  );
}
