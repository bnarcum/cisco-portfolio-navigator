#!/usr/bin/env node
/**
 * Poll GitHub Pages until the live site serves the expected APP_VERSION.
 *
 * Usage:
 *   node scripts/wait-for-github-pages.mjs
 *   node scripts/wait-for-github-pages.mjs --version 2.79.17
 *   node scripts/wait-for-github-pages.mjs --targets production
 *   node scripts/wait-for-github-pages.mjs --timeout 420
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { execSync } from "child_process";
import { recoverPages } from "./pages-recovery.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const HTML = path.join(ROOT, "index.html");

const TARGETS = {
  production: {
    repo: "bnarcum/cisco-portfolio-navigator",
    url: "https://bnarcum.github.io/cisco-portfolio-navigator/"
  },
  preview: {
    repo: "bnarcum/cisco-portfolio-navigator-preview",
    url: "https://bnarcum.github.io/cisco-portfolio-navigator-preview/"
  }
};

function parseArgs(argv) {
  const opts = {
    version: null,
    targets: ["production"],
    timeoutSec: 360,
    intervalSec: 12
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--version" && argv[i + 1]) opts.version = argv[++i];
    else if (a === "--targets" && argv[i + 1]) opts.targets = argv[++i].split(",").map(s => s.trim());
    else if (a === "--timeout" && argv[i + 1]) opts.timeoutSec = Number(argv[++i]);
    else if (a === "--interval" && argv[i + 1]) opts.intervalSec = Number(argv[++i]);
    else if (a === "--help" || a === "-h") {
      console.log(`Usage: node scripts/wait-for-github-pages.mjs [options]

Options:
  --version <semver>     Expected APP_VERSION (default: read from local HTML)
  --targets <list>       production or preview (default: production)
  --timeout <seconds>    Max wait per target (default: 360)
  --interval <seconds>   Poll interval (default: 12)
`);
      process.exit(0);
    }
  }
  return opts;
}

function parseAppVersion(html) {
  const build = html.match(/window\.__CPN_BUILD\s*=\s*"([^"]+)"/);
  if (build) return build[1];
  const literal = html.match(/const APP_VERSION\s*=\s*"([^"]+)"/);
  if (literal) return literal[1];
  const fallback = html.match(/const APP_VERSION\s*=\s*window\.__CPN_BUILD\s*\|\|\s*"([^"]+)"/);
  if (fallback) return fallback[1];
  return null;
}

function readLocalVersion() {
  const html = fs.readFileSync(HTML, "utf8");
  const v = parseAppVersion(html);
  if (!v) throw new Error("APP_VERSION / __CPN_BUILD not found in index.html");
  return v;
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function ghAvailable() {
  try {
    execSync("gh api repos/bnarcum/cisco-portfolio-navigator/pages --jq .status", { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function pagesMeta(repo) {
  try {
    const raw = execSync(`gh api repos/${repo}/pages`, { encoding: "utf8" });
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function latestDeploymentStatus(repo, shaPrefix) {
  try {
    const raw = execSync(
      `gh api graphql -f query='query($owner:String!,$name:String!){repository(owner:$owner,name:$name){deployments(first:5,environments:["github-pages"],orderBy:{field:CREATED_AT,direction:DESC}){nodes{commit{oid} latestStatus{state}}}}}' -f owner='${repo.split("/")[0]}' -f name='${repo.split("/")[1]}'`,
      { encoding: "utf8" }
    );
    const nodes = JSON.parse(raw)?.data?.repository?.deployments?.nodes || [];
    const hit = nodes.find(n => n.commit?.oid?.startsWith(shaPrefix));
    return hit?.latestStatus?.state?.toLowerCase() || null;
  } catch {
    return null;
  }
}

function latestBuild(repo) {
  try {
    const raw = execSync(`gh api repos/${repo}/pages/builds?per_page=1`, { encoding: "utf8" });
    const list = JSON.parse(raw);
    return list[0] || null;
  } catch {
    return null;
  }
}

function latestPagesRun(repo) {
  try {
    const raw = execSync(
      `gh run list --repo ${repo} --workflow=pages-build-deployment --limit 1 --json databaseId,status,conclusion,headSha,createdAt`,
      { encoding: "utf8", cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] }
    );
    const list = JSON.parse(raw);
    return list[0] || null;
  } catch {
    return null;
  }
}

function expectedTargetSha(name) {
  try {
    const ref = name === "production" ? "origin/main" : "HEAD";
    return execSync(`git rev-parse ${ref}`, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch {
    return null;
  }
}

async function fetchLiveVersion(pageUrl) {
  const res = await fetch(`${pageUrl}?_cb=${Date.now()}`, {
    redirect: "follow",
    headers: { "Cache-Control": "no-cache", Pragma: "no-cache" }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${pageUrl}`);
  const text = await res.text();
  return parseAppVersion(text);
}

async function waitForTarget(name, target, expected, timeoutSec, intervalSec, useGh) {
  const deadline = Date.now() + timeoutSec * 1000;
  let lastLive = null;
  let lastBuild = null;
  let polls = 0;
  let recoveryAttempts = 0;
  let lastRecoveryAt = 0;
  const targetSha = expectedTargetSha(name);
  const sha7 = targetSha?.slice(0, 7) || null;

  console.log(`\n[${name}] waiting for v${expected}${sha7 ? ` (${sha7})` : ""}`);
  console.log(`  ${target.url}`);

  while (Date.now() < deadline) {
    polls++;
    let buildStatus = "unknown";
    let pagesStatus = null;
    let latestRun = null;
    if (useGh) {
      const meta = pagesMeta(target.repo);
      pagesStatus = meta?.status || null;
      const build = latestBuild(target.repo);
      lastBuild = build;
      latestRun = latestPagesRun(target.repo);
      if (meta?.build_type === "workflow") {
        const localSha = sha7 || execSync("git rev-parse --short HEAD", { cwd: ROOT, encoding: "utf8" }).trim();
        const dep = latestDeploymentStatus(target.repo, localSha);
        buildStatus = dep || meta?.status || "unknown";
      } else {
        buildStatus = build?.status || meta?.status || "unknown";
      }
    }

    const runSummary = latestRun
      ? ` run=${latestRun.conclusion || latestRun.status}(${(latestRun.headSha || "").slice(0, 7)})`
      : "";

    try {
      lastLive = await fetchLiveVersion(target.url);
    } catch (err) {
      lastLive = null;
      console.log(`  poll ${polls}: build=${buildStatus}${runSummary} live=error (${err.message})`);
    }

    if (lastLive !== null) {
      console.log(`  poll ${polls}: build=${buildStatus}${runSummary} live=v${lastLive || "?"}`);
    }

    if (lastLive === expected) {
      console.log(`[${name}] OK — v${expected} is live`);
      return { ok: true, live: lastLive, build: lastBuild };
    }

    // Immediate wedge detection: if pages-build-deployment for our SHA already
    // completed with conclusion="failure", don't wait 3 minutes — recover now.
    // Still protect genuinely running workflow builds (<3m old) from interference.
    const runForExpected = latestRun && (!sha7 || latestRun.headSha?.startsWith(sha7));
    const runFailedForExpected =
      runForExpected && latestRun.status === "completed" && latestRun.conclusion === "failure";
    const runActiveAndFresh =
      runForExpected &&
      (latestRun.status === "in_progress" || latestRun.status === "queued") &&
      (Date.now() - Date.parse(latestRun.createdAt)) / 1000 < 180;

    const buildAgeSec = lastBuild?.created_at ? (Date.now() - Date.parse(lastBuild.created_at)) / 1000 : 0;
    const isFreshBuilding = !runFailedForExpected && (runActiveAndFresh || (buildStatus === "building" && buildAgeSec < 180));
    const cooldownOk = Date.now() - lastRecoveryAt >= 45000;
    const wedged =
      useGh &&
      recoveryAttempts < 2 &&
      cooldownOk &&
      !isFreshBuilding &&
      (runFailedForExpected ||
        (polls >= 4 &&
          (buildStatus === "errored" ||
            (pagesStatus === "errored" && buildStatus !== "building") ||
            (buildStatus === "building" && buildAgeSec >= 180 && lastLive !== expected))));
    if (wedged) {
      recoveryAttempts++;
      lastRecoveryAt = Date.now();
      console.log(`  [${name}] wedged deploy detected (${runFailedForExpected ? "workflow failed" : buildStatus}) — running pages-recovery (#${recoveryAttempts})…`);
      try {
        const result = await recoverPages(name, { quiet: true, sha: targetSha });
        console.log(`  recovery: ${result.recovered ? result.actions?.join("; ") : result.reason}`);
        await sleep(Math.max(intervalSec, 15) * 1000);
        continue;
      } catch (err) {
        console.warn(`  recovery failed: ${err.message}`);
      }
    }

    await sleep(intervalSec * 1000);
  }

  console.error(`[${name}] TIMEOUT — expected v${expected}, last saw v${lastLive || "?"}`);
  return { ok: false, live: lastLive, build: lastBuild };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const expected = opts.version || readLocalVersion();
  const useGh = ghAvailable();

  if (!useGh) {
    console.warn("gh CLI not authenticated — polling live URLs only (no build metadata).");
  }

  console.log(`Expecting APP_VERSION ${expected} on: ${opts.targets.join(", ")}`);

  const results = {};
  let allOk = true;

  for (const name of opts.targets) {
    const target = TARGETS[name];
    if (!target) {
      console.error(`Unknown target: ${name}`);
      process.exit(1);
    }
    results[name] = await waitForTarget(name, target, expected, opts.timeoutSec, opts.intervalSec, useGh);
    if (!results[name].ok) allOk = false;
  }

  console.log("\n--- Summary ---");
  for (const [name, r] of Object.entries(results)) {
    const url = TARGETS[name].url;
    console.log(`${r.ok ? "✓" : "✗"} ${name}: v${r.live || "?"} ${r.ok ? "" : `(wanted v${expected})`}`);
    console.log(`    ${url}`);
  }

  if (!allOk) {
    console.error("\nDeploy verification failed. Hard-refresh may still show a cached build.");
    console.error("Check: https://github.com/bnarcum/cisco-portfolio-navigator/settings/pages");
    process.exit(1);
  }

  console.log("\nAll targets verified live.");
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
