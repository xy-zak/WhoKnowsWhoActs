import {
  Accessibility,
  Activity,
  AntennaSignal,
  Archive,
  Book,
  ChatBubbleEmpty,
  Check,
  CheckCircle,
  Clock,
  ClockRotateRight,
  CloudSunny,
  CloudUpload,
  Computer,
  Cpu,
  Database,
  DatabaseExport,
  DiceFive,
  DoubleCheck,
  Droplet,
  DropletHalf,
  EditPencil,
  Expand,
  Eye,
  EyeClosed,
  Farm,
  Fingerprint,
  Flask,
  Group,
  Hashtag,
  Heart,
  HelpCircle,
  Hourglass,
  InfoCircle,
  Journal,
  Key,
  Label,
  Leaf,
  LightBulb,
  List,
  Lock,
  Map as MapIcon,
  Megaphone,
  Microphone,
  MicrophoneMute,
  MicrophoneWarning,
  Minus,
  MultiplePages,
  NavArrowLeft,
  NavArrowRight,
  OilIndustry,
  Pause,
  PineTree,
  Play,
  Plus,
  Printer,
  Prohibition,
  QuestionMark,
  Rain,
  Refresh,
  Repeat,
  Reports,
  Search,
  SeaWaves,
  Settings,
  ShieldCheck,
  SkipNext,
  StatsReport,
  SunLight,
  SystemRestart,
  TestTube,
  TextBox,
  Timer,
  Trash,
  Trophy,
  Umbrella,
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
import { type ComponentType, createContext, type ReactNode, type SVGProps, useContext } from "react";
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
  propose: ChatBubbleEmpty,
  decide: DoubleCheck,
  revoke: Undo,
  farm: Farm,
  nature: PineTree,
  water: Droplet,
  wetter: Rain,
  drier: SunLight,
  weather: CloudSunny,
  shelter: Umbrella,
  drying: DropletHalf,
  rolePa: SeaWaves,
  rolePb: OilIndustry,
  rolePc: Leaf,
  rolePd: Megaphone,
  unknown: QuestionMark,
  health: Heart,
  score: Trophy,
  knowledge: LightBulb,
  legend: Book,
  results: StatsReport,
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
  display: Accessibility,
};

/** Which icons a part of the page shows: Allo's glyphs (the default) or the Iconoir line icons. */
const LineIconContext = createContext(false);

/**
 * The play screen (and the board's own controls) show the Iconoir line icons: the game needs more
 * pictures than Allo has glyphs. Everything inside this provider does; portals (popups, tooltips)
 * opened from inside it too.
 */
export function LineIcons({ children }: { children: ReactNode }) {
  return <LineIconContext.Provider value={true}>{children}</LineIconContext.Provider>;
}

/**
 * A concept's icon (docs/UI-RULES.md § 6). Inside <LineIcons>: its Iconoir icon, `size` px at a
 * 16 px root (in rem, so it grows with the text), stroke 1.5. Elsewhere: its Allo glyph, set like the
 * text around it, or nothing when Allo has none (the word carries the meaning), unless `fallback`
 * asks for the line icon then (an icon-only button must show something).
 */
export function Icon({
  name,
  size = 16,
  label,
  fallback = false,
}: {
  name: IconName;
  size?: 16 | 20 | 24;
  label?: string;
  fallback?: boolean;
}) {
  const line = useContext(LineIconContext);
  const glyph = GLYPHS[name];
  const a11y = label ? { role: "img" as const, "aria-label": label } : { "aria-hidden": true as const };
  if (!line && glyph)
    return (
      <span className={STATE_GLYPHS.has(name) ? "gicon gicon-state" : "gicon"} {...a11y}>
        {glyph}
      </span>
    );
  if (!line && !fallback) return null;
  const C = ICONS[name];
  const side = `${size / 16}rem`;
  return <C width={side} height={side} strokeWidth={1.5} className="icon" {...a11y} />;
}

/**
 * An icon inside an SVG drawing (the map): placed at (x, y) with side `size` in the drawing's units,
 * stroked in `color`. Same semantic names as <Icon>.
 */
export function SvgIcon({
  name,
  x,
  y,
  size,
  color = "currentColor",
  strokeWidth = 1.6,
  className,
}: {
  name: IconName;
  x: number;
  y: number;
  size: number;
  color?: string;
  strokeWidth?: number;
  className?: string;
}) {
  const C = ICONS[name];
  return (
    <C
      x={x}
      y={y}
      width={size}
      height={size}
      strokeWidth={strokeWidth}
      color={color}
      className={className}
      aria-hidden
      pointerEvents="none"
    />
  );
}
