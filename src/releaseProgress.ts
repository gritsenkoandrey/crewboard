import type { Board, ColumnId } from "./types";

export function countReleaseTasks(board: Pick<Board, ColumnId>, releaseId: string | null): Record<ColumnId, number> {
  const count = (column: ColumnId) =>
    board[column].filter((task) => !task.archived && (task.releaseId ?? null) === releaseId).length;

  return { todo: count("todo"), inProgress: count("inProgress"), done: count("done") };
}
