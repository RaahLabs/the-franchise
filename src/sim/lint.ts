import { formatIssues, loadCards, loadRoles, loadSystem } from "../content/load";
import { formatLintIssues, lintCards } from "../content/lint";

async function main(): Promise<void> {
  const roles = await loadRoles();
  if (roles.issues.length > 0) {
    console.error(`Cannot lint cards until roles are valid:\n${formatIssues(roles.issues)}`);
    process.exitCode = 1;
    return;
  }

  const system = await loadSystem();
  if (system.issues.length > 0) {
    console.error(`Cannot lint cards until system config is valid:\n${formatIssues(system.issues)}`);
    process.exitCode = 1;
    return;
  }

  const cards = await loadCards();
  if (cards.issues.length > 0) {
    console.error(`Card schema issues:\n${formatIssues(cards.issues)}`);
    process.exitCode = 1;
    return;
  }

  if (cards.value.length === 0) {
    console.log("No cards in content/cards yet — nothing to lint.");
    return;
  }

  const issues = lintCards(cards.value, roles.value, system.value);
  if (issues.length === 0) {
    console.log(`Linted ${cards.value.length} card(s): no issues.`);
    return;
  }

  console.log(formatLintIssues(issues));
  if (issues.some((issue) => issue.severity === "error")) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
