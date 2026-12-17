import { useI18n } from "../i18n";
import Icon from "./Icon";
import { agentPromptPaths } from "../api";
import { agentPrompt } from "../agentPrompt";
import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { handleMarkdownClick, renderMarkdown } from "../markdown";
import { registerFlusher } from "../saveTracker";
import { loadViewPreferences, saveViewPreferences } from "../viewPreferences";
import type { ColumnId, Label, Task, Participant } from "../types";
import ConfirmDialog from "./ConfirmDialog";
import LabelPicker from "./LabelPicker";
import MarkdownEditor from "./MarkdownEditor";

export type TaskPatch = Partial<Pick<Task, "title" | "description" | "labels" | "assigneeId">>;

interface Props {
  task: Task;
  taskCode: string;
  projectId: string;
  beforeCopy: () => Promise<void>;
  column: ColumnId;
  columns: { id: ColumnId; title: string }[];
  /** Project folder used to resolve relative image paths in the description. */
  projectDir: string;
  titleMaxLength: number;
  /** All project labels. */
  labels: Label[];
  participants: Participant[];
  onRelease: () => Promise<void>;
  onChange: (patch: TaskPatch) => void;
  /** Apply label changes immediately, without delayed saving. */
  onSetLabels: (ids: string[]) => void;
  onCreateLabel: (name: string) => void;
  onMove: (column: ColumnId) => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
  onClose: () => void;
}

const AUTOSAVE_MS = 500;

/**
 * Task side panel: title, status, and Markdown description.
 * Batch edits: save the description half a second after typing,
 * the title on blur, and all unsaved edits when the panel or window closes.
 */
export default function TaskPanel({
  task,
  taskCode,
  projectId,
  beforeCopy,
  column,
  columns,
  projectDir,
  titleMaxLength,
  labels,
  participants,
  onRelease,
  onChange,
  onSetLabels,
  onCreateLabel,
  onMove,
  onArchive,
  onRestore,
  onDelete,
  onClose,
}: Props) {
  const { t, locale } = useI18n();
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const panel = panelRef.current;
    // Keep the Markdown editor's autofocus when opening an empty description.
    if (panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
  }, []);
  const [title, setTitle] = useState(task.title);
  const [descriptionVersion, setDescriptionVersion] = useState(0);
  const [releaseConfirm, setReleaseConfirm] = useState(false);
  const [description, setDescription] = useState(task.description ?? "");
  const descriptionRef = useRef(description);
  descriptionRef.current = description;
  // Open empty descriptions in the editor and existing descriptions in preview mode.
  const [editing, setEditing] = useState(!task.description);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [descriptionSize, setDescriptionSize] = useState(() => loadViewPreferences(projectDir).descriptionSize);
  const descriptionSizeRef = useRef(descriptionSize);
  descriptionSizeRef.current = descriptionSize;
  const [measuredDescriptionSize, setMeasuredDescriptionSize] = useState(50);
  const [resizingDescription, setResizingDescription] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const descriptionPaneRef = useRef<HTMLDivElement>(null);
  const resizeHandleRef = useRef<HTMLDivElement>(null);
  const resizeStart = useRef<{ pointerId: number; y: number; height: number; available: number } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => saveViewPreferences(projectDir, { descriptionSize }), 150);
    return () => clearTimeout(timer);
  }, [projectDir, descriptionSize]);

  useEffect(() => {
    const save = () => saveViewPreferences(projectDir, { descriptionSize: descriptionSizeRef.current });
    const unregister = registerFlusher(save);
    window.addEventListener("pagehide", save);
    return () => {
      unregister();
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [projectDir]);

  useLayoutEffect(() => {
    const content = contentRef.current;
    const pane = descriptionPaneRef.current;
    const handle = resizeHandleRef.current;
    if (!content || !pane || !handle) return;
    const measure = () => {
      const available = content.clientHeight - handle.offsetHeight;
      if (available > 0) setMeasuredDescriptionSize(Math.round(pane.offsetHeight / available * 100));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    observer.observe(pane);
    return () => observer.disconnect();
  }, []);

  const titleRef = useRef<HTMLTextAreaElement>(null);
  const pending = useRef<TaskPatch>({});
  const timer = useRef<number | undefined>(undefined);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => { if (!("title" in pending.current)) setTitle(task.title); }, [task.title]);
  useEffect(() => {
    if (!("description" in pending.current) && descriptionRef.current !== (task.description ?? "")) { setDescription(task.description ?? ""); setDescriptionVersion((v) => v + 1); }
  }, [task.description]);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const patch = pending.current;
    pending.current = {};
    if (Object.keys(patch).length > 0) onChangeRef.current(patch);
  }, []);

  // Flush unsaved edits when closing the panel or window, or switching to another task.
  useEffect(() => {
    const unregister = registerFlusher(flush);
    return () => {
      unregister();
      flush();
    };
  }, [flush]);

  const agent = participants.find((p) => p.id === task.assigneeId && p.kind === "agent");
  const [copyState, setCopyState] = useState<"idle" | "busy" | "copied">("idle");
  useEffect(() => {
    if (copyState !== "copied") return;
    const reset = window.setTimeout(() => setCopyState("idle"), 2000);
    return () => window.clearTimeout(reset);
  }, [copyState]);

  async function copyPrompt() {
    if (!agent) return;
    setCopyState("busy");
    setError(null);
    try {
      flush();
      await beforeCopy();
      const [cli, data] = await agentPromptPaths();
      if (!cli) throw new Error(t("Place crewboard-cli next to the Crewboard executable."));
      await navigator.clipboard.writeText(agentPrompt(locale, cli, data, projectId, taskCode, agent.id));
      setCopyState("copied");
    } catch (e) {
      setCopyState("idle");
      setError(t("Failed to copy text: {error}", { error: String(e) }));
    }
  }

  // Resize the title input to fit its text.
  useLayoutEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [title]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !confirmDelete && !releaseConfirm && !e.isComposing) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, confirmDelete, releaseConfirm]);

  // Queue title edits immediately so they are saved even when Escape closes the panel.
  function onTitleChange(value: string) {
    setTitle(value);
    const trimmed = value.trim();
    if (trimmed && trimmed !== task.title) pending.current.title = trimmed;
    else delete pending.current.title;
  }

  function commitTitle() {
    // Revert an empty title instead of saving it.
    if (!title.trim()) setTitle(task.title);
    flush();
  }

  function onDescriptionChange(value: string) {
    setDescription(value);
    pending.current.description = value;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, AUTOSAVE_MS);
  }

  const deferred = useDeferredValue(description);
  const html = useMemo(() => renderMarkdown(deferred, projectDir), [deferred, projectDir]);

  return (
    <>
      <div className="panel-backdrop" onMouseDown={onClose}>
        <aside ref={panelRef} tabIndex={-1} className="task-panel" role="dialog" aria-label={t("Task")} onMouseDown={(e) => e.stopPropagation()}>
          <div className="panel-top">
            <div className="status-switch">
              {columns.map((c) => (
                <button
                  key={c.id}
                  className={`column-${c.id} ${c.id === column ? "active" : ""}`}
                  disabled={task.archived}
                  onClick={() => c.id !== column && onMove(c.id)}
                >
                  <span className="column-dot" />
                  {c.title}
                </button>
              ))}
            </div>
            <div className="panel-actions">
              <button className="icon-btn" disabled={!!task.claim} title={task.claim ? t("Release the task first") : task.archived ? t("Restore") : t("Archive task")} aria-label={task.archived ? t("Restore task") : t("Archive task")}
                onClick={() => { flush(); task.archived ? onRestore() : onArchive(); }}>
                <Icon name={task.archived ? "restore" : "archive"} />
              </button>
              <button className="icon-btn danger-hover" disabled={!!task.claim} title={task.claim ? t("Release the task first") : t("Delete task")} onClick={() => setConfirmDelete(true)}>
                <Icon name="trash" />
              </button>
              <button className="icon-btn" title={t("Close (Esc)")} onClick={onClose}>
                <Icon name="close" />
              </button>
            </div>
          </div>
          <div ref={contentRef} className={"panel-content" + (resizingDescription ? " resizing-description" : "")}
            style={descriptionSize === null ? undefined : { "--description-size": `${descriptionSize}fr`, "--details-size": `${100 - descriptionSize}fr` } as CSSProperties}>
            <div className="panel-details">
              {task.archived && <span className="muted small">{t("Task is archived")}</span>}
              <div className="task-metadata">
                <span className="task-code">{taskCode}</span>
                <span className="muted">{t("Updated:")} {task.updatedAt ? <time dateTime={new Date(task.updatedAt).toISOString()}>{new Date(task.updatedAt).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}</time> : t("unknown")}</span>
              </div>
              <textarea
                ref={titleRef}
                className="panel-title"
                rows={1}
                value={title}
                maxLength={titleMaxLength}
                placeholder={t("Task title")}
                onChange={(e) => onTitleChange(e.target.value)}
                onBlur={commitTitle}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    e.currentTarget.blur();
                  }
                }}
              />

              <div className="agent-assignment">
                <label htmlFor="task-assignee">{t("Assignee")}</label>
                <select id="task-assignee" value={task.assigneeId ?? ""} disabled={!!task.claim} onChange={(e) => onChange({ assigneeId: e.target.value })}>
                  <option value="">{t("Unassigned")}</option>
                  {participants.map((p) => <option key={p.id} value={p.id}>{p.name}{p.kind === "agent" ? t(" · agent") : ""}</option>)}
                </select>
              </div>
              {agent && task.number != null && !task.archived && column !== "done" && !task.claim && !task.readyForReview && (
                <div className="agent-session">
                  <button type="button" className="link-btn" disabled={copyState === "busy"}
                    aria-live="polite" onClick={copyPrompt}>
                    {copyState === "copied" ? t("Prompt copied") : t("Copy prompt for {agent}", { agent: agent.name })}
                  </button>
                </div>
              )}
              {task.claim && <div className="agent-session">
                <span className="muted">{t("Session: {session}", { session: task.claim.sessionId })}</span>
                <button className="link-btn" onClick={() => { flush(); setReleaseConfirm(true); }}>{t("Release task")}</button>
              </div>}
              {task.readyForReview && <div className="agent-review" role="status">{t("Ready for review — move the task to Done after reviewing it.")}</div>}
              {task.question && <div className="agent-question"><strong>{t("Needs an answer")}</strong><p>{task.question}</p></div>}
              <LabelPicker
                labels={labels}
                selected={task.labels ?? []}
                onToggle={(id) => {
                  const current = task.labels ?? [];
                  onSetLabels(current.includes(id) ? current.filter((l) => l !== id) : [...current, id]);
                }}
                onCreate={onCreateLabel}
              />

              {(task.reports?.length ?? 0) > 0 && <details className="agent-reports" open>
                <summary>{t("Work reports · {count}", { count: task.reports!.length })}</summary>
                <div className="agent-report-list">{[...task.reports!].reverse().map((report, index) => (
                  <article key={report.createdAt + ":" + index}>
                    <header className="muted small">{participants.find((p) => p.id === report.authorId)?.name ?? report.authorId} · {new Date(report.createdAt).toLocaleString(locale)} · {report.sessionId}</header>
                    <div className="markdown" onClick={(e) => handleMarkdownClick(e, setError)} onAuxClick={(e) => handleMarkdownClick(e, setError)} dangerouslySetInnerHTML={{ __html: renderMarkdown(report.text, projectDir) }} />
                  </article>
                ))}</div>
              </details>}
            </div>
            <div ref={resizeHandleRef} className="panel-description-resizer" role="separator" tabIndex={0}
              aria-label={t("Description area size")} aria-orientation="horizontal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={measuredDescriptionSize}
              title={t("Drag to resize description. Double-click to reset.")}
              onDoubleClick={() => setDescriptionSize(null)}
              onPointerDown={(e) => {
                if (e.button !== 0 || !contentRef.current || !descriptionPaneRef.current) return;
                e.preventDefault();
                const available = contentRef.current.clientHeight - e.currentTarget.offsetHeight;
                if (available <= 0) return;
                resizeStart.current = { pointerId: e.pointerId, y: e.clientY, height: descriptionPaneRef.current.offsetHeight, available };
                e.currentTarget.setPointerCapture(e.pointerId);
                setResizingDescription(true);
              }}
              onPointerMove={(e) => {
                const start = resizeStart.current;
                if (!start || start.pointerId !== e.pointerId) return;
                setDescriptionSize(Math.max(0, Math.min(100, (start.height + start.y - e.clientY) / start.available * 100)));
              }}
              onPointerUp={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); }}
              onPointerCancel={() => { resizeStart.current = null; setResizingDescription(false); }}
              onLostPointerCapture={() => { resizeStart.current = null; setResizingDescription(false); }}
              onKeyDown={(e) => {
                let next: number;
                if (e.key === "ArrowUp") next = measuredDescriptionSize + 5;
                else if (e.key === "ArrowDown") next = measuredDescriptionSize - 5;
                else if (e.key === "Home") next = 0;
                else if (e.key === "End") next = 100;
                else if (e.key === "Enter") { e.preventDefault(); setDescriptionSize(null); return; }
                else return;
                e.preventDefault();
                setDescriptionSize(Math.max(0, Math.min(100, next)));
              }} />
            <div ref={descriptionPaneRef} className="panel-description">
              <div className="panel-section-header">
                <span className="muted">{t("Description")}</span>
                {(description || editing) && (
                  <button className="link-btn" onClick={() => {
                    if (editing) {
                      flush();
                      onClose();
                    } else {
                      setEditing(true);
                    }
                  }}>
                    {editing ? t("Done") : t("Edit")}
                  </button>
                )}
              </div>

              {error && (
                <div className="error-bar panel-error">
                  <span>{error}</span>
                  <button className="icon-btn" title={t("Close")} onClick={() => setError(null)}>
                    <Icon name="close" />
                  </button>
                </div>
              )}

              <div className="panel-body">
                {editing ? (
                  <div className="panel-editor">
                    <MarkdownEditor key={descriptionVersion} initialText={description} onChange={onDescriptionChange} onSave={flush} />
                  </div>
                ) : description.trim() ? (
                  <article
                    className="markdown panel-preview"
                    title={t("Double-click to edit")}
                    onClick={(e) => handleMarkdownClick(e, setError)}
                    onAuxClick={(e) => handleMarkdownClick(e, setError)}
                    onDoubleClick={() => setEditing(true)}
                    dangerouslySetInnerHTML={{ __html: html }}
                  />
                ) : (
                  <button className="panel-empty" onClick={() => setEditing(true)}>
                    {t("Add description…")}</button>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Keep the dialog outside the panel backdrop so clicking its overlay does not close the panel. */}
      {releaseConfirm && <ConfirmDialog title={t("Release task?")} confirmLabel={t("Release")}
        onCancel={() => setReleaseConfirm(false)} onConfirm={() => { void onRelease().then(() => setReleaseConfirm(false), (e) => { setError(String(e)); setReleaseConfirm(false); }); }}>
        <p>{t("The current session will no longer be able to submit reports. Existing reports will be kept.")}</p>
      </ConfirmDialog>}
      {confirmDelete && (
        <ConfirmDialog
          title={t("Delete task?")}
          confirmLabel={t("Delete")}
          danger
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false);
            // Undo must restore the content currently shown in the panel.
            flush();
            onDelete();
          }}
        >
          <p>{t("Task “{name}” will be deleted. You can undo the deletion from the notification.", { name: task.title })}</p>
        </ConfirmDialog>
      )}
    </>
  );
}
