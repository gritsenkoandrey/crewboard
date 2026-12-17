import { translate as t } from "./i18n";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { Board, Project, Participant, Release, Task } from "./types";

export interface DataDirInfo {
  /** Path from settings, if a folder was previously selected. */
  path: string | null;
  /** A folder was selected but is currently unavailable. */
  missing: boolean;
}

export function agentPromptPaths(): Promise<[string | null, string]> {
  return invoke("agent_prompt_paths");
}

export function getDataDir(): Promise<DataDirInfo> {
  return invoke("get_data_dir");
}

export function setDataDir(path: string): Promise<DataDirInfo> {
  return invoke("set_data_dir", { path });
}

export function listProjects(): Promise<Project[]> {
  return invoke("list_projects");
}

export function moveProject(id: string, targetId: string, before: boolean): Promise<string[]> {
  return invoke("move_project", { id, targetId, before });
}

export function createProject(name: string): Promise<Project> {
  return invoke("create_project", { name });
}

export function renameProject(id: string, name: string): Promise<Project> {
  return invoke("rename_project", { id, name });
}

/** Moves the project folder to the Windows Recycle Bin. */
export function deleteProject(id: string): Promise<{ token: string }> {
  return invoke("delete_project", { id });
}

export function restoreDeletedProject(token: string): Promise<Project> {
  return invoke("restore_deleted_project", { token });
}

export interface DeletedTaskReceipt { token: string; number: number | null; board: Board }
export function deleteTask(id: string, task: Task): Promise<DeletedTaskReceipt> {
  return invoke("delete_task", { id, task });
}
export function restoreDeletedTask(id: string, token: string): Promise<Board> {
  return invoke("restore_deleted_task", { id, token });
}

export function getBoard(id: string): Promise<Board> {
  return invoke("get_board", { id });
}

export function saveBoard(id: string, board: Board, base: Board): Promise<Board> {
  return invoke("save_board", { id, board, base });
}

export function deleteRelease(id: string, release: Release, tasks: Task[]): Promise<Board> {
  return invoke("delete_release", { id, release, tasks });
}

export interface ProjectDocument { id: string; name: string; file: string; externalPath?: string }
export interface DocumentContent { text: string; dir: string; revision: string }
export function listDocuments(id: string): Promise<ProjectDocument[]> { return invoke("list_documents", { id }); }
export function createDocument(id: string, name: string): Promise<ProjectDocument[]> { return invoke("create_document", { id, name }); }
export function renameDocument(id: string, documentId: string, name: string): Promise<ProjectDocument[]> { return invoke("rename_document", { id, documentId, name }); }
export function reorderDocuments(id: string, documentIds: string[]): Promise<ProjectDocument[]> { return invoke("reorder_documents", { id, documentIds }); }
export function getDocument(id: string, documentId: string): Promise<DocumentContent> { return invoke("get_document", { id, documentId }); }
export function saveDocument(id: string, documentId: string, text: string, baseText: string): Promise<string> { return invoke("save_document", { id, documentId, text, baseText }); }
export function deleteDocument(id: string, documentId: string): Promise<ProjectDocument[]> { return invoke("delete_document", { id, documentId }); }

/** Copies an image into the project folder and sets it as the cover. */
export function setCover(id: string, source: string): Promise<Project> {
  return invoke("set_cover", { id, source });
}

export function removeCover(id: string): Promise<Project> {
  return invoke("remove_cover", { id });
}

/** Opens the cover image picker. Returns null if the user cancels. */
export async function pickImage(): Promise<string | null> {
  const result = await open({
    multiple: false,
    title: t("Project cover"),
    filters: [{ name: t("Images"), extensions: ["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif"] }],
  });
  return typeof result === "string" ? result : null;
}

/** Opens the system folder picker. Returns null if the user cancels. */
export async function pickFolder(defaultPath?: string): Promise<string | null> {
  const result = await open({ directory: true, multiple: false, defaultPath, title: t("Crewboard data folder") });
  return typeof result === "string" ? result : null;
}

export interface DocumentRevision { id: string; revision: string | null; error: string | null }
export function documentRevisions(id: string): Promise<DocumentRevision[]> { return invoke("document_revisions", { id }); }
export function linkDocument(id: string, source: string, documentId?: string): Promise<ProjectDocument[]> { return invoke("link_document", { id, source, documentId: documentId ?? null }); }
export function unlinkDocument(id: string, documentId: string): Promise<ProjectDocument[]> { return invoke("unlink_document", { id, documentId }); }
export async function pickMarkdown(): Promise<string | null> {
  const file = await open({ multiple: false, title: t("Connect Markdown file"), filters: [{ name: "Markdown", extensions: ["md"] }] });
  return typeof file === "string" ? file : null;
}

export function getParticipants(): Promise<Participant[]> { return invoke("get_participants"); }
export function createParticipant(name: string, kind: string): Promise<Participant[]> { return invoke("create_participant", { name, kind }); }
export function getSourceDir(id: string): Promise<string | null> { return invoke("get_source_dir", { id }); }
export function openSourceDir(id: string): Promise<void> { return invoke("open_source_dir", { id }); }
export function setSourceDir(id: string, path: string | null): Promise<string | null> { return invoke("set_source_dir", { id, path }); }
export function releaseTask(id: string, taskId: string): Promise<Board> { return invoke("release_task", { id, taskId }); }
