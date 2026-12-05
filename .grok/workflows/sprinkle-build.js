/**
 * ---
 * name: sprinkle-build
 * description: Run one Sprinkle BUILD_PLAN wave with cheap worker models; sequential wave 0, parallel wave 1+
 * when_to_use: When building Sprinkle via specialized task agents (T00–T09) with low token cost
 * phase: Plan -- Resolve wave and task list from BUILD_PLAN
 * phase: Workers -- One fresh agent per task with AGENTS.md rules and atomic commit
 * phase: Report -- Collect DONE/BLOCKED reports for the lead
 * ---
 */

const WORKER_MODEL = "composer-2.5-fast";
const JUDGEMENT_MODEL = "claude-haiku-5-5-thinking-medium";

const BOARD = {
  0: { parallel: false, tasks: ["T00", "T01"] },
  1: {
    parallel: true,
    tasks: ["T02", "T03", "T04", "T05", "T06"],
    models: { T05: JUDGEMENT_MODEL },
  },
  2: { parallel: true, tasks: ["T07", "T08"] },
  3: { parallel: false, tasks: ["T09"] },
};

function workerPrompt(taskId) {
  return [
    `You are a Sprinkle worker for ${taskId} only.`,
    "Read AGENTS.md and exactly one brief: docs/tasks/ whose filename starts with " + taskId + ".",
    "Do not read other task briefs or DESIGN.md unless the brief lists them.",
    "Edit only files under \"You own\" in the brief.",
    "Run only your task tests and npx tsc --noEmit per AGENTS.md.",
    "Git: one atomic commit on your branch when done. Message format: `<task id>: <what it does>`. Do not push.",
    "If wave 0 T00/T01 or brief says main checkout, use branch main. Else create branch w-" + taskId.toLowerCase() + " before work.",
    "For parallel tasks after T01: run from worktree if human created one via tools/herd/spawn.sh; otherwise stay on w-" +
      taskId.toLowerCase() +
      " branch from current main.",
    "End with exactly the 6-line STATUS report from AGENTS.md and nothing after it.",
  ].join("\n");
}

function modelFor(taskId, waveSpec) {
  return waveSpec.models?.[taskId] ?? WORKER_MODEL;
}

export default async function sprinkleBuild(args) {
  const waveRaw = args?.wave ?? args?.query ?? "0";
  const wave = Number(String(waveRaw).replace(/\D/g, "") || "0");
  const spec = BOARD[wave];
  if (!spec) {
    return `Unknown wave ${wave}. Valid: ${Object.keys(BOARD).join(", ")}`;
  }

  const tasks = spec.tasks;
  const runTask = async (taskId) => {
    const model = modelFor(taskId, spec);
    const label = `Workers/${taskId}`;
    const r = await host
      .agent(workerPrompt(taskId), {
        label,
        model,
      })
      .wait();
    const text = r.status === "completed" ? r.text : `(${r.status}: ${r.text || "no reason"})`;
    return { taskId, model, status: r.status, text };
  };

  let results;
  if (spec.parallel) {
    results = await Promise.all(tasks.map(runTask));
  } else {
    results = [];
    for (const taskId of tasks) {
      results.push(await runTask(taskId));
    }
  }

  const lines = results.map(
    (r) => `### ${r.taskId} (${r.model}) — ${r.status}\n${r.text.trim()}`,
  );

  const blocked = results.filter((r) => r.status !== "completed" || !/STATUS:\s*DONE/i.test(r.text));
  const footer =
    blocked.length === 0
      ? `Wave ${wave} workers reported DONE. Lead: merge branches with tools/herd/merge.sh in board order, then mark wave in docs/BUILD_PLAN.md.`
      : `Wave ${wave} has ${blocked.length} non-DONE outcome(s). Human may need gates (API key T05, browser T02/T07).`;

  return [`# Sprinkle wave ${wave}`, "", ...lines, "", footer].join("\n");
}