import {
  formatIssues,
  loadBatch,
  loadCards,
  loadFindings,
  loadRoles,
  loadSystem,
  loadTwists,
} from "../content/load";

async function main(): Promise<void> {
  const roles = await loadRoles();
  const system = await loadSystem();
  const batch = await loadBatch("sample-001", roles.value);
  const cards = await loadCards();
  const twists = await loadTwists();
  const findings = await loadFindings();

  const issues = [
    ...roles.issues,
    ...system.issues,
    ...batch.issues,
    ...cards.issues,
    ...twists.issues,
    ...findings.issues,
  ];

  console.log(`Roles loaded:      ${roles.value.length}`);
  console.log(`Meters configured: ${Object.keys(system.value.meters).length}`);
  console.log(`Batch:             ${batch.value.id ?? "(invalid)"}`);
  console.log(`Cards loaded:      ${cards.value.length}`);
  console.log(`Twists loaded:     ${twists.value.twists.length}`);
  console.log(`Findings loaded:   ${findings.value.findings.length}`);

  if (issues.length > 0) {
    console.error(`\nValidation issues:\n${formatIssues(issues)}`);
    process.exitCode = 1;
    return;
  }

  console.log("\nAll content valid.");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
