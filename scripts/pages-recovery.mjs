#!/usr/bin/env node
/**
 * Unwedge GitHub Pages legacy deploys blocked by stale github-pages deployments.
 *
 * Root cause: GitHub's built-in pages-build-deployment workflow uses
 * actions/deploy-pages, which registers github-pages environment deployments.
 * Sometimes a prior commit's deployment keeps a lock on GitHub's backend,
 * causing the next deploy to fail in ~25s with:
 *   "Deployment request failed for <NEW> due to in progress deployment.
 *    Please cancel <OLD> first or wait for it to complete."
 * Meanwhile /pages/builds stays stuck at status="building" (duration: 0).
 *
 * Simply marking the old deployment INACTIVE is not enough — it must be
 * inactivated AND deleted (and cancelled via /pages/deployments/<sha>/cancel
 * if still mid-flight), then a fresh legacy build queued via POST /pages/builds.
 *
 * Usage:
 *   node scripts/pages-recovery.mjs --repo production
 *   node scripts/pages-recovery.mjs --repo preview
 *   node scripts/pages-recovery.mjs --repo production --sha abc1234
 */
import { execSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const REPOS = {
  production: { slug: "bnarcum/cisco-portfolio-navigator", branch: "main", path: "/" },
  preview: { slug: "bnarcum/cisco-portfolio-navigator-preview", branch: "main", path: "/" }
};

function parseArgs(argv) {
  const opts = { repo: "production", sha: null, quiet: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--repo" && argv[i + 1]) opts.repo = argv[++i];
    else if (a === "--sha" && argv[i + 1]) opts.sha = argv[++i];
    else if (a === "--quiet" || a === "-q") opts.quiet = true;
    else if (a === "--help" || a === "-h") {
      console.log(`Usage: node scripts/pages-recovery.mjs [--repo production|preview] [--sha <commit>]`);
      process.exit(0);
    }
  }
  return opts;
}

function log(msg, quiet) {
  if (!quiet) console.log(msg);
}

function ghApi(endpoint, { method = "GET", fields = null } = {}) {
  let cmd = `gh api -X ${method} ${endpoint}`;
  if (fields) {
    for (const [k, v] of Object.entries(fields)) {
      cmd += ` -f ${k}=${JSON.stringify(v)}`;
    }
  }
  try {
    const out = execSync(cmd, { encoding: "utf8", cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] });
    return out.trim() ? JSON.parse(out) : null;
  } catch (err) {
    const stderr = err.stderr?.toString() || err.message;
    throw new Error(stderr.trim() || `gh api failed: ${endpoint}`);
  }
}

function ghGraphql(query) {
  const q = query.replace(/'/g, "'\\''");
  const out = execSync(`gh api graphql -f query='${q}'`, {
    encoding: "utf8",
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"]
  });
  const parsed = JSON.parse(out);
  if (parsed.errors?.length) {
    throw new Error(parsed.errors.map(e => e.message).join("; "));
  }
  return parsed.data;
}

function ghAvailable() {
  try {
    execSync("gh api repos/bnarcum/cisco-portfolio-navigator/pages --jq .status", { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function expectedSha(opts) {
  if (opts.sha) return opts.sha;
  try {
    if (opts.repo === "production") {
      return execSync("git rev-parse origin/main", { cwd: ROOT, encoding: "utf8" }).trim();
    }
    return execSync("git rev-parse HEAD", { cwd: ROOT, encoding: "utf8" }).trim();
  } catch {
    return null;
  }
}

function listDeployments(owner, name) {
  const data = ghGraphql(
    `query { repository(owner:"${owner}", name:"${name}") { deployments(first:30, environments:["github-pages"], orderBy:{field:CREATED_AT, direction:DESC}) { nodes { id commitOid latestStatus { state } } } } }`
  );
  return data?.repository?.deployments?.nodes || [];
}

function listPagesWorkflowRuns(slug, limit = 8) {
  try {
    const out = execSync(
      `gh run list --repo ${slug} --workflow=pages-build-deployment --limit ${limit} --json databaseId,status,conclusion,headSha,createdAt`,
      { encoding: "utf8", cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] }
    );
    return JSON.parse(out);
  } catch {
    return [];
  }
}

function extractBlockingShaFromRun(slug, runId) {
  try {
    const out = execSync(`gh run view ${runId} --repo ${slug} --log-failed`, {
      encoding: "utf8",
      cwd: ROOT,
      stdio: ["ignore", "pipe", "pipe"]
    });
    const m = out.match(/Please cancel ([0-9a-f]{40}) first/i);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

function cancelPagesDeploymentBySha(slug, sha) {
  if (!sha) return false;
  try {
    ghApi(`repos/${slug}/pages/deployments/${sha}/cancel`, { method: "POST" });
    return true;
  } catch {
    // 400 "already finished" or 404 is expected when the lock is on the environment deployment record
    return false;
  }
}

function deleteDeployment(id) {
  try {
    ghGraphql(`mutation { deleteDeployment(input:{id:"${id}"}) { clientMutationId } }`);
    return true;
  } catch (err) {
    if (/cannot delete an active deployment/i.test(err.message)) return false;
    throw err;
  }
}

function inactivateDeployment(id) {
  ghGraphql(
    `mutation { createDeploymentStatus(input:{deploymentId:"${id}", state:INACTIVE}) { deploymentStatus { state } } }`
  );
}

function inactivateAndDeleteDeployment(d) {
  const state = d.latestStatus?.state || "UNKNOWN";
  const oid7 = d.commitOid?.slice(0, 7) || "?";
  if (deleteDeployment(d.id)) return `deleted ${state} ${oid7}`;
  inactivateDeployment(d.id);
  if (deleteDeployment(d.id)) return `inactivated+deleted ${state} ${oid7}`;
  return `inactivated ${state} ${oid7}`;
}

function clearDeployment(d) {
  const state = d.latestStatus?.state;
  if (state === "FAILURE" || state === "ERROR") {
    return inactivateAndDeleteDeployment(d);
  }
  if (state === "IN_PROGRESS" || state === "QUEUED" || state === "PENDING") {
    return inactivateAndDeleteDeployment(d);
  }
  return null;
}

function cleanupFailedPagesWorkflowRuns(slug, runs, quiet) {
  const actions = [];
  for (const r of runs) {
    if (r.status === "in_progress" || r.status === "queued") continue;
    if (r.conclusion === "failure" || r.conclusion === "cancelled") {
      try {
        execSync(`gh run delete ${r.databaseId} --repo ${slug}`, { stdio: "ignore", cwd: ROOT });
        actions.push(`deleted failed workflow ${String(r.databaseId).slice(-6)}`);
      } catch { /* ignore */ }
    }
  }
  return actions;
}

function isWedged(pagesMeta, build, deployments, expectedShaFull, runs = []) {
  if (!pagesMeta) return false;
  const sha7 = expectedShaFull?.slice(0, 7);
  const buildAgeSec = build?.created_at ? (Date.now() - Date.parse(build.created_at)) / 1000 : 0;
  const buildForExpected = !sha7 || !build?.commit || build.commit.startsWith(sha7);

  const activeRun = runs.find(r => r.status === "in_progress" || r.status === "queued");
  const activeRunAgeSec = activeRun?.createdAt ? (Date.now() - Date.parse(activeRun.createdAt)) / 1000 : 0;
  const latestRunForExpected = sha7 ? runs.find(r => r.headSha?.startsWith(sha7)) : runs[0];

  const successExpected = deployments.find(
    d => d.latestStatus?.state === "SUCCESS" && sha7 && d.commitOid?.startsWith(sha7)
  );

  // Never sabotage a genuinely running workflow (< 3 min old) for the expected commit.
  if (activeRun && (!sha7 || activeRun.headSha?.startsWith(sha7)) && activeRunAgeSec < 180) {
    return false;
  }

  // Immediate wedge signal: pages-build-deployment already failed for expected commit,
  // even if /pages/builds is still stuck reporting status="building" (duration: 0).
  if (
    latestRunForExpected &&
    latestRunForExpected.status === "completed" &&
    latestRunForExpected.conclusion === "failure" &&
    !successExpected
  ) {
    return true;
  }

  // Failure deployment node for expected commit with no active workflow run.
  const expectedFailedDep = sha7 && deployments.some(
    d => d.commitOid?.startsWith(sha7) && (d.latestStatus?.state === "FAILURE" || d.latestStatus?.state === "ERROR")
  );
  if (expectedFailedDep && !successExpected && !activeRun) return true;

  // Never sabotage a fresh legacy build (< 3 min) when no workflow failure has occurred.
  if (buildForExpected && build?.status === "building" && buildAgeSec < 180) {
    return false;
  }

  if (buildForExpected && build?.status === "errored") return true;
  if (buildForExpected && build?.status === "building" && buildAgeSec >= 180) return true;
  if (pagesMeta.status === "errored" && (!buildForExpected || build?.status !== "building")) return true;

  const failures = deployments.filter(d => d.latestStatus?.state === "FAILURE" || d.latestStatus?.state === "ERROR");
  const inProgress = deployments.filter(d =>
    ["IN_PROGRESS", "QUEUED", "PENDING"].includes(d.latestStatus?.state)
  );

  if (failures.length > 0 && !successExpected && !activeRun) return true;
  if (inProgress.length > 1) return true;
  return false;
}

export async function recoverPages(target, opts = {}) {
  const quiet = opts.quiet ?? false;
  const cfg = REPOS[target];
  if (!cfg) throw new Error(`Unknown repo target: ${target}`);

  const [owner, name] = cfg.slug.split("/");
  const sha = expectedSha({ repo: target, sha: opts.sha });
  const sha7 = sha?.slice(0, 7);
  const actions = [];

  log(`\n[pages-recovery:${target}] repo=${cfg.slug} expected=${sha7 || "?"}`, quiet);

  let pagesMeta = null;
  let build = null;
  try {
    pagesMeta = ghApi(`repos/${cfg.slug}/pages`);
    const builds = ghApi(`repos/${cfg.slug}/pages/builds?per_page=1`);
    build = Array.isArray(builds) ? builds[0] : null;
  } catch (err) {
    log(`  pages API unavailable: ${err.message}`, quiet);
  }

  let deployments = [];
  try {
    deployments = listDeployments(owner, name);
  } catch (err) {
    log(`  deployments API unavailable: ${err.message}`, quiet);
    return { recovered: false, reason: "no-gh" };
  }

  const runs = listPagesWorkflowRuns(cfg.slug, 8);
  const wedged = isWedged(pagesMeta, build, deployments, sha, runs);
  const latestRun = sha7 ? runs.find(r => r.headSha?.startsWith(sha7)) : runs[0];
  log(
    `  pages=${pagesMeta?.status || "?"} build=${build?.status || "?"} run=${latestRun?.conclusion || latestRun?.status || "?"} deployments=${deployments.length} wedged=${wedged}`,
    quiet
  );

  if (!wedged) {
    log(`  no recovery needed`, quiet);
    return { recovered: false, reason: "healthy" };
  }

  // Extract any explicitly named blocking SHA ("Please cancel <SHA> first") before deleting failed runs.
  let blockingSha = null;
  const failedExpectedRun = runs.find(
    r => r.status === "completed" && r.conclusion === "failure" && (!sha7 || r.headSha?.startsWith(sha7))
  );
  if (failedExpectedRun) {
    blockingSha = extractBlockingShaFromRun(cfg.slug, failedExpectedRun.databaseId);
    if (blockingSha) {
      log(`  detected blocking SHA from workflow log: ${blockingSha.slice(0, 7)}`, quiet);
      if (cancelPagesDeploymentBySha(cfg.slug, blockingSha)) {
        actions.push(`cancelled pages deployment ${blockingSha.slice(0, 7)}`);
      }
    }
  }

  // Cancel any stuck in_progress/queued pages-build-deployment run older than 3 min
  for (const r of runs) {
    const age = (Date.now() - Date.parse(r.createdAt)) / 1000;
    if ((r.status === "in_progress" || r.status === "queued") && age >= 180) {
      try {
        execSync(`gh run cancel ${r.databaseId} --repo ${cfg.slug}`, { stdio: "ignore", cwd: ROOT });
        actions.push(`cancelled stuck run ${String(r.databaseId).slice(-6)}`);
      } catch { /* ignore */ }
    }
  }

  actions.push(...cleanupFailedPagesWorkflowRuns(cfg.slug, runs, quiet));

  // 1) Clear wedged deployment nodes (IN_PROGRESS / ERROR / FAILURE) via inactivate + delete
  for (const d of deployments) {
    try {
      const msg = clearDeployment(d);
      if (msg) actions.push(msg);
    } catch (err) {
      log(`  could not clear ${d.id}: ${err.message}`, quiet);
    }
  }

  // Refresh after clears
  deployments = listDeployments(owner, name);
  const hasSuccessForExpected = deployments.some(
    d => d.latestStatus?.state === "SUCCESS" && sha7 && d.commitOid?.startsWith(sha7)
  );

  // 2) Delete the explicitly blocking SHA's deployment record (even if already INACTIVE)
  //    AND inactivate+delete stale SUCCESS deployments on older commits.
  //    Simply marking INACTIVE is not sufficient — GitHub Pages continues rejecting
  //    new deploys with "Please cancel <OLD> first" until the deployment node is deleted.
  if (!hasSuccessForExpected) {
    const blockingSha7 = blockingSha?.slice(0, 7);
    for (const d of deployments) {
      if (sha7 && d.commitOid?.startsWith(sha7)) continue;
      const isNamedBlocker = blockingSha7 && d.commitOid?.startsWith(blockingSha7);
      const isStaleSuccess = d.latestStatus?.state === "SUCCESS";
      if (!isNamedBlocker && !isStaleSuccess) continue;
      try {
        if (d.commitOid && cancelPagesDeploymentBySha(cfg.slug, d.commitOid)) {
          actions.push(`cancelled pages deployment ${d.commitOid.slice(0, 7)}`);
        }
        const msg = inactivateAndDeleteDeployment(d);
        if (msg) actions.push(msg);
      } catch (err) {
        log(`  could not delete blocking deployment ${d.id}: ${err.message}`, quiet);
      }
    }
  }

  // 3) Only reaffirm legacy Pages if build_type drifted (PUT /pages mid-build interrupts deploys)
  if (pagesMeta?.build_type !== "legacy") {
    try {
      ghApi(`repos/${cfg.slug}/pages`, {
        method: "PUT",
        fields: { build_type: "legacy", "source[branch]": cfg.branch, "source[path]": cfg.path }
      });
      actions.push("reaffirmed legacy pages");
    } catch (err) {
      log(`  legacy reaffirm failed: ${err.message}`, quiet);
    }
  }

  // 4) Queue a fresh legacy build whenever no workflow run is currently active.
  //    Do NOT trust /pages/builds status === "building" here — after a 400
  //    deploy-pages failure, /pages/builds stays stuck at "building" (duration 0).
  const refreshedRuns = listPagesWorkflowRuns(cfg.slug, 3);
  const hasActiveWorkflowRun = refreshedRuns.some(r => r.status === "in_progress" || r.status === "queued");
  if (!hasSuccessForExpected && !hasActiveWorkflowRun) {
    try {
      ghApi(`repos/${cfg.slug}/pages/builds`, { method: "POST" });
      actions.push("queued legacy pages build");
    } catch (err) {
      log(`  legacy build queue failed: ${err.message}`, quiet);
    }
  }

  log(`  actions: ${actions.length ? actions.join("; ") : "(none)"}`, quiet);
  return { recovered: actions.length > 0, actions, reason: wedged ? "wedged" : "repaired" };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!ghAvailable()) {
    console.error("pages-recovery requires authenticated gh CLI");
    process.exit(1);
  }
  const target = REPOS[opts.repo] ? opts.repo : null;
  if (!target) {
    console.error(`Unknown --repo ${opts.repo}. Use production or preview.`);
    process.exit(1);
  }
  const result = await recoverPages(target, opts);
  if (!result.recovered) process.exit(0);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}
