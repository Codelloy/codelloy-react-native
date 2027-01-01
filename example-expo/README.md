# Expo example app

An app on Expo SDK 58 with Expo Router. It installs `@codelloy/react-native` from npm, as a customer app does. The package has native code, so it runs in a development build and not in Expo Go. It needs no config plugin.

Building for iOS needs Xcode 26.4 or later. Android needs JDK 17 and the Android SDK.

## 1. Install

`npm install` in `example-expo/`. Before the first release, use [Unreleased code](#unreleased-code) for this step. The install makes `codelloy.local.ts` from `codelloy.local.example.ts`. Git ignores it.

`react-dom`, `react-native-gesture-handler`, `react-native-reanimated` and `react-native-worklets` are in `package.json` only because Expo Router asks for them: without a version there, npm installs the newest one, which can break the build. To see the versions for your Expo SDK, run `npx expo install --check`.

## 2. Set the key and the link domain

- Put your test key in `codelloy.local.ts`. `index.js` starts the SDK with it. For a local backend, use the lines at the end of that file, with the `baseUrl` `http://localhost:8080/link` on the iOS simulator or `http://10.0.2.2:8080/link` on the Android emulator.
- Set your link domain in place of `links.example.com` in `app.json` (`ios.associatedDomains` and `android.intentFilters`) and in `app/+native-intent.tsx`. That file keeps the links of the domain away from Expo Router, because `onLink` gets them.
- To test links on your link domain, also set your own `ios.bundleIdentifier` and `android.package` in `app.json`, the ones of your app on the Manage Apps page.

## 3. Build

```sh
npx expo run:ios
npx expo run:android
```

The first run makes `ios/` and `android/` from `app.json`. Git ignores them. After a change in `app.json`, run `npx expo prebuild --clean`, which makes them again and removes each edit in them.

The app has Associated Domains, so `npx expo run:ios` signs also the simulator build. It needs an Apple Development certificate in your keychain.

## 4. Test the links

The first screen shows the install id and each link that `onLink` delivers. A URL of the scheme `codelloyexpo` opens its route through Expo Router, here the product screen:

```sh
xcrun simctl openurl booted codelloyexpo://product/42                              # iOS simulator
adb shell am start -a android.intent.action.VIEW -d codelloyexpo://product/42    # Android
```

A link on your link domain shows on the first screen and opens no route:

```sh
xcrun simctl openurl booted https://links.example.com/your-short-code
adb shell am start -a android.intent.action.VIEW -d https://links.example.com/your-short-code
```

**The link of the first launch on Android.** A local build does not come from Google Play. To test it with a `pk_test_` key, run `npx expo prebuild`, add this line in `<application>` of `android/app/src/main/AndroidManifest.xml`, and build again:

```xml
<meta-data android:name="com.codelloy.testReferrer" android:value="<value of your test link>" />
```

In the value, write each `&` as `&amp;`.

## Unreleased code

To run the app on the code of this checkout, make the package file in the root of the repo as in [Unreleased code](../README.md#unreleased-code) of the main README, up to `npm pack`. Then, in place of step 1:

```sh
cd example-expo
npm install --no-save ../codelloy-react-native-*.tgz && npm run postinstall
```

- iOS: no setting is necessary.
- Android: no setting is necessary for a released native SDK. For a native SDK in Maven Local, run `npx expo prebuild`, then add this at the end of `android/build.gradle`:

```groovy
allprojects { repositories { mavenLocal { content { includeGroup "com.codelloy" } } } }
```
