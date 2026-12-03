#!/usr/bin/env node
// Fails when the self-hosted SonarQube gate is red, or when a Blocker/Critical/Vulnerability
// is open or a security hotspot is still To review. Overall coverage is intentionally not
// part of this gate: it is a Vitest target, and old untouched files would keep it red.

import fs from "node:fs";
import path from "node:path";
import { sonarConfig, sonarGet } from "./sonar-client.mjs";

async function main() {
  const config = sonarConfig();
  const gate = await sonarGet(config, "/api/qualitygates/project_status", {
    projectKey: config.projectKey,
  });
  const status = gate.projectStatus?.status ?? "UNKNOWN";
  const conditions = gate.projectStatus?.conditions ?? [];

  const [vulnerabilities, critical, blockers, hotspots] = await Promise.all([
    sonarGet(config, "/api/issues/search", {
      componentKeys: config.projectKey,
      resolved: "false",
      types: "VULNERABILITY",
      ps: 1,
    }),
    sonarGet(config, "/api/issues/search", {
      componentKeys: config.projectKey,
      resolved: "false",
      severities: "CRITICAL",
      ps: 1,
    }),
    sonarGet(config, "/api/issues/search", {
      componentKeys: config.projectKey,
      resolved: "false",
      severities: "BLOCKER",
      ps: 1,
    }),
    sonarGet(config, "/api/hotspots/search", {
      projectKey: config.projectKey,
      status: "TO_REVIEW",
      ps: 1,
    }),
  ]);

  const counts = {
    vulnerabilities: vulnerabilities.paging?.total ?? 0,
    critical: critical.paging?.total ?? 0,
    blockers: blockers.paging?.total ?? 0,
    hotspotsToReview: hotspots.paging?.total ?? 0,
  };
  const failed = conditions.filter((c) => c.status === "ERROR");
  const red =
    status !== "OK" ||
    counts.vulnerabilities > 0 ||
    counts.critical > 0 ||
    counts.blockers > 0 ||
    counts.hotspotsToReview > 0;

  const report = {
    server: config.host,
    project: config.projectKey,
    checkedAt: new Date().toISOString(),
    status,
    counts,
    failedConditions: failed,
  };
  const outDir = path.resolve("qa/reports/sonar");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "gate.json"), JSON.stringify(report, null, 2));

  console.log(`SonarQube gate: ${status}`);
  for (const c of conditions) console.log(`  ${c.status} ${c.metricKey}: ${c.actualValue ?? ""}`);
  console.log(
    `  open vulnerabilities ${counts.vulnerabilities}, critical ${counts.critical}, ` +
      `blocker ${counts.blockers}, hotspots to review ${counts.hotspotsToReview}`,
  );

  if (red) {
    console.error("sonar:gate failed: fix the findings or record a reviewed false positive.");
    process.exit(1);
  }
  console.log("sonar:gate passed");
}

main().catch((error) => {
  console.error(`sonar:gate failed: ${error.message}`);
  process.exit(1);
});
