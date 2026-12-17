import { createPortal } from "react-dom";
import { useId, useLayoutEffect, useMemo, useRef, useState, type MouseEventHandler } from "react";
import { useI18n } from "../i18n";
import Icon from "./Icon";

interface OutlineItem {
  title: string;
  level: number;
  target: HTMLHeadingElement;
}

const HEADING_SELECTOR = "h1, h2, h3, h4"; // Match MD Reader's outline.
const SCROLL_OFFSET = 24;
const ACTIVE_OFFSET = 70;
const OUTLINE_KEY = "docs-outline-collapsed";

function loadOutlineCollapsed(): boolean {
  try { return localStorage.getItem(OUTLINE_KEY) === "true"; }
  catch { return false; }
}

export default function DocumentReadingPane({ html, onLinkClick, outlineControls }: {
  html: string;
  outlineControls: HTMLElement | null;
  onLinkClick: MouseEventHandler<HTMLElement>;
}) {
  const { t } = useI18n();
  const scroll = useRef<HTMLDivElement>(null);
  const article = useRef<HTMLElement>(null);
  const [outline, setOutline] = useState<OutlineItem[]>([]);
  const [active, setActive] = useState(-1);
  const [collapsed, setCollapsed] = useState(loadOutlineCollapsed);
  const outlineId = useId();
  const markup = useMemo(() => ({ __html: html }), [html]);

  useLayoutEffect(() => {
    const pane = scroll.current;
    const body = article.current;
    if (!pane || !body) return;

    const headings = [...body.querySelectorAll<HTMLHeadingElement>(HEADING_SELECTOR)].flatMap((target) => {
      const title = target.textContent?.replace(/\s+/g, " ").trim();
      return title ? [{ title, target, level: Number(target.tagName.slice(1)) }] : [];
    });
    setOutline(headings);

    const updateActive = () => {
      const threshold = pane.getBoundingClientRect().top + ACTIVE_OFFSET;
      const atEnd = pane.scrollTop > 0 && pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 2;
      let next = -1;
      for (const [index, heading] of headings.entries()) {
        if (!heading.target.getClientRects().length) continue; // For example, inside a collapsed details block.
        if (next < 0 || atEnd || heading.target.getBoundingClientRect().top <= threshold) next = index;
        else break;
      }
      setActive(next);
    };

    updateActive();
    pane.addEventListener("scroll", updateActive, { passive: true });
    const resize = new ResizeObserver(updateActive);
    resize.observe(pane);
    resize.observe(body);
    return () => {
      pane.removeEventListener("scroll", updateActive);
      resize.disconnect();
    };
  }, [markup]);

  function jumpTo(index: number) {
    const pane = scroll.current;
    const target = outline[index]?.target;
    if (!pane || !target) return;

    // Reveal headings inside collapsed sections without changing the source document.
    for (let parent = target.parentElement; parent && parent !== article.current; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
    }
    const offset = target.getBoundingClientRect().top - pane.getBoundingClientRect().top;
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setActive(index);
    pane.scrollTo({ top: pane.scrollTop + offset - SCROLL_OFFSET, behavior: reduceMotion ? "auto" : "smooth" });
  }

  const minLevel = Math.min(...outline.map(({ level }) => level));
  const canShowOutline = outline.length > 0;
  const showOutline = canShowOutline && !collapsed;
  const toggleLabel = t(showOutline ? "Hide contents" : "Show contents");

  function toggleOutline() {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem(OUTLINE_KEY, String(next)); } catch { /* Optional preference. */ }
  }

  return (
    <div className={showOutline ? "document-reading with-outline" : "document-reading"}>
      {canShowOutline && outlineControls && createPortal(
        <button type="button" className="icon-btn document-outline-toggle" aria-label={toggleLabel}
          title={toggleLabel} aria-controls={outlineId} aria-expanded={showOutline} onClick={toggleOutline}>
          <Icon name={showOutline ? "chevrons-right" : "chevrons-left"} />
        </button>,
        outlineControls,
      )}
      <div className="docs-pane preview-pane" ref={scroll}>
        <article className="markdown" ref={article} onClick={onLinkClick} onAuxClick={onLinkClick} dangerouslySetInnerHTML={markup} />
      </div>
      {canShowOutline && (
        <nav id={outlineId} className="document-outline" aria-label={t("Contents")} hidden={!showOutline}>
          <div className="document-outline-title">{t("Contents")}</div>
          <ul className="document-outline-list">
            {outline.map(({ title, level }, index) => (
              <li key={index}>
                <button type="button" className="document-outline-link" title={title}
                  aria-current={index === active ? "location" : undefined}
                  style={{ paddingInlineStart: 10 + (level - minLevel) * 12 }}
                  onClick={() => jumpTo(index)}>
                  {title}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
