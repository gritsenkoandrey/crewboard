import MarkdownIt from "markdown-it";
import DOMPurify from "dompurify";
import { convertFileSrc } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { MouseEvent } from "react";
import { resolveMarkdownImagePath } from "./markdownImagePath";

const md = new MarkdownIt({ html: true, linkify: true, breaks: false });

/**
 * Task descriptions, reports and documents can be written by agents, so raw HTML must not
 * be able to navigate the window (forms), restyle the whole application (<style>), or
 * load resources around the path handling below (srcset, embedded content).
 * The style attribute stays: markdown-it uses it for table column alignment.
 */
const SANITIZE_CONFIG = {
  FORBID_TAGS: ["form", "button", "input", "select", "option", "textarea", "style", "link", "meta", "base",
    "iframe", "frame", "object", "embed", "area", "map", "audio", "video", "source", "track", "picture"],
  FORBID_ATTR: ["action", "formaction", "srcset", "target", "ping", "background"],
};

/**
 * Click handler for rendered Markdown (attach it to both onClick and onAuxClick). Do not open
 * links inside the application window: send external links (http, https, mailto) to the system
 * browser and ignore the rest. Middle clicks are handled too, so they cannot open a new window.
 */
export function handleMarkdownClick(e: MouseEvent, onError: (message: string) => void) {
  const link = (e.target as HTMLElement).closest("a");
  if (!link) return;
  e.preventDefault();
  if (e.type === "auxclick" && e.button !== 1) return;
  const href = link.getAttribute("href") ?? "";
  if (/^(https?|mailto):/i.test(href)) {
    openUrl(href).catch((err) => onError(`Failed to open the link: ${err}`));
  }
}

/** Render the document and resolve local image paths relative to its own directory. */
export function renderMarkdown(source: string, baseDir: string): string {
  const fragment = DOMPurify.sanitize(md.render(source), { ...SANITIZE_CONFIG, RETURN_DOM_FRAGMENT: true });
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
