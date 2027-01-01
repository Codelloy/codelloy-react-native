// The same domain as in app.json.
const LINK_DOMAIN = 'links.example.com';

// Expo Router opens each incoming URL as a route. The links of your link domain go to onLink, so they open no route here.
export function redirectSystemPath({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}) {
  // The host ends at the first /, ?, # or :. Host names are not case sensitive.
  const host = /^https:\/\/([^/?#:]*)/i.exec(path)?.[1];
  if (host?.toLowerCase() === LINK_DOMAIN) {
    // At the app start, the router needs a first screen. Later, null keeps the current screen.
    return initial ? '/' : null;
  }
  return path;
}
