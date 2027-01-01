import { AppState, Linking, NativeEventEmitter, Platform } from 'react-native';
import Native, { type NativeLink } from './NativeCodelloy';
import { version } from './version';

/** `exact`: the link that the user opened. `signal`: an estimated link, which can be wrong. */
export type MatchType = 'exact' | 'signal';
export type Confidence = 'low' | 'medium' | 'high';
/** The `code` of the error when `match` fails. */
export type CodelloyErrorCode = 'NOT_CONFIGURED' | 'NETWORK' | 'SERVER';

/** A link that the SDK delivers to `onLink`. */
export interface CodelloyLink {
  /** A random id of this link. */
  id: string;
  /** The deep link of the app, for example `shop://product/42`. */
  url: string;
  /** The Codelloy link that the user opened. */
  shortUrl: string;
  /** `true` for the link of the first launch after the install, `false` for a direct open. */
  isDeferred: boolean;
  matchType: MatchType;
  confidence: Confidence;
}

export interface CodelloyOptions {
  /** The SDK key: `pk_live_...` or `pk_test_...`. */
  key: string;
  /** iOS: let the SDK read the clipboard one time, at the first launch. iOS can show a paste prompt. No effect on Android. Default `true`. */
  clipboard?: boolean;
  /**
   * iOS: let the first launch get an estimated link (`matchType` `signal`). With `false`, exact links only, and the
   * SDK sends less device data. No effect on Android. Default `true`.
   */
  signalMatching?: boolean;
  /** Run the first-launch match at `init`. With `false`, the SDK reads and sends nothing until `match`. Default `true`. */
  autoMatch?: boolean;
  /** `'medium'` also delivers `signal` links with medium confidence. On Android every link is `exact`. Default `'high'`. */
  minConfidence?: 'high' | 'medium';
  /** Write SDK lines to the native log. Default `false`. */
  debug?: boolean;
  /** The SDK server. Set it only for a local backend. */
  baseUrl?: string;
}

const EVENT = 'CodelloyLink';
const emitter = new NativeEventEmitter(Native);
const listeners = new Set<(link: CodelloyLink) => void>();
// The ids of the delivered links. The core can give a link from getPendingLink and again as an event.
const delivered = new Set<string>();
let subscription: { remove(): void } | undefined;
let initialized = false;
// True when the core takes links: from init with autoMatch, else from the first match.
let readsInitialUrl = false;
// The URLs of url events before that. The core refuses each link until then.
const waitingUrls: string[] = [];
// The URLs that went to handleLink, and whether the core accepted each. getInitialURL gives the same URL again while the JavaScript runtime lives.
const handledUrls = new Map<string, boolean>();
// True when the core knows that the link search of this app open is done.
let searchDone = false;
// iOS can give the link of a cold start just after the app is active. With a wrapper, the core does not wait for it, so
// the wait is here, as long as in the core. Android gives the link before the app is active.
const COLD_START_LINK_WAIT_MS = 1000;
let waitsForLink = Platform.OS === 'ios';
let linkWait: ReturnType<typeof setTimeout> | undefined;

function deliver(link: NativeLink | null) {
  if (!link || delivered.has(link.id)) return;
  delivered.add(link.id);
  for (const listener of listeners) listener(link as CodelloyLink);
}

function endLinkSearch() {
  if (linkWait) clearTimeout(linkWait);
  linkWait = undefined;
  waitsForLink = false;
  searchDone = true;
  Native.linkSearchDone();
}

function linkAccepted() {
  waitsForLink = false;
  if (linkWait) endLinkSearch();
}

function handleUrl(url: string) {
  const accepted = Native.handleLink(url);
  handledUrls.set(url, accepted);
  if (accepted) linkAccepted();
  return accepted;
}

function readInitialUrl() {
  readsInitialUrl = true;
  for (const url of waitingUrls.splice(0)) handleUrl(url);
  let initialUrl: string | null = null;
  void Linking.getInitialURL()
    .then((url) => {
      initialUrl = url;
    })
    // The app did not ask for this read, so a failed read is not its error.
    .catch(() => undefined)
    // After getInitialURL, so that React Native listens for the next URL when the native side stops keeping them.
    .then(() => Native.takeEarlyUrl())
    // A failed read must not stop the end of the link search.
    .catch(() => null)
    .then((earlyUrl) => {
      // An early URL is newer than the initial URL. Only the newest opens a screen, unless the core rejects it.
      let newestAccepted = false;
      if (earlyUrl && earlyUrl !== initialUrl)
        newestAccepted = handledUrls.get(earlyUrl) ?? handleUrl(earlyUrl);
      if (initialUrl && !handledUrls.has(initialUrl)) {
        handledUrls.set(initialUrl, true);
        // shortcut: the record of a dropped initial URL dies with the JavaScript runtime, so a reload delivers it.
        // Upgrade when the native side can record it. The native side does record a delivered one: Android gives the
        // core the intent of the activity, and iOS keeps the launch URL of the process.
        if (!newestAccepted && Native.handleInitialLink(initialUrl))
          linkAccepted();
      }
      // A process that starts in the background is not an app open. The next active state searches again.
      if (searchDone || linkWait || AppState.currentState !== 'active') return;
      if (waitsForLink)
        linkWait = setTimeout(endLinkSearch, COLD_START_LINK_WAIT_MS);
      else endLinkSearch();
    });
}

/**
 * Starts the SDK. Call it one time at launch. The SDK gets each link of React Native `Linking` by itself.
 */
export function init(options: CodelloyOptions): void {
  const autoMatch = options.autoMatch ?? true;
  Native.configure(
    options.key,
    options.clipboard ?? true,
    options.signalMatching ?? true,
    autoMatch,
    options.minConfidence ?? 'high',
    options.debug ?? false,
    options.baseUrl ?? null,
    `react-native/${version}`
  );
  if (initialized) return;
  initialized = true;
  Linking.addEventListener('url', ({ url }) => {
    if (readsInitialUrl) handleUrl(url);
    else waitingUrls.push(url);
  });
  // Android 11 and lower: Back ends the activity but not the runtime. A link then starts a new activity, and React
  // Native sends no url event for it. Only getInitialURL gives that link.
  AppState.addEventListener('change', (state) => {
    if (state === 'background') {
      // This open counts, and it can be the last one of the day.
      if (linkWait) endLinkSearch();
      searchDone = false;
    }
    if (state === 'active' && readsInitialUrl) readInitialUrl();
  });
  // With autoMatch false, the core refuses each link until match, and the app is not at its cold start then.
  if (autoMatch) readInitialUrl();
  else waitsForLink = false;
}

/**
 * Runs the first-launch match, and starts the SDK if it did not start. Call it after consent when `autoMatch` is
 * `false`. Gives the delivered link or `null`. `onLink` gets the same link, so route the app only there.
 */
export async function match(): Promise<CodelloyLink | null> {
  try {
    // iOS resolves no link as undefined.
    return ((await Native.match()) ?? null) as CodelloyLink | null;
  } finally {
    if (initialized) readInitialUrl();
  }
}

/**
 * Adds a listener that gets each link one time: the deferred link of the first launch and each direct open.
 * A link that arrived before the first listener goes to that listener, also before `onLink` returns. Returns a
 * function that removes the listener. Keep one listener for the life of the app: a link that arrives while the last
 * listener is being removed can be lost.
 */
export function onLink(listener: (link: CodelloyLink) => void): () => void {
  listeners.add(listener);
  if (!subscription) {
    subscription = emitter.addListener(EVENT, deliver);
    deliver(Native.getPendingLink());
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && subscription) {
      // The core keeps the next link as pending until a new listener.
      subscription.remove();
      subscription = undefined;
    }
  };
}

/**
 * Gives a URL to the SDK. The SDK already gets each URL of React Native `Linking`, so do not give it such a URL: each
 * call resolves the link again. Returns `true` when the URL is on a link domain of the organisation, and the link then
 * goes to `onLink`.
 */
export function handleLink(url: string): boolean {
  return Native.handleLink(url);
}

/** The random id of this install. `null` on Android before `init`. */
export function installId(): string | null {
  return Native.installId();
}

/** Deletes the install state, so the next match runs as on a fresh install. Works only with a `pk_test_` key. */
export function resetForTesting(): boolean {
  return Native.resetForTesting();
}
