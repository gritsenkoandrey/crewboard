import type { Language } from "./i18n";

export function agentPrompt(locale: Language, cli: string, data: string, project: string, code: string, agent: string) {
  if (locale === "ru") {
    return `Используй Crewboard CLI: ${cli}
--data-dir ${data}

Прочитай задачу ${code} в проекте ${project}.
Возьми её через claim от ${agent} с уникальным именем сессии.
Работай в sourceDir из ответа. Не меняй board.json напрямую.
При неясностях используй ask и задай вопрос мне в чате.
После выполнения проверь результат, передай Markdown-отчёт через report (--file -) и отправь задачу на проверку через submit.
В Done не переводи.`;
  }

  return `Use Crewboard CLI: ${cli}
--data-dir ${data}

Read task ${code} in project ${project}.
Use claim as ${agent} with a unique session name.
Work in sourceDir from the response. Do not edit board.json directly.
If anything is unclear, use ask and ask me in chat.
Verify the result, send a Markdown report via report (--file -) and submit for review using submit.
Do not move the task to Done.`;
}
