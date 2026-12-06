import { z } from "zod";
import type { KLabel, PLabel } from "../../labels";
import type { DeepReadonly } from "../../state";
import type { GameBoard } from "../boardFile";
import type { GameNumbers } from "../numbers";
import { farmAdvisory, IntensiveUseSchema } from "./farmAdvisory";
import { natureFund, ProtectUseSchema } from "./natureFund";
import type { Role } from "./role";
import { RuleUseSchema, waterBoard } from "./waterBoard";
import { WellUseSchema, waterCompany } from "./waterCompany";

/* ═══════════════════════════════════════════════════════════════════════════
 * THE ROLES — the one place where the four seats' powers and knowledge
 * layers are defined (docs/GAME-RULES.md § 4). Each row is a role file in
 * this folder; the contract every role meets is in role.ts.
 *
 *   P   power           use        file             K   layer      what it holds
 *   Pa  water board     rule       waterBoard.ts    Ka  ground     ground type per cell
 *   Pb  water company   well       waterCompany.ts  Kb  sites      a few well sites
 *   Pc  nature fund     protect    natureFund.ts    Kc  habitat    habitat value per cell
 *   Pd  farm advisory   intensive  farmAdvisory.ts  Kd  yield      crop yield per 2 × 2 block
 *
 * Every use acts in the round it is used and no other (rule set 6): only the
 * water levels and the dead cells it leaves carry over.
 *
 * A layer FITS the power of the same role (the same letter: Ka fits Pa).
 * Aligned, every seat holds the layer of its own power; separated, a layer
 * that fits someone else's power (labels.ts pairs them).
 *
 * To change a power or a layer, change its role file. To add a role, write a
 * role file, add it to ROLES and its use schema to UseSchema, give it its
 * names in the skins (skin.ts) and its look on the play screen
 * (apps/client/src/map/roleLook.tsx), and bump the rule set's version
 * (rules.ts).
 * ═══════════════════════════════════════════════════════════════════════════ */

/** Every role, by the P label of its power. */
export const ROLES = { Pa: waterBoard, Pb: waterCompany, Pc: natureFund, Pd: farmAdvisory } as const;
/** Every role, in seat-label order. */
export const ROLE_LIST = [waterBoard, waterCompany, natureFund, farmAdvisory] as const;

/** One use of a power: one branch per role. */
export const UseSchema = z
  .discriminatedUnion("power", [RuleUseSchema, WellUseSchema, ProtectUseSchema, IntensiveUseSchema])
  .describe(
    "One use of a power: rule (water board), well (water company), protect (nature fund) or intensive (farm advisory)",
  );
export type Use = z.infer<typeof UseSchema>;
export type PowerId = Use["power"];
export type UseOf<P extends PowerId> = Extract<Use, { power: P }>;

type AnyRole = (typeof ROLE_LIST)[number];
export type LayerId = AnyRole["layer"]["id"];

/** The powers and the layers, in seat-label order. */
export const POWERS: readonly PowerId[] = ROLE_LIST.map((r) => r.power);
export const LAYERS: readonly LayerId[] = ROLE_LIST.map((r) => r.layer.id);
export const POWER_OF = Object.fromEntries(ROLE_LIST.map((r) => [r.p, r.power])) as Record<PLabel, PowerId>;
export const LAYER_OF = Object.fromEntries(ROLE_LIST.map((r) => [r.layer.k, r.layer.id])) as Record<
  KLabel,
  LayerId
>;

/** One knowledge layer, as the seat holding it sees it (never sent to anyone else). */
export type LayerView = AnyRole extends infer R
  ? R extends { layer: { id: infer L; view: (...a: never[]) => infer V } }
    ? { layer: L; k: KLabel } & V
    : never
  : never;

/** What a round's resolution records of each power's uses, by power. */
export type ResolutionRecords = {
  [R in AnyRole as R["power"]]: R extends { record: z.ZodType<infer Rec> } ? Rec[] : never;
};

/**
 * A role seen through the contract alone, for code that handles every power the same way. The
 * dispatchers below pick the role of a use's own power, so its methods always get their own uses.
 */
export type GenericRole = Role<Use, unknown, LayerId, object>;
const generic = (r: AnyRole) => r as unknown as GenericRole;

/** The role of a power, by P label. */
export function roleOf(p: PLabel): GenericRole {
  return generic(ROLES[p]);
}

/** The role a use belongs to. */
export function roleOfUse(use: DeepReadonly<Use> | { power: PowerId }): GenericRole {
  return generic(ROLE_LIST.find((r) => r.power === use.power)!);
}

/** The role whose layer is K. */
export function roleOfLayer(k: KLabel): GenericRole {
  return generic(ROLE_LIST.find((r) => r.layer.k === k)!);
}

/** The P label of a power. */
export function pOfPower(power: PowerId): PLabel {
  return ROLE_LIST.find((r) => r.power === power)!.p;
}

/** The power a layer fits (the same role): Ka → Pa, Kb → Pb, … */
export function powerForLayer(k: KLabel): PLabel {
  return roleOfLayer(k).p;
}

/** The layer a power needs (the same role): Pa → Ka, Pb → Kb, … */
export function layerForPower(p: PLabel): KLabel {
  return ROLES[p].layer.k;
}

/** Layer K of a board, whole: what the seat holding it is sent. */
export function layerView(board: DeepReadonly<GameBoard>, k: KLabel, numbers: GameNumbers): LayerView {
  const role = roleOfLayer(k);
  return { layer: role.layer.id, k, ...role.layer.view(board, numbers) } as LayerView;
}

/** The schema of the records of every power, by power (RoundResolved). */
export const ResolutionRecordsSchema = z
  .object(Object.fromEntries(ROLE_LIST.map((r) => [r.power, z.array(r.record)])))
  .describe(
    "What each power's uses did, by power: rule (each province drained, wetted or sheltered, and its cells at their ideal), well (what each well pumped and delivered), protect (each protected block, the cells raised and its nature doing well), intensive (each intensely farmed block, the cells lowered and its farms doing well)",
  ) as unknown as z.ZodType<ResolutionRecords>;

export * from "./farmAdvisory";
export * from "./natureFund";
export * from "./role";
export * from "./waterBoard";
export * from "./waterCompany";
