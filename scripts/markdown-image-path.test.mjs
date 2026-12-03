import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const { outputText } = ts.transpileModule(readFileSync(new URL("../src/markdownImagePath.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { resolveMarkdownImagePath } = await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));

test("resolves screenshots from the canonical folder of linked Markdown on Windows", () => {
  assert.equal(resolveMarkdownImagePath("\\\\?\\D:\\Projects\\task-track", "docs/screenshots/kanban-board.png"),
    "D:\\Projects\\task-track\\docs\\screenshots\\kanban-board.png");
  assert.equal(resolveMarkdownImagePath("D:/Projects/readme", "../images/Screen%20%231.png#view"),
    "D:\\Projects\\images\\Screen #1.png");
});

test("preserves share and POSIX roots", () => {
  assert.equal(resolveMarkdownImagePath("\\\\?\\UNC\\server\\share\\docs", "../example.png"),
    "\\\\server\\share\\example.png");
  assert.equal(resolveMarkdownImagePath("/home/user/docs", "../images/diagram.png"), "/home/user/images/diagram.png");
});

test("does not mistake external, inline or fragment URLs for local images", () => {
  for (const url of ["https://example.test/a.png", "//example.test/a.png", "data:image/png;base64,abc", "#figure"]) {
    assert.equal(resolveMarkdownImagePath("/home/user/docs", url), null);
  }
});
