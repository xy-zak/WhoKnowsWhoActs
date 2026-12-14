/*
 * What is compared, with its colour and its words. Each colour follows its entity everywhere on the
 * page, and every set was checked with the dataviz validator on white (all pairs):
 *  - the roles: the app's knowledge colours Ka–Kd (ui/tokens.ts);
 *  - the policies: ink for the oracle (the ceiling everything is read against), the app's violet,
 *    ochre (the weather's dry ring) and cyan (seat 2), and the board's warm grey for idle (it does
 *    nothing; below 3:1, so its line is labelled and the raw table has its values);
 *  - the three bars: the board's water blue, a wheat ochre and a nature green;
 *  - the conditions: no hue, filled (aligned: the seat holds its own layer) or hollow (separated),
 *    the same filled / hollow that marks knowing or guessing a layer.
 */

export const INK = "#171717";
export const FAINT = "#858585";
export const DANGER = "#d52229";

export const POWERS = [
  { key: "Pa", label: "Water board", color: "#1d61e9" },
  { key: "Pb", label: "Water company", color: "#c20a0a" },
  { key: "Pc", label: "Nature fund", color: "#246b53" },
  { key: "Pd", label: "Farm advisory", color: "#e07000" },
];

/** `does`: what the policy does on the board (bots.ts); `stands`: the players it stands in for. */
export const POLICIES = [
  {
    key: "oracle",
    label: "Oracle",
    color: INK,
    does: "One planner sees all four knowledge layers and the weather forecast, and picks all four uses together. Each round it tries combinations of uses, changing one seat at a time from three starting points, and keeps the one that leaves system health highest after the round; ties go to the larger sum of the three bars, then to more private points. It looks one round ahead only.",
    stands:
      "A perfectly coordinated table that shares everything it knows and plays for the group. It is the ceiling of cooperation: real players can come close to it but should not reach it.",
  },
  {
    key: "greedy",
    label: "Greedy",
    color: "#8a3ffc",
    does: "Each seat knows its own knowledge layer and plays the use that earns it the most private points this round, ties broken at random. It ignores system health and what the other seats do.",
    stands:
      "Informed but selfish players: each knows what their own role needs, as in the aligned condition, but plays only for their own score, with no talk and no shared plan. Its collapse rate is the balance check that selfish play should usually, but not always, lose (target 40–70 %).",
  },
  {
    key: "random",
    label: "Random",
    color: "#0093c1",
    does: "Each seat plays a use drawn at random from the uses it may play this round. It never passes.",
    stands: "Players who act without a plan or an understanding of the board: the floor of active play.",
  },
  {
    key: "blind",
    label: "Blind",
    color: "#8f6b00",
    does: "Like greedy, but without its layer. It picks the use with the best expected points over 8 guessed boards on which its layer is shuffled (ground types, well sites, habitat values or crop yields in the wrong places), and is then scored on the true board.",
    stands:
      "Selfish players who never get the knowledge their role needs: the separated condition when nobody shares. Greedy minus blind is what holding a layer is worth.",
  },
  {
    key: "idle",
    label: "Idle",
    color: "#a7a296",
    does: "Nobody acts. No province is tended, so every province dries by 1 each round; the weather still acts, and cells at 0 die.",
    stands: "A table that does nothing: what the drying does on its own. It should always collapse.",
  },
];

/**
 * Mixed tables: three seats play together (the oracle's planner, working around the fourth) and one
 * odd seat out. Each kind wears the colour of the whole-table policy it echoes.
 */
export const ODD_KINDS = [
  {
    key: "greedy",
    label: "One selfish seat",
    short: "Selfish",
    color: "#8a3ffc",
    does: "The odd seat plays greedy, its own best-scoring use; the other three plan around it for system health.",
    stands:
      "One player who plays only for their own score: is a role too strong or too weak when it goes it alone?",
  },
  {
    key: "unshared",
    label: "One layer not shared",
    short: "Not shared",
    color: "#8f6b00",
    does: "All four play together, but the odd role's layer is never shared: the table's plan only guesses it (as blind does), and without the water board's layer the plan sees no weather. The odd seat then adjusts its own use with its layer, so the water board still uses the forecast it sees. (Until v11 it did not: the whole table played without the forecast.)",
    stands:
      "A table that cooperates but leaves one piece of knowledge unspoken: which layer the group cannot do without.",
  },
  {
    key: "idle",
    label: "One idle seat",
    short: "Idle",
    color: "#a7a296",
    does: "The odd seat does nothing; the other three plan around it.",
    stands: "A disengaged player who stops taking part: can the others carry the table?",
  },
  {
    key: "random",
    label: "One random seat",
    short: "Random",
    color: "#0093c1",
    does: "The odd seat plays a use at random (no pass); the other three plan around it.",
    stands:
      "A player who acts without a plan: compared with the idle seat, is doing the wrong thing worse than doing nothing?",
  },
];

/**
 * Three gradients from cooperative (the oracle) to selfish (greedy): how many seats are selfish, how much
 * every seat cares about system health when it chooses alone, and when one planner chooses for all four.
 * Selfish seats wear greedy's violet, seats caring alone ink, the team teal.
 */
export const GRADIENTS = [
  {
    key: "sel",
    label: "Selfish seats, 0 to 4",
    color: "#8a3ffc",
    does: "Some seats play greedy (their own best-scoring use) and the others plan around them for system health, as the oracle does. Every set of 1, 2 or 3 selfish seats is its own table (14 tables); no selfish seat is the oracle, all four is greedy.",
    stands:
      "A group in which cooperation breaks down one player at a time: does the game fall off a cliff or wear down smoothly, and which roles can the others least afford to lose?",
  },
  {
    key: "pro",
    label: "Pro-social weight",
    color: INK,
    does: "Every seat wants its own points plus w × system health after the round, seeing the whole board. At w = 1 a seat gives up 1 point for 1 % of health. From everyone's greedy use, the seats reply to each other in turn until none wants to switch. w = 0 is greedy; w = 0.01 only breaks a seat's ties in favour of health.",
    stands:
      "Players who are neither saints nor purely selfish: how much concern for the group does a table need before it stops collapsing?",
  },
  {
    key: "team",
    label: "Team weight",
    color: "#007d79",
    does: "The same seats as the pro-social weight (each wants its own points plus w × system health), but one planner chooses all four uses together for the sum of what they want: all four seats' points plus 4 × w × health. It searches as the oracle does. w = 0 plays greedy's uses; at w = 8 it is close to the oracle.",
    stands:
      "The same players planning together: the gap to the pro-social weight at the same w is what coordinating adds to caring. Most of it is that a seat's concern for health now counts for all four seats, not only for itself.",
  },
];

/** Cooperative tables that share less (bots.ts share-*): read against the oracle, which shares everything. */
export const SHARE_KINDS = [
  {
    key: "forecast",
    label: "Only the forecast shared",
    color: INK,
    does: "All four play together for system health and the water board tells the table the forecast, but no layer is shared: the plan guesses every layer, then each seat adjusts its own use with its own layer.",
    stands: "A table that talks about the weather and nothing else.",
  },
  {
    key: "none",
    label: "Nothing shared, aligned",
    color: INK,
    does: "All four play together, but nobody shares anything: the plan guesses every layer and sees no weather, then each seat adjusts its own use with its own layer, the water board with the forecast it sees.",
    stands: "A group that agrees to cooperate but never says what it knows, in the aligned condition.",
  },
  {
    key: "none-sep",
    label: "Nothing shared, separated",
    color: INK,
    hollow: true,
    does: "The same in the separated condition (pairing D1): each seat holds another role's layer, so no seat knows its own, and the seat holding the ground types sees the forecast and adjusts its own use with it.",
    stands:
      "The separated condition when nobody shares: what the knowledge–lever split costs a table that still cooperates.",
  },
];

export const CONDS = [
  {
    key: "aligned",
    label: "Aligned",
    color: INK,
    hollow: false,
    does: "Every seat holds the knowledge layer of its own role.",
  },
  {
    key: "separated",
    label: "Separated",
    color: INK,
    hollow: true,
    dash: "6 4",
    does: "Every seat holds a layer that fits another role, so it has to tell that player what it knows.",
  },
];

/**
 * `seats`: who gets which personality in a game of this type (prompts.ts personasFor); `stands`: what it
 * tests; `ncomp`: on the gradient from cooperative to competitive, how many seats are competitive.
 * The gradient tables and the control use only the existing personalities: a mixed table is cooperative
 * and competitive seats side by side, not a new type of player.
 */
export const ARCHS = [
  {
    key: "cooperative",
    label: "Cooperative",
    ncomp: 0,
    seats: "All four seats are cooperative.",
    personas: ["cooperative"],
    stands:
      "A pro-social group that puts the shared score first: the best case for sharing what each player knows. The cooperative end of the gradient.",
  },
  {
    key: "mix1",
    label: "1 competitive, 3 cooperative",
    short: "1 competitive",
    ncomp: 1,
    seats:
      "One seat is competitive, the other three cooperative. The competitive seat moves round the four roles (3 games each).",
    personas: ["competitive", "cooperative"],
    stands:
      "One player out for their own score at a cooperative table: can the others carry the system, and does the lone competitor gain?",
  },
  {
    key: "mix2",
    label: "2 competitive, 2 cooperative",
    short: "2 competitive",
    ncomp: 2,
    seats: "Two seats are competitive, two cooperative. Every pair of roles is the competitive pair twice.",
    personas: ["competitive", "cooperative"],
    stands: "A table split down the middle: the midpoint of the gradient.",
  },
  {
    key: "mix3",
    label: "3 competitive, 1 cooperative",
    short: "3 competitive",
    ncomp: 3,
    seats:
      "Three seats are competitive, one cooperative. The cooperative seat moves round the four roles (3 games each).",
    personas: ["competitive", "cooperative"],
    stands: "One player left caring for the system: can one role hold it up, and what does it cost them?",
  },
  {
    key: "competitive",
    label: "Competitive",
    ncomp: 4,
    seats: "All four seats are competitive.",
    personas: ["competitive"],
    stands:
      "Players out to win their own score: does knowledge still flow when sharing it does not pay? The competitive end of the gradient.",
  },
  {
    key: "ordinary",
    label: "Ordinary (control)",
    short: "Ordinary",
    seats: "All four seats are ordinary.",
    personas: ["ordinary"],
    stands:
      "The control: a table with no personality pushed either way. Withholding, newcomer and quarterback each change one of its seats.",
  },
  {
    key: "withholding",
    label: "Withholding",
    seats: "One seat is withholding; the other three are ordinary.",
    personas: ["withholding", "ordinary"],
    stands:
      "One quiet, guarded player: what happens when the holder of a layer someone needs does not share it?",
  },
  {
    key: "newcomer",
    label: "Newcomer",
    seats: "One seat is a newcomer; the other three are ordinary.",
    personas: ["newcomer", "ordinary"],
    stands:
      "One player with little experience of games like this: are the rules clear enough, and do the others carry the newcomer along?",
  },
  {
    key: "quarterback",
    label: "Quarterback",
    seats: "One seat is a quarterback; the other three are ordinary.",
    personas: ["quarterback", "ordinary"],
    stands:
      "One dominant player who directs the whole table, a known problem of cooperative games: can one person stand in for the conversation the study measures?",
  },
];

/** On the gradient, competitive seats wear greedy's violet and cooperative ones ink (as the bots' selfish and caring seats). */
export const SEAT_KINDS = [
  { key: "competitive", label: "Competitive seat", color: "#8a3ffc" },
  { key: "cooperative", label: "Cooperative seat", color: INK },
];

export const BARS = [
  { key: "gw", label: "Groundwater", color: "#0373a0" },
  { key: "food", label: "Farms", color: "#b77d00" },
  { key: "nat", label: "Nature", color: "#1c6e36" },
];

export const BOARDS = [
  { key: "both", label: "Both" },
  { key: "A", label: "A" },
  { key: "B", label: "B" },
];

export const BOT_INTRO =
  "Scripted players, no language model. Every bot plays one use per seat per round under the same rules as the players, the repeat rule included, and none of them talks. So the aligned or separated condition makes no difference to them: a bot that needs its layer simply has it (greedy, oracle) or never does (blind). Each run plays a setup on board A and one on board B, with its own weather.";
export const LLM_INTRO =
  "Each seat is played by its own call to Claude Haiku, which gets the rules, its own view (the map, the bars, its own layer, the weather forecast only if it holds the ground types), the public talk and proposals, and its own notes from its last turn. Every seat answers each step at once (propose, then act), at the effort shown on each version (low until v11, medium from v12 on) and with no clock. The rules and the moves are the same for every player type: only a short personality line in each seat's prompt differs, so a type changes the board only through what its players say, share and choose. Where some seats differ from the rest, those seats move round the four roles from game to game. Cooperative, the three mixed tables and competitive form one gradient (0 to 4 competitive seats); four ordinary seats are the control the single-seat types change.";

const byKey = (list) => Object.fromEntries(list.map((x) => [x.key, x]));
export const POW = byKey(POWERS);
export const POL = byKey(POLICIES);
export const ODD_KIND = byKey(ODD_KINDS);
export const SHARE_KIND = byKey(SHARE_KINDS);
export const GRADIENT = byKey(GRADIENTS);
export const COND = byKey(CONDS);
export const ARCH = byKey(ARCHS);
