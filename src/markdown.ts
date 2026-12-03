import MarkdownIt from "markdown-it";
import DOMPurify from "dompurify";
import { convertFileSrc } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { MouseEvent } from "react";
import { resolveMarkdownImagePath } from "./markdownImagePath";

const md = new MarkdownIt({ html: true, linkify: true, breaks: false });

/**
 * Click handler for rendered Markdown. Do not open links inside the application
 * window: send external links (http, https, mailto) to the system browser and ignore the rest.
 */
export function handleMarkdownClick(e: MouseEvent, onError: (message: string) => void) {
  const link = (e.target as HTMLElement).closest("a");
  if (!link) return;
  e.preventDefault();
  const href = link.getAttribute("href") ?? "";
  if (/^(https?|mailto):/i.test(href)) {
    openUrl(href).catch((err) => onError(`Failed to open the link: ${err}`));
  }
}

/** Render the document and resolve local image paths relative to its own directory. */
export function renderMarkdown(source: string, baseDir: string): string {
  const fragment = DOMPurify.sanitize(md.render(source), { RETURN_DOM_FRAGMENT: true });
  for (const image of fragment.querySelectorAll("img[src]")) {
    const src = image.getAttribute("src");
    if (!src) continue;
    const path = resolveMarkdownImagePath(baseDir, src);
    // Only assign application-generated asset URLs, after sanitizing the document's HTML.
    if (path) image.setAttribute("src", convertFileSrc(path));
  }
  const template = document.createElement("template");
  template.content.appendChild(fragment);
  return template.innerHTML;
}
