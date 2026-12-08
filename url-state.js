export function replaceQuery(values) {
  const url = new URL(window.location.href);

  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) {
      url.searchParams.delete(key);
    } else {
      url.searchParams.set(key, value);
    }
  }

  if (url.href !== window.location.href) {
    window.history.replaceState(window.history.state, "", url);
  }
}

export function readNumber(value) {
  if (value == null || value.trim() === "") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}
