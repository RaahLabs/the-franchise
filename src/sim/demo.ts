import { loadBatch, loadRoles, loadSystem } from "../content/load";
import { bandOf } from "../engine/bands";
import { leagueWinsFromBlocks, qualificationPath } from "../engine/league";
import { stateHash } from "../engine/replay";
import { revenueIndex, profitIndex } from "../engine/revenue";
import { findRole, roleKpi, teamScorecard } from "../engine/scorecard";
import { createInitialState } from "../engine/state";
import { getTrust, trustBand } from "../engine/trust";
import { METER_IDS, ROLE_IDS } from "../engine/types";

function pad(value: string, width: number): string {
  return value.padEnd(width, " ");
}

function num(value: number, digits = 1): string {
  return value.toFixed(digits);
}

async function main(): Promise<void> {
  const roles = await loadRoles();
  if (roles.issues.length > 0) throw new Error("Roles are invalid; run npm run validate");

  const system = await loadSystem();
  if (system.issues.length > 0) throw new Error("System config is invalid; run npm run validate");

  const batch = await loadBatch("sample-001", roles.value);
  if (batch.issues.length > 0) throw new Error("Batch config is invalid; run npm run validate");

  const state = createInitialState(batch.value, system.value);
  const chair = findRole(roles.value, state.chair);
  const roleNameWidth = Math.max(...roles.value.map((role) => role.name.length), 20) + 2;

  console.log("The Franchise — engine demo");
  console.log(
    `Batch ${batch.value.id} · seed ${batch.value.seed} · skin ${batch.value.skin} · ${batch.value.conflictTag}`,
  );
  console.log(`Chair: ${chair.name} (${batch.value.players[state.chair]})`);
  console.log(`Phase ${state.phase} · ${state.situation}\n`);

  console.log("Meters");
  for (const meter of METER_IDS) {
    const value = state.meters[meter];
    const label = system.value.meters[meter].label;
    console.log(`  ${pad(label, 30)} ${pad(String(value), 4)} ${bandOf(value, system.value.bands)}`);
  }

  console.log("\nTrust (biased cells of 30 directed cells)");
  const pairs: [typeof ROLE_IDS[number], typeof ROLE_IDS[number]][] = [
    ["owner", "sponsor"],
    ["sponsor", "owner"],
    ["coach", "owner"],
    ["star", "young"],
    ["young", "star"],
  ];
  const trustWidth =
    Math.max(
      ...pairs.map(
        ([from, to]) =>
          `${findRole(roles.value, from).name} → ${findRole(roles.value, to).name}`.length,
      ),
    ) + 2;
  for (const [from, to] of pairs) {
    const value = getTrust(state.trust, from, to);
    console.log(
      `  ${pad(`${findRole(roles.value, from).name} → ${findRole(roles.value, to).name}`, trustWidth)} ${pad(String(value), 4)} ${trustBand(value, system.value)}`,
    );
  }

  console.log("\nRole KPIs (initial)");
  for (const roleId of ROLE_IDS) {
    const role = findRole(roles.value, roleId);
    console.log(`  ${pad(role.name, roleNameWidth)} ${num(roleKpi(state, role, system.value), 2)}`);
  }

  const corners = teamScorecard(state, system.value);
  console.log("\nFour corners (initial)");
  console.log(
    `  ${pad("Trophy", 32)} ${corners.trophy === null ? "pending (bracket exit mapping, Q7)" : num(corners.trophy, 2)}`,
  );
  console.log(`  ${pad("Revenue (average Profit Index)", 32)} ${num(corners.revenue, 2)}`);
  console.log(`  ${pad("Runway", 32)} ${num(corners.runway, 2)}`);
  console.log(`  ${pad("People", 32)} ${num(corners.people, 2)}`);

  console.log(
    `\nAt phase ${state.phase}: Revenue Index ${num(revenueIndex(state.meters, state.phase, system.value), 2)}, Profit Index ${num(profitIndex(state.meters, state.phase, state.spend, system.value, state.oneOffCosts), 2)} (${state.spend} spend)`,
  );

  const wins = leagueWinsFromBlocks(
    state.meters.team_strength,
    batch.value.luck.league,
    system.value,
  );
  console.log(
    `League preview (Strength ${state.meters.team_strength}, luck [${batch.value.luck.league.join(", ")}]): ${wins} wins → ${qualificationPath(wins, system.value)}`,
  );

  console.log(`\nState hash: ${stateHash(state)}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
