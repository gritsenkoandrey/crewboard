import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../src/agentPrompt.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { agentPrompt } = await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));

for (const locale of ["ru", "en"]) {
  test("Compact Crewboard prompt in " + locale, () => {
    const prompt = agentPrompt(locale, "C:\\Apps X\\cli.exe", "D:\\O'Brien\\$data", "demo", "AB-7", "codex");
    const [cli, data, gap, task, claim, work, ask, report, done] = prompt.split("\n");
    assert.equal(cli, (locale === "ru" ? "Используй" : "Use") + " Crewboard CLI: C:\\Apps X\\cli.exe");
    assert.equal(data, "--data-dir D:\\O'Brien\\$data");
    assert.equal(gap, "");
    assert.match(task, /AB-7.*demo/);
    assert.match(claim, /claim.*codex.*(уникальным именем сессии|unique session name)/);
    assert.match(work, /sourceDir.*board\.json/);
    assert.match(ask, /ask.*(чате|chat)/);
    assert.match(report, /Markdown.*report \(--file -\).*submit/);
    assert.equal(done, locale === "ru" ? "В Done не переводи." : "Do not move the task to Done.");
    assert.doesNotMatch(prompt, /PowerShell|\$lease|ConvertFrom-Json/);
  });
}
