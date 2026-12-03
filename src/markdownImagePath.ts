/** Build filesystem paths without losing a Windows drive/UNC share or a POSIX root. */
export function resolveMarkdownImagePath(baseDir: string, url: string): string | null {
  if (!url || url.startsWith("//") || (/^[a-z][a-z0-9+.-]*:/i.test(url) && !/^[a-z]:[\\/]/i.test(url))) return null;

  // Remove URL-only suffixes before decoding, so %23 is still part of the filename.
  const path = url.split(/[?#]/, 1)[0];
  if (!path) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    decoded = path;
  }
  if (/[\u0000-\u001f]/.test(decoded)) return null;

  // Rust canonicalize returns extended-length paths for linked files on Windows.
  function normalizeWindowsNamespace(value: string): string {
    if (/^\\\\\?\\UNC\\/i.test(value)) return "\\\\" + value.slice(8);
    if (/^\\\\\?\\[a-z]:\\/i.test(value)) return value.slice(4);
    return value;
  }

  const base = normalizeWindowsNamespace(baseDir);
  const target = normalizeWindowsNamespace(decoded);
  const drive = /^[a-z]:[\\/]/i;
  const unc = /^\\\\([^\\/]+)[\\/]([^\\/]+)(?:[\\/]|$)/;
  const windows = drive.test(target) || unc.test(target) || drive.test(base) || unc.test(base);
  if (!windows && !base.startsWith("/") && !target.startsWith("/")) return null;

  if (windows) {
    // Don't interpret unsupported Windows namespaces or drive-relative names as files.
    if (/^\\\\[?.]\\/.test(target) || /^[a-z]:(?![\\/])/i.test(target) || /^\\\\[?.]\\/.test(base)) return null;
    const absolute = drive.test(target) || unc.test(target);
    const input = absolute ? target : base;
    const share = unc.exec(input);
    const root = share ? "\\\\" + share[1] + "\\" + share[2] : drive.test(input) ? input.slice(0, 2) : null;
    if (!root || (!absolute && /^[\\/]/.test(target))) return null;
    const rest = input.slice(share ? share[0].length : 2);
    return root + "\\" + normalizeParts(absolute ? rest : rest + "\\" + target, /[\\/]+/).join("\\");
  }

  return "/" + normalizeParts(target.startsWith("/") ? target : base + "/" + target, /\/+/).join("/");
}

function normalizeParts(value: string, separator: RegExp): string[] {
  const parts: string[] = [];
  for (const part of value.split(separator)) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts;
}
