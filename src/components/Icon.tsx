import type { SVGProps } from "react";
type Name = "close" | "trash" | "more" | "plus" | "back" | "archive" | "restore" | "link" | "users" | "folder" | "edit" | "check" | "chevron" | "chevrons-right" | "chevrons-left" | "search" | "grip";
const paths: Record<Name, string> = {
  close: "M6 6l12 12M6 18 18 6",
  check: "m5 12 4 4L19 6",
  chevron: "m9 5 7 7-7 7",
  "chevrons-right": "M5 6l6 6-6 6M12 6l6 6-6 6",
  "chevrons-left": "M19 6l-6 6 6 6M12 6l-6 6 6 6",
  search: "M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  trash: "M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  grip: "M8 6h1M15 6h1M8 12h1M15 12h1M8 18h1M15 18h1",
  plus: "M12 5v14M5 12h14",
  archive: "M3 3h18v5H3zM5 8v13h14V8M10 12h4",
  restore: "M3 10h5V5M3 10a9 9 0 1 1 1 9",
  link: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
  back: "M19 12H5M12 5l-7 7 7 7",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  folder: "M3 9V5a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v2M3 9h18l-2 11H5L3 9z",
  edit: "m16 3 5 5M4 15 16 3l5 5L9 20l-6 1 1-6z",
};
export default function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: Name }) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d={paths[name]} /></svg>;
}
