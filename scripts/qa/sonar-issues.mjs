#!/usr/bin/env node
// Exports every open SonarQube finding for the ledger: issues, security hotspots and measures.
// Usage: node scripts/qa/sonar-issues.mjs [--out qa/reports/sonar]

import fs from "node:fs";
import path from "node:path";
import { sonarConfig, sonarGet, sonarGetAll } from "./sonar-client.mjs";

const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const outDir = path.resolve(
  outIndex >= 0 && args[outIndex + 1] ? args[outIndex + 1] : "qa/reports/sonar",
);

async function main() {
  const config = sonarConfig();
  fs.mkdirSync(outDir, { recursive: true });

  const issues = await sonarGetAll(config, "/api/issues/search", "issues", {
    componentKeys: config.projectKey,
    resolved: "false",
    types: "CODE_SMELL,BUG,VULNERABILITY",
  });
  const hotspots = await sonarGetAll(config, "/api/hotspots/search", "hotspots", {
    projectKey: config.projectKey,
    status: "TO_REVIEW",
  });
  const measures = await sonarGet(config, "/api/measures/component", {
    component: config.projectKey,
    metricKeys:
      "bugs,vulnerabilities,code_smells,security_hotspots,coverage,duplicated_lines_density",
  });

  fs.writeFileSync(path.join(outDir, "issues.json"), JSON.stringify(issues, null, 2));
  fs.writeFileSync(path.join(outDir, "hotspots.json"), JSON.stringify(hotspots, null, 2));
  fs.writeFileSync(path.join(outDir, "measures.json"), JSON.stringify(measures, null, 2));

  const bySeverity = new Map();
  const byType = new Map();
  for (const issue of issues) {
    bySeverity.set(issue.severity, (bySeverity.get(issue.severity) ?? 0) + 1);
    byType.set(issue.type, (byType.get(issue.type) ?? 0) + 1);
  }
  const lines = [
    "# SonarQube findings",
    "",
    `Server: ${config.host}`,
    `Project: ${config.projectKey}`,
    `Exported: ${new Date().toISOString()}`,
    "",
    `Open issues: **${issues.length}**`,
    `- by severity: ${[...bySeverity].map(([k, v]) => `${k} ${v}`).join(", ") || "none"}`,
    `- by type: ${[...byType].map(([k, v]) => `${k} ${v}`).join(", ") || "none"}`,
    `- security hotspots to review: **${hotspots.length}**`,
    "",
    "| Key | Rule | Type | Severity | File:line | Message |",
    "| --- | --- | --- | --- | --- | --- |",
    ...issues.map(
      (issue) =>
        `| ${issue.key} | ${issue.rule} | ${issue.type} | ${issue.severity} | ` +
        `${issue.component?.replace(`${config.projectKey}:`, "")}:${issue.line ?? "-"} | ` +
        `${String(issue.message ?? "")
          .replace(/\\/g, "\\\\")
          .replace(/\|/g, "\\|")} |`,
    ),
    "",
  ];
  fs.writeFileSync(path.join(outDir, "summary.md"), lines.join("\n"));

  console.log(
    `sonar:issues wrote ${issues.length} issues and ${hotspots.length} hotspots to ${outDir}`,
  );
}

main().catch((error) => {
  console.error(`sonar:issues failed: ${error.message}`);
  process.exit(1);
});
