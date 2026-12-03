#!/usr/bin/env node
// Runs the pinned Sonar scanner image against the self-hosted SonarQube server.
// Coverage must be generated first (`npm run test:coverage && npm run test:coverage:components`).

import { spawnSync } from "node:child_process";
import path from "node:path";

const host = process.env.SONAR_HOST_URL;
const token = process.env.SONAR_TOKEN;
if (!host || !token) {
  console.error("sonar:scan needs SONAR_HOST_URL and SONAR_TOKEN (self-hosted SonarQube).");
  process.exit(2);
}
if (process.env.SONAR_ALLOW_UNPINNED !== "1" && !process.env.SONAR_SCANNER_IMAGE) {
  console.error(
    "Set SONAR_SCANNER_IMAGE to a pinned scanner digest (or SONAR_ALLOW_UNPINNED=1 for a local trial).",
  );
  process.exit(2);
}

const image = process.env.SONAR_SCANNER_IMAGE ?? "sonarsource/sonar-scanner-cli";
const workspace = path.resolve(process.cwd());
const args = [
  "run",
  "--rm",
  "-e",
  "SONAR_HOST_URL",
  "-e",
  "SONAR_TOKEN",
  "-v",
  `${workspace}:/usr/src`,
  "-w",
  "/usr/src",
  image,
  "-Dsonar.qualitygate.wait=true",
];

const result = spawnSync("docker", args, {
  stdio: "inherit",
  env: process.env,
});
if (result.error) {
  console.error(`sonar:scan could not start docker: ${result.error.message}`);
  process.exit(2);
}
process.exit(result.status ?? 1);
