// Every internal link goes through here so a sub-path deploy (BASE_PATH) works.
const BASE = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');

export function url(...parts) {
  const path = parts.filter(Boolean).map((p) => String(p).replace(/^\/+|\/+$/g, '')).join('/');
  return BASE + (path ? path + '/' : '');
}

export function asset(path) {
  return BASE + String(path).replace(/^\/+/, '');
}

/** Same page in another language: swap the first path segment. */
export function switchLang(pathname, to) {
  const rest = pathname.slice(BASE.length).split('/').filter(Boolean).slice(1);
  return url(to, ...rest);
}
