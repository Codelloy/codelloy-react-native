# @codelloy/react-native

React Native SDK for Codelloy deep links and deferred deep linking. Documentation: https://codelloy.com/docs/sdks

- React Native 0.74 or later, on the new and the old architecture.
- iOS 15.0 or later.
- Android: the package builds with `minSdkVersion` 24. The SDK sends requests on Android 7.1 (API 25) or later, because older versions do not trust the certificate of the server.

## Install

```sh
npm install @codelloy/react-native
cd ios && pod install
```

The package links itself. The SDK adds no code to the AppDelegate or the MainActivity, and needs no Expo config plugin. It gets links through React Native `Linking` (see [Links that open the app](#links-that-open-the-app)).

## Setup

```ts
import * as Codelloy from '@codelloy/react-native';

// One time at launch, for example in index.js.
Codelloy.init({ key: '<your pk_live_ or pk_test_ key>' });

// Route the app here. (Direct opens of your own scheme are the exception: see "Links that open the app".) link.url is the deep link, for example shop://product/42.
const remove = Codelloy.onLink((link) => {
  console.log(link.url, link.isDeferred, link.matchType, link.confidence);
});
```

`onLink` gets the deferred link of the first launch after the install, and each link that opens the app. A link that arrives before the first listener goes to that listener, also before `onLink` returns. Each link goes to the listeners one time. The function that `onLink` returns removes the listener. Keep one listener for the life of the app: a link that arrives while the last listener is being removed can be lost.

The SDK reads each URL of React Native `Linking` by itself. `handleLink(url)` returns `true` for a URL on a link domain of your organisation. For each other URL it returns `false`, and the app handles the URL itself. Do not give `handleLink` a URL of React Native `Linking`: the SDK already has it, and each call resolves the link again.

| `init` option    | Default         | Effect                                                                                                                                                             |
| ---------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `key`            |                 | Your SDK key.                                                                                                                                                      |
| `clipboard`      | `true`          | iOS: lets the SDK read the clipboard one time, at the first launch. iOS can show a paste prompt. No effect on Android.                                             |
| `signalMatching` | `true`          | iOS: lets the first launch get an estimated link (`matchType` `signal`). With `false`, exact links only, and the SDK sends less device data. No effect on Android. |
| `autoMatch`      | `true`          | With `false`, the SDK reads and sends nothing until the app calls `match()`, for example after consent.                                                            |
| `minConfidence`  | `'high'`        | `'medium'` also delivers `signal` links with medium confidence. On Android every link is `exact`.                                                                  |
| `debug`          | `false`         | Writes SDK lines to the Xcode console and to Logcat.                                                                                                               |
| `baseUrl`        | Codelloy server | Set it only for a local backend.                                                                                                                                   |

`installId()` gives the id of this install, or `null` on Android before `init`. `resetForTesting()` deletes the install state, so the next `match()` runs as on a fresh install. It works only with a `pk_test_` key.

## Requests at each app open

Each time the app comes to the foreground, the SDK first looks for the link that opened it. Then it sends only the requests that are due:

- **With a Codelloy link:** one request, which gets the link. It also does the work of the usage ping and of the refresh of the settings.
- **Without a link:** the refresh of the settings and the usage ping go out when they are due. On iOS, the first open after the app starts waits up to 1 second for a link that comes late.

The first launch after the install also sends the match request. A process that starts in the background, for example for a push message, sends no usage ping. With `autoMatch: false`, nothing goes out before `match()`. Your app has nothing to do for this: call `init` at launch, as in [Setup](#setup).

## Links that open the app

The SDK does not change your native projects. For links on your custom link domain, for example `links.example.com`, the app needs:

**iOS, Universal Links.** The Associated Domains capability with this entitlement:

```xml
<key>com.apple.developer.associated-domains</key>
<array>
  <string>applinks:links.example.com</string>
</array>
```

React Native `Linking` gets a link that arrives while the app runs only through `RCTLinkingManager`. This is the standard setup of React Native `Linking`. See https://reactnative.dev/docs/linking. The same calls deliver the links of your custom URL scheme to `Linking`.

If your app has a `SceneDelegate`, iOS gives the links to it and not to the AppDelegate. The React Native 0.89 template has these calls already, and `RCTLinkingManager` has the scene methods only from 0.89: before that, the template has no `SceneDelegate`, so use the AppDelegate calls below. If you added a `SceneDelegate` to an app on an older version, iOS no longer calls the AppDelegate methods: call them from the scene methods, for example `RCTLinkingManager.application(UIApplication.shared, open: URLContexts.first!.url, options: [:])` and `RCTLinkingManager.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })`. If your `SceneDelegate` does not have them, add them, and keep `connectionOptions` in your `startReactNative` call, as the template does, so that a link that launches the app reaches `Linking`:

```swift
import React

func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
  RCTLinkingManager.scene(scene, openURLContexts: URLContexts)
}

func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
  RCTLinkingManager.scene(scene, continue: userActivity)
}
```

If your app has no `SceneDelegate`, add them to the AppDelegate, in Swift:

```swift
import React

func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
  RCTLinkingManager.application(app, open: url, options: options)
}

func application(_ application: UIApplication, continue userActivity: NSUserActivity,
                 restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
  RCTLinkingManager.application(application, continue: userActivity, restorationHandler: restorationHandler)
}
```

**Your own URL scheme.** Register the scheme in `Info.plist` (`CFBundleURLTypes`, see https://codelloy.com/docs/sdks/ios#custom-url-scheme) and on the activity in `AndroidManifest.xml` (see https://codelloy.com/docs/sdks/android#custom-url-scheme). When your app is installed, a link on the shared Codelloy host opens it through your scheme, for example `shop://product/42`. `onLink` does not get that URL, so open it with `Linking`, for example in your root component:

```tsx
import { useEffect } from 'react';
import { Linking } from 'react-native';

useEffect(() => {
  const open = (url?: string | null) => {
    if (url?.startsWith('shop://')) router.open(url);
  };
  Linking.getInitialURL().then(open);
  const subscription = Linking.addEventListener('url', ({ url }) => open(url));
  return () => subscription.remove();
}, []);
```

**Android, App Links.** An intent filter with `autoVerify` on the activity of React Native, in `AndroidManifest.xml`:

```xml
<intent-filter android:autoVerify="true">
  <action android:name="android.intent.action.VIEW" />
  <category android:name="android.intent.category.DEFAULT" />
  <category android:name="android.intent.category.BROWSABLE" />
  <data android:scheme="https" android:host="links.example.com" />
</intent-filter>
```

Add the bundle ID with the Team ID, and the package name with the SHA-256 fingerprints of the signing keys, to your app on the Manage Apps page. Codelloy then serves the `apple-app-site-association` and `assetlinks.json` files of your domain.

## Development

The native SDK binaries are not in git. The field `codelloyNative` in `package.json` pins the native SDK release: its `version`, and `sha256`, the SHA-256 of its iOS zip. The podspec, `android/build.gradle` and `scripts/fetch-native.sh` read the version only from this field. Until the first release, `sha256` is the placeholder (64 zeros), and CI skips the native builds.

- iOS: `scripts/fetch-native.sh` downloads `CodelloySDK-<version>.xcframework.zip` from the GitHub release `<version>` of `Codelloy/codelloy-ios`, checks its SHA-256 and unzips it into `ios/Frameworks/`. It stops on each error: the placeholder, a missing release, a network error or a wrong SHA-256. `npm pack` and `npm publish` run it first (`prepack`), so the npm package holds the XCFramework. `pod install` stops when `ios/Frameworks/` does not hold the pinned version.
- Android: Gradle gets `com.codelloy:codelloy-android:<version>` from Maven Central.

Before the first release, or for a native SDK change that is not released, `scripts/native-dev.sh` makes the binaries from a local checkout of the native SDK source. The checkout must have the pinned version:

```sh
CODELLOY_NATIVE_DIR=/path/to/native-sdk-source scripts/native-dev.sh        # ios and android
```

- iOS: the XCFramework goes to `ios/Frameworks/CodelloySDK.xcframework`.
- Android: `com.codelloy:codelloy-android` goes to Maven Local. The Gradle build of the app must read Maven Local for the group `com.codelloy`. `example/android/build.gradle` does it with `-Pcodelloy.mavenLocal=true`. Gradle needs JDK 17 or 21.

Checks:

```sh
npm install
npm run lint && npm run typecheck && npm test
scripts/lint-native.sh           # SwiftLint, clang-format and ktlint (macOS, Java on the PATH)
scripts/secret-scan.sh           # gitleaks
scripts/test-fetch-native.sh     # scripts/fetch-native.sh against fixture zips
scripts/compat-app.sh 0.74.7 old ios    # a temporary app on React Native 0.74, old architecture
scripts/compat-app.sh latest new android
```

### Example app

`example/` is an app on React Native 0.83 with the new architecture and static frameworks. It installs `@codelloy/react-native` from npm, as a customer app does.

1. `npm install` in `example/`. Before the first release, use [Unreleased code](#unreleased-code) for this step. The install makes `example/codelloy.local.ts` from `codelloy.local.example.ts`. Git ignores it. The app no longer reads the old `codelloy.local.json`: move your key from it.
2. Put your test key in `example/codelloy.local.ts`. `example/index.js` starts the SDK with it. For a local backend, use the lines for it at the end of `codelloy.local.ts`, with the `baseUrl` `http://localhost:8080/link` on the iOS simulator or `http://10.0.2.2:8080/link` on the Android emulator.
3. For links on your link domain, set the domain in place of `links.example.com`:
   - iOS: the build setting `EXAMPLE_LINK_DOMAIN` of the target, in Xcode. The entitlement reads it. On a device, also set your team and your bundle ID in Signing & Capabilities.
   - Android: `codelloy.linkDomain=<your link domain>` in `~/.gradle/gradle.properties`, or `-Pcodelloy.linkDomain=<your link domain>` on the Gradle command. The App Links intent filter reads it.
4. iOS: `cd example && bundle install && cd ios && bundle exec pod install`, then `npm run ios` in `example/`.
5. Android: `npm run android` in `example/`. A local build does not come from Google Play. To test the link of the first launch with a `pk_test_` key, add `-Pcodelloy.testReferrer=<value of your test link>` to the Gradle command, or put `codelloy.testReferrer` in `~/.gradle/gradle.properties`.

The app shows the install id, each link that `onLink` delivers, and the last link of its own URL scheme, `codelloyexample`. To open one:

```sh
xcrun simctl openurl booted codelloyexample://product/42                              # iOS simulator
adb shell am start -a android.intent.action.VIEW -d codelloyexample://product/42    # Android
```

#### Unreleased code

To run the example on the code of this checkout, install the package file of `npm pack` in place of step 1. `example/package.json` does not change:

```sh
npm install
CODELLOY_NATIVE_DIR=/path/to/native-sdk-source scripts/native-dev.sh    # the native binaries
npm run prepare    # builds lib/
npm pack --ignore-scripts    # prepare does not run here, and prepack would fetch the native binary
cd example
npm install --no-save ../codelloy-react-native-*.tgz && npm run postinstall
```

npm does not run `postinstall` by itself when it installs a file. It makes `codelloy.local.ts`. After a code change, do the steps from `npm run prepare` again, then `pod install` for iOS.

- iOS: the package file holds the XCFramework of `ios/Frameworks/`. No setting is necessary.
- Android: add `-Pcodelloy.mavenLocal=true` to the Gradle command, for example `npm run android -- --extra-params "-Pcodelloy.mavenLocal=true"`, or put `codelloy.mavenLocal=true` in `~/.gradle/gradle.properties`.

## Release

The operator makes each release after approval, in this order:

1. **Native SDK.** Release the native SDK version first: the GitHub release `<version>` of `Codelloy/codelloy-ios` with `CodelloySDK-<version>.xcframework.zip`, and `com.codelloy:codelloy-android:<version>` on Maven Central.
2. **Pin.** Set `codelloyNative.version` in `package.json` to that version, and `codelloyNative.sha256` to the SHA-256 of the zip. It is the `checksum` in `Package.swift` of `codelloy-ios`, and `shasum -a 256` of the zip gives the same value. Set the package version in `package.json`, in `src/version.ts` and as the `@codelloy/react-native` version in `example/package.json` (tests compare them). With the pin, CI builds the example and the compatibility apps on the released binaries. Merge the change into `master`.
3. **Dry run.** In GitHub Actions, run the workflow "Release" on `master` with `publish` off. It runs each check and the compatibility apps, packs the package, keeps the tarball as the artifact `npm-package` and builds the example on that tarball. It publishes nothing.
4. **Publish, after approval.** Run "Release" on `master` with `publish` on. The publish job waits for the approval of the environment `npm`. Then it publishes the tarball of its run to npm with provenance, and the run builds the example on the released version from npm. With `publish` on, a run on another branch fails.
5. **Example lock file.** Run `npm install` in `example/` and commit `example/package-lock.json`, which then holds the released version.
6. Optional: tag the release commit `v<version>`.

The workflows read secrets only from GitHub secrets:

| Secret                                                   | Use                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NPM_TOKEN`                                              | An npm access token that can publish to the scope `@codelloy`. The npm organisation `codelloy` must exist. Put the secret in the environment `npm` (Settings, Environments), not in the repository secrets. Add the operator as the required reviewer of that environment, and set its "Deployment branches and tags" to `master` only. Then only a run on `master` gets the token. |
| `SCAN_TEAM_ID` and the other `SCAN_` secrets of `ci.yml` | The real identifying values. The secret scan fails when the git history holds one of them, and names only the secret. It skips a secret that is not set.                                                                                                                                                                                                                            |

## License

MIT
