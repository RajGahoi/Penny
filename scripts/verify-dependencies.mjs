#!/usr/bin/env node
// Supply-chain tripwire for the third-party scraper/browser stack.
//
// npm ci already verifies the lockfile integrity hashes. This guard adds a reviewed allowlist so a
// changed version, tarball URL, registry or lifecycle script fails CI until someone updates
// security/dependency-allowlist.json in the same visible PR.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const rootFlag = args.indexOf("--root");
const root =
  rootFlag >= 0
    ? path.resolve(args[rootFlag + 1] ?? ".")
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const write = args.includes("--write");
const json = args.includes("--json");
const REGISTRY = "https://registry.npmjs.org/";

const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const pkg = readJson("package.json");
const lock = readJson("package-lock.json");
const allowPath = path.join("security", "dependency-allowlist.json");
const allow = readJson(allowPath);
const errors = [];
const warnings = [];

if (allow.version !== 1) errors.push(`${allowPath}: unsupported version ${allow.version}`);
if (!Number.isInteger(lock.lockfileVersion) || lock.lockfileVersion < 3)
  errors.push(`package-lock.json: lockfileVersion ${lock.lockfileVersion} is older than 3`);

const declaration = (name) => pkg.dependencies?.[name] ?? pkg.devDependencies?.[name] ?? null;
const lockEntry = (name) => lock.packages?.[`node_modules/${name}`] ?? null;

if (!write) {
  for (const [name, expected] of Object.entries(allow.packages ?? {})) {
    const spec = declaration(name);
    if (spec != null && spec !== expected.version)
      errors.push(
        `${name}: package.json uses "${spec}", but the reviewed allowlist pins "${expected.version}"`,
      );

    const entry = lockEntry(name);
    if (!entry) {
      errors.push(`${name}: missing from package-lock.json`);
      continue;
    }
    if (entry.version !== expected.version)
      errors.push(`${name}: lockfile version ${entry.version} != allowlisted ${expected.version}`);
    if (entry.integrity !== expected.integrity)
      errors.push(
        `${name}: lockfile integrity changed; review the tarball before updating the allowlist`,
      );
    if (entry.resolved !== expected.resolved)
      errors.push(
        `${name}: lockfile resolved URL ${entry.resolved} != allowlisted ${expected.resolved}`,
      );
    if (!String(entry.resolved ?? "").startsWith(REGISTRY))
      errors.push(`${name}: resolved URL is not the npm registry`);
    if (expected.license && entry.license !== expected.license)
      errors.push(`${name}: license ${entry.license} != allowlisted ${expected.license}`);
    if (Boolean(entry.hasInstallScript) && expected.allowInstallScript !== true)
      errors.push(`${name}: introduces an install script without an allowlist exception`);

    const installed = path.join(root, "node_modules", name, "package.json");
    if (fs.existsSync(installed)) {
      const installedPkg = JSON.parse(fs.readFileSync(installed, "utf8"));
      if (installedPkg.version !== expected.version)
        errors.push(
          `${name}: installed version ${installedPkg.version} != allowlisted ${expected.version}`,
        );
      const scripts = installedPkg.scripts ?? {};
      const lifecycle = ["preinstall", "install", "postinstall"].filter((key) => scripts[key]);
      if (lifecycle.length > 0 && expected.allowInstallScript !== true)
        errors.push(
          `${name}: installed package defines lifecycle script(s): ${lifecycle.join(", ")}`,
        );
    }
  }

  // A tarball, git checkout or local path would bypass npm registry verification and the
  // reviewed invite above. Workspaces are the only local links this project allows.
  for (const [key, entry] of Object.entries(lock.packages ?? {})) {
    if (!key || entry.link) continue;
    const resolved = entry.resolved;
    if (resolved == null) continue;
    if (
      !String(resolved).startsWith(REGISTRY) &&
      !String(resolved).startsWith("https://registry.npmjs.org/")
    )
      errors.push(`${key || "<root>"}: non-registry dependency source ${resolved}`);
  }
}

if (write) {
  for (const name of Object.keys(allow.packages ?? {})) {
    const entry = lockEntry(name);
    if (!entry) {
      errors.push(`${name}: missing from package-lock.json; cannot update the allowlist`);
      continue;
    }
    allow.packages[name] = {
      ...allow.packages[name],
      version: entry.version,
      resolved: entry.resolved,
      integrity: entry.integrity,
      license: entry.license,
      ...(entry.hasInstallScript ? { allowInstallScript: true } : {}),
    };
    if (!entry.hasInstallScript) delete allow.packages[name].allowInstallScript;
  }
  if (errors.length === 0) {
    fs.writeFileSync(path.join(root, allowPath), `${JSON.stringify(allow, null, 2)}\n`);
    warnings.push(`updated ${allowPath}`);
  }
}

if (json) {
  process.stdout.write(
    `${JSON.stringify(
      {
        ok: errors.length === 0,
        checked: Object.keys(allow.packages ?? {}).length,
        errors,
        warnings,
      },
      null,
      2,
    )}\n`,
  );
} else {
  for (const warning of warnings) console.log(`note: ${warning}`);
  if (errors.length > 0) {
    console.error("dependency allowlist check failed:");
    for (const error of errors) console.error(`- ${error}`);
  } else {
    console.log(
      `dependency allowlist ok: ${Object.keys(allow.packages ?? {}).length} reviewed packages, lockfile v${lock.lockfileVersion}`,
    );
  }
}
process.exit(errors.length === 0 ? 0 : 1);
