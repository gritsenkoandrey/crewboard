import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const { outputText } = ts.transpileModule(readFileSync(new URL("../src/releaseProgress.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { countReleaseTasks } = await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));

const task = (releaseId, archived = false) => ({ releaseId, archived });
const board = {
  todo: [task("alpha"), task("alpha"), task("beta"), task(undefined)],
  inProgress: [task("alpha"), task("alpha", true)],
  done: [task("beta"), task("alpha", true)],
};

test("counts each status for the selected release and excludes the archive", () => {
  assert.deepEqual(countReleaseTasks(board, "alpha"), { todo: 2, inProgress: 1, done: 0 });
  assert.deepEqual(countReleaseTasks(board, "beta"), { todo: 1, inProgress: 0, done: 1 });
});

test("handles empty releases and keeps the original board separate", () => {
  assert.deepEqual(countReleaseTasks(board, "empty"), { todo: 0, inProgress: 0, done: 0 });
  assert.deepEqual(countReleaseTasks(board, null), { todo: 1, inProgress: 0, done: 0 });
});

test("the original board is empty when there are only release tasks or archived tasks", () => {
  const withNoActiveOriginalTasks = { todo: [task("alpha")], inProgress: [task(undefined, true)], done: [task("beta")] };
  assert.deepEqual(countReleaseTasks(withNoActiveOriginalTasks, null), { todo: 0, inProgress: 0, done: 0 });
});
