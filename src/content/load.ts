import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import Ajv, { type ValidateFunction } from "ajv";
import {
  METER_IDS,
  REVENUE_METER_IDS,
  ROLE_IDS,
  type BatchConfig,
  type Card,
  type IdeaMenu,
  type Role,
  type SystemConfig,
  type TwistLibrary,
  type FindingLibrary,
} from "../engine/types";

const CONTENT_ROOT = path.resolve(process.cwd(), "content");

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface LoadResult<T> {
  value: T;
  issues: ValidationIssue[];
}

async function readJson(file: string): Promise<unknown> {
  return JSON.parse(await readFile(file, "utf8")) as unknown;
}

function compileSchema(schema: unknown): ValidateFunction {
  const ajv = new Ajv({ allErrors: true, strict: true });
  return ajv.compile(schema as object);
}

function ajvIssues(validate: ValidateFunction, data: unknown, file: string): ValidationIssue[] {
  if (validate(data)) return [];
  return (validate.errors ?? []).map((error) => ({
    path: `${file}${error.instancePath || ""}`,
    message: `${error.message ?? "validation error"}${
      error.params ? ` ${JSON.stringify(error.params)}` : ""
    }`,
  }));
}

function roleFiles(files: string[]): string[] {
  return files.filter((file) => file.endsWith(".json")).sort();
}

export function validateRoleSemantics(role: Role, file: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  const agendaIds = role.private.agendas.map((agenda) => agenda.id);
  if (new Set(agendaIds).size !== agendaIds.length) {
    issues.push({ path: file, message: "agenda ids must be unique (A, B, C)" });
  }

  const triggerIds = role.trustTriggers.map((trigger) => trigger.id);
  if (new Set(triggerIds).size !== triggerIds.length) {
    issues.push({ path: file, message: "trust trigger ids must be unique" });
  }

  const weightSum = role.public.kpi.terms.reduce((sum, term) => sum + term.weight, 0);
  if (Math.abs(weightSum - 1) > 1e-9) {
    issues.push({
      path: file,
      message: `KPI weights must sum to 1, got ${weightSum}`,
    });
  }

  if (role.lifelineReward.type === "meter" && role.lifelineReward.meter === undefined) {
    issues.push({
      path: file,
      message: "lifelineReward of type meter must name a meter",
    });
  }

  return issues;
}

export async function loadRoles(): Promise<LoadResult<Role[]>> {
  const schema = await readJson(path.join(CONTENT_ROOT, "schema/role.schema.json"));
  const validate = compileSchema(schema);
  const dir = path.join(CONTENT_ROOT, "roles");
  const files = roleFiles(await readdir(dir));
  const issues: ValidationIssue[] = [];
  const roles: Role[] = [];

  for (const file of files) {
    const relative = `content/roles/${file}`;
    const data = await readJson(path.join(dir, file));
    const schemaIssues = ajvIssues(validate, data, relative);
    issues.push(...schemaIssues);
    if (schemaIssues.length > 0) continue;

    const role = data as Role;
    roles.push(role);
    issues.push(...validateRoleSemantics(role, relative));
  }

  const ids = new Set(roles.map((role) => role.id));
  for (const id of ROLE_IDS) {
    if (!ids.has(id)) {
      issues.push({ path: "content/roles", message: `missing role definition: ${id}` });
    }
  }
  if (roles.length !== ROLE_IDS.length) {
    issues.push({
      path: "content/roles",
      message: `expected ${ROLE_IDS.length} roles, loaded ${roles.length}`,
    });
  }

  return { value: roles, issues };
}

export function validateSystemSemantics(system: SystemConfig, file: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const push = (message: string) => issues.push({ path: file, message });

  if (system.schemaVersion !== 1) push("schemaVersion must be 1");

  const meterKeys = Object.keys(system.meters).sort();
  const expectedMeters = [...METER_IDS].sort();
  if (meterKeys.join(",") !== expectedMeters.join(",")) {
    push(`meters must be exactly: ${expectedMeters.join(", ")}`);
  }

  for (const meter of METER_IDS) {
    const config = system.meters[meter];
    if (!config) continue;
    if (config.start < 0 || config.start > 100) {
      push(`meter ${meter} start must be 0-100`);
    }
  }

  const { low, mid, high } = system.bands;
  if (low[0] !== 0 || low[1] !== 33 || mid[0] !== 34 || mid[1] !== 66 || high[0] !== 67 || high[1] !== 100) {
    push("meter bands must be low 0-33, mid 34-66, high 67-100");
  }

  for (const [name, weights] of [
    ["startWeights", system.revenue.startWeights],
    ["endWeights", system.revenue.endWeights],
  ] as const) {
    const keys = Object.keys(weights).sort();
    const expected = [...REVENUE_METER_IDS].sort();
    if (keys.join(",") !== expected.join(",")) {
      push(`${name} must cover exactly: ${expected.join(", ")}`);
    }
    const sum = REVENUE_METER_IDS.reduce((total, id) => total + (weights[id] ?? 0), 0);
    if (Math.abs(sum - 1) > 1e-9) push(`${name} must sum to 1, got ${sum}`);
  }

  for (const level of ["low", "mid", "high"] as const) {
    const spend = system.spend[level];
    if (!spend) push(`missing spend level ${level}`);
  }

  if (system.auction.topUpRequestBelow <= 0) {
    push("auction.topUpRequestBelow must be positive");
  }
  if (system.auction.topUpAmount <= 0) {
    push("auction.topUpAmount must be positive");
  }
  if (system.auction.analystValue < 0 || system.auction.overpayAbove < 0) {
    push("auction analystValue and overpayAbove cannot be negative");
  }
  if (system.auction.topUpProfitCostPerUnit < 0) {
    push("auction.topUpProfitCostPerUnit cannot be negative");
  }
  if (system.auction.walkAwayStrengthPerPurse < 0) {
    push("auction.walkAwayStrengthPerPurse cannot be negative");
  }

  if (system.league.matchesPerPhase.length !== 3) {
    push("league matchesPerPhase must have three blocks");
  }
  if (system.league.matchesPerPhase.reduce((sum, n) => sum + n, 0) !== 14) {
    push("league matchesPerPhase must total 14 matches");
  }
  if (system.league.contenderCut <= system.league.playoffCut) {
    push("league contenderCut must be greater than playoffCut");
  }

  if (system.knockouts.opponents.length !== 3) {
    push("knockouts.opponents must list three fixed strengths");
  }

  for (const bias of system.trust.biases) {
    if (bias.from === bias.to) push("trust bias cannot point at the same role");
  }

  return issues;
}

export async function loadSystem(): Promise<LoadResult<SystemConfig>> {
  const file = path.join(CONTENT_ROOT, "system/state.json");
  const data = await readJson(file);
  const system = data as SystemConfig;
  return {
    value: system,
    issues: validateSystemSemantics(system, "content/system/state.json"),
  };
}

export async function loadIdeaMenus(): Promise<LoadResult<IdeaMenu[]>> {
  const schema = await readJson(path.join(CONTENT_ROOT, "schema/ideas.schema.json"));
  const validate = compileSchema(schema);
  const file = "content/ideas/menus.json";
  const data = (await readJson(path.join(CONTENT_ROOT, "ideas/menus.json"))) as {
    menus?: IdeaMenu[];
  };
  const issues = ajvIssues(validate, data, file);
  if (issues.length > 0) return { value: [], issues };

  const menus = data.menus ?? [];
  const phases = new Set<number>();
  const ids = new Set<string>();
  for (const menu of menus) {
    if (phases.has(menu.phase)) {
      issues.push({ path: file, message: `duplicate idea menu for phase ${menu.phase}` });
    }
    phases.add(menu.phase);
    const proven = menu.ideas.filter((idea) => idea.kind === "proven").length;
    const fresh = menu.ideas.filter((idea) => idea.kind === "new").length;
    if (proven !== 2 || fresh !== 2) {
      issues.push({
        path: file,
        message: `phase ${menu.phase} needs two proven and two new ideas`,
      });
    }
    for (const idea of menu.ideas) {
      if (ids.has(idea.id)) {
        issues.push({ path: file, message: `duplicate idea id ${idea.id}` });
      }
      ids.add(idea.id);
      if (Number(idea.id.slice(1, 2)) !== menu.phase) {
        issues.push({
          path: file,
          message: `${idea.id} is in phase ${menu.phase}`,
        });
      }
    }
  }
  for (let phase = 1; phase <= 6; phase++) {
    if (!phases.has(phase)) {
      issues.push({ path: file, message: `missing idea menu for phase ${phase}` });
    }
  }
  return { value: menus, issues };
}

export async function loadIdeaMenusOrThrow(): Promise<IdeaMenu[]> {
  const result = await loadIdeaMenus();
  if (result.issues.length > 0) throw new Error(formatIssues(result.issues));
  return result.value;
}

export function validateBatchSemantics(
  batch: BatchConfig,
  roles: readonly Role[],
  file: string,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const push = (message: string) => issues.push({ path: file, message });

  const roleById = new Map(roles.map((role) => [role.id, role]));

  const chairSet = new Set(batch.chairOrder);
  if (chairSet.size !== ROLE_IDS.length) {
    push("chairOrder must contain every role exactly once");
  }
  for (const role of ROLE_IDS) {
    if (!chairSet.has(role)) push(`chairOrder is missing ${role}`);
  }

  for (const roleId of ROLE_IDS) {
    const role = roleById.get(roleId);
    if (!role) continue;

    const agendaId = batch.agendas[roleId];
    if (!role.private.agendas.some((agenda) => agenda.id === agendaId)) {
      push(`agenda ${agendaId} does not exist for role ${roleId}`);
    }

    const active = batch.activeTrustTriggers[roleId];
    if (active.length !== 2) {
      push(`role ${roleId} must have exactly two active trust triggers`);
    }
    for (const triggerId of active) {
      if (!role.trustTriggers.some((trigger) => trigger.id === triggerId)) {
        push(`unknown trust trigger ${triggerId} for role ${roleId}`);
      }
    }
  }

  if (batch.luck.league.length !== 6) {
    push("luck.league must have six half entries");
  }
  if (batch.luck.knockouts.length !== 3) push("luck.knockouts must have three entries");
  for (const [index, value] of batch.luck.league.entries()) {
    if (Math.abs(value) > 1) {
      push(`luck.league[${index}] must be within ±1, got ${value}`);
    }
  }
  for (const [index, value] of batch.luck.knockouts.entries()) {
    if (Math.abs(value) > 5) {
      push(`luck.knockouts[${index}] must be within ±5, got ${value}`);
    }
  }

  return issues;
}

export async function loadBatch(
  id: string,
  roles: readonly Role[],
): Promise<LoadResult<BatchConfig>> {
  const relative = `content/batch/${id}.json`;
  const schema = await readJson(path.join(CONTENT_ROOT, "schema/batch.schema.json"));
  const validate = compileSchema(schema);
  const data = await readJson(path.join(CONTENT_ROOT, "batch", `${id}.json`));
  const issues = ajvIssues(validate, data, relative);

  if (issues.length > 0) {
    return { value: data as BatchConfig, issues };
  }

  const batch = data as BatchConfig;
  issues.push(...validateBatchSemantics(batch, roles, relative));
  return { value: batch, issues };
}

export function expectedPhaseForCard(id: string): number | null {
  const match = /^S(\d{1,2})$/.exec(id);
  if (!match) return null;
  const number = Number(match[1]);
  return Math.ceil(number / 3);
}

export function validateCardSemantics(
  card: Card,
  roles: readonly Role[],
  file: string,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const push = (message: string) => issues.push({ path: file, message });

  const expectedPhase = expectedPhaseForCard(card.id);
  if (expectedPhase !== null && card.phase !== expectedPhase) {
    push(`card ${card.id} must be in phase ${expectedPhase}, got ${card.phase}`);
  }

  const optionIds = new Set<string>();
  for (const option of card.options) {
    if (optionIds.has(option.id)) push(`duplicate option id ${option.id}`);
    optionIds.add(option.id);
    if (card.id !== "S1" && (option.spend !== undefined || option.purse !== undefined)) {
      push(`option ${option.id} sets spend/purse outside S1`);
    }
    if (card.id === "S1" && option.spend === undefined) {
      push(`S1 option ${option.id} must set a spend level`);
    }
    if (card.id === "S1" && option.purse === undefined) {
      push(`S1 option ${option.id} must set the S2 purse`);
    }
  }

  const addonIds = new Set<string>();
  for (const addon of card.addons ?? []) {
    if (addonIds.has(addon.id)) push(`duplicate add-on id ${addon.id}`);
    addonIds.add(addon.id);
  }

  const replyKeys = new Set<string>();
  for (const reply of card.replies ?? []) {
    const key = `${reply.toOption}/${reply.role}`;
    if (replyKeys.has(key)) push(`duplicate reply for ${key}`);
    replyKeys.add(key);
  }

  const triggerIds = new Set(
    roles.flatMap((role) => role.trustTriggers.map((trigger) => trigger.id)),
  );
  for (const option of [...card.options, ...(card.addons ?? [])]) {
    for (const trigger of option.satisfies ?? []) {
      if (!triggerIds.has(trigger)) push(`unknown trust trigger "${trigger}"`);
    }
  }

  for (const reply of card.replies ?? []) {
    if (!optionIds.has(reply.toOption)) {
      push(`reply targets unknown option ${reply.toOption}`);
    }
  }

  for (const optionId of Object.keys(card.outcomes ?? {})) {
    if (!optionIds.has(optionId)) push(`outcome targets unknown option ${optionId}`);
  }

  return issues;
}

export async function loadCards(
  options: { includeTestOnly?: boolean } = {},
): Promise<LoadResult<Card[]>> {
  const dir = path.join(CONTENT_ROOT, "cards");
  const files = roleFiles(await readdir(dir));
  if (files.length === 0) return { value: [], issues: [] };

  const schema = await readJson(path.join(CONTENT_ROOT, "schema/card.schema.json"));
  const validate = compileSchema(schema);
  const roles = (await loadRoles()).value;
  const issues: ValidationIssue[] = [];
  const cards: Card[] = [];

  for (const file of files) {
    const relative = `content/cards/${file}`;
    const data = await readJson(path.join(dir, file));
    const raw = data as { testOnly?: unknown };
    if (raw.testOnly === true && options.includeTestOnly !== true) continue;

    const schemaIssues = ajvIssues(validate, data, relative);
    issues.push(...schemaIssues);
    if (schemaIssues.length > 0) continue;

    const card = data as Card;
    cards.push(card);
    issues.push(...validateCardSemantics(card, roles, relative));
  }

  return { value: cards, issues };
}

export function formatIssues(issues: readonly ValidationIssue[]): string {
  return issues.map((issue) => `- ${issue.path}: ${issue.message}`).join("\n");
}

export async function loadRolesOrThrow(): Promise<Role[]> {
  const { value, issues } = await loadRoles();
  if (issues.length > 0) throw new Error(formatIssues(issues));
  return value;
}

export async function loadSystemOrThrow(): Promise<SystemConfig> {
  const { value, issues } = await loadSystem();
  if (issues.length > 0) throw new Error(formatIssues(issues));
  return value;
}

export function validateTwistSemantics(
  library: TwistLibrary,
  file: string,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const push = (message: string) => issues.push({ path: file, message });

  if (library.perPhaseLimit !== 2) {
    push(`perPhaseLimit must be 2, got ${library.perPhaseLimit}`);
  }

  const ids = new Set<string>();
  const keys = new Set<string>();
  for (const twist of library.twists) {
    if (ids.has(twist.id)) push(`duplicate twist id ${twist.id}`);
    if (keys.has(twist.key)) push(`duplicate twist key ${twist.key}`);
    ids.add(twist.id);
    keys.add(twist.key);

    const has = (value: unknown) => value !== undefined;
    if (twist.kind !== "note" && !twist.caption) {
      push(`${twist.id} needs a player caption`);
    }
    if (twist.kind === "note" && twist.caption !== null) {
      push(`${twist.id} is a private note and must have a null caption`);
    }
    if (twist.kind === "timer") {
      if (!twist.timerTarget) push(`${twist.id} needs a timerTarget`);
      if (!has(twist.seconds) || twist.seconds === 0) {
        push(`${twist.id} needs a non-zero seconds value`);
      }
    } else if (has(twist.timerTarget) || has(twist.seconds)) {
      push(`${twist.id} is not a timer but carries timer fields`);
    }

    if (twist.kind === "meter") {
      if (!twist.effects || Object.keys(twist.effects).length === 0) {
        push(`${twist.id} needs meter effects`);
      }
    } else if (has(twist.effects)) {
      push(`${twist.id} is not a meter twist but carries effects`);
    }

    if (twist.kind === "luck") {
      if (twist.luckDelta !== 1 && twist.luckDelta !== -1) {
        push(`${twist.id} needs a luckDelta of +1 or -1`);
      }
    } else if (has(twist.luckDelta)) {
      push(`${twist.id} is not a luck twist but carries luckDelta`);
    }

    if (twist.kind === "note") {
      if (!twist.noteTo || !ROLE_IDS.includes(twist.noteTo)) {
        push(`${twist.id} needs a valid noteTo role`);
      }
      if (!twist.noteText) push(`${twist.id} needs noteText`);
    } else if (has(twist.noteTo) || has(twist.noteText)) {
      push(`${twist.id} is not a note twist but carries note fields`);
    }
  }

  for (let index = 1; index <= 8; index++) {
    if (!ids.has(`T${index}`)) push(`missing twist T${index}`);
  }

  return issues;
}

export async function loadTwists(): Promise<LoadResult<TwistLibrary>> {
  const relative = "content/system/twists.json";
  const schema = await readJson(
    path.join(CONTENT_ROOT, "schema/twists.schema.json"),
  );
  const validate = compileSchema(schema);
  const data = await readJson(path.join(CONTENT_ROOT, "system/twists.json"));
  const issues = ajvIssues(validate, data, relative);
  if (issues.length > 0) {
    return { value: data as TwistLibrary, issues };
  }
  const library = data as TwistLibrary;
  return { value: library, issues: validateTwistSemantics(library, relative) };
}

export async function loadTwistsOrThrow(): Promise<TwistLibrary> {
  const { value, issues } = await loadTwists();
  if (issues.length > 0) throw new Error(formatIssues(issues));
  return value;
}

export function validateFindingsSemantics(
  library: FindingLibrary,
  file: string,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const push = (message: string) => issues.push({ path: file, message });

  if (library.maxFindings !== 6) {
    push(`maxFindings must be 6, got ${library.maxFindings}`);
  }
  if (library.maxLeanSplit !== 2) {
    push(`maxLeanSplit must be 2, got ${library.maxLeanSplit}`);
  }

  const ids = new Set(library.findings.map((finding) => finding.id));
  for (let index = 1; index <= 10; index++) {
    if (!ids.has(`F${index}`)) push(`missing finding F${index}`);
  }
  if (ids.size !== library.findings.length) {
    push("finding ids must be unique");
  }

  const priority = new Set(library.priority);
  if (priority.size !== library.priority.length) {
    push("priority ids must be unique");
  }
  for (const id of ids) {
    if (!priority.has(id)) push(`finding ${id} is not in the priority order`);
  }

  const byId = new Map(library.findings.map((finding) => [finding.id, finding]));
  const silent = byId.get("F6");
  if (silent && !silent.lineNoSpeaker) {
    push("F6 needs lineNoSpeaker for the nobody-spoke variant");
  }

  return issues;
}

export async function loadFindings(): Promise<LoadResult<FindingLibrary>> {
  const relative = "content/system/findings.json";
  const schema = await readJson(
    path.join(CONTENT_ROOT, "schema/findings.schema.json"),
  );
  const validate = compileSchema(schema);
  const data = await readJson(path.join(CONTENT_ROOT, "system/findings.json"));
  const issues = ajvIssues(validate, data, relative);
  if (issues.length > 0) {
    return { value: data as FindingLibrary, issues };
  }
  const library = data as FindingLibrary;
  return { value: library, issues: validateFindingsSemantics(library, relative) };
}

export async function loadFindingsOrThrow(): Promise<FindingLibrary> {
  const { value, issues } = await loadFindings();
  if (issues.length > 0) throw new Error(formatIssues(issues));
  return value;
}

export async function loadBatchOrThrow(
  id: string,
  roles: readonly Role[],
): Promise<BatchConfig> {
  const { value, issues } = await loadBatch(id, roles);
  if (issues.length > 0) throw new Error(formatIssues(issues));
  return value;
}
