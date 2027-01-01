/// <reference types="node" />
import { readFileSync } from 'fs';
import { join } from 'path';
import { expo } from '../../example-expo/app.json';
import { redirectSystemPath } from '../../example-expo/app/+native-intent';

const read = (file: string, app = 'example') =>
  readFileSync(join(__dirname, '../..', app, file), 'utf8');

// The docs copy their samples from these files, so each part of the app setup must stay in the example.
describe('the example app', () => {
  it.each([
    ['index.js', 'Codelloy.init({ key: CODELLOY_KEY, debug: __DEV__ });'],
    ['src/App.tsx', "url?.startsWith('codelloyexample://')"],
    [
      'ios/CodelloyExample/CodelloyExample.entitlements',
      '<string>applinks:$(EXAMPLE_LINK_DOMAIN)</string>',
    ],
    [
      'ios/CodelloyExample/AppDelegate.swift',
      'RCTLinkingManager.application(app, open: url, options: options)',
    ],
    [
      'ios/CodelloyExample/AppDelegate.swift',
      'RCTLinkingManager.application(application, continue: userActivity, restorationHandler: restorationHandler)',
    ],
    ['ios/CodelloyExample/Info.plist', '<string>codelloyexample</string>'],
    [
      'android/app/src/main/AndroidManifest.xml',
      '<intent-filter android:autoVerify="true">',
    ],
    [
      'android/app/src/main/AndroidManifest.xml',
      '<data android:scheme="https" android:host="${linkDomain}" />',
    ],
    [
      'android/app/src/main/AndroidManifest.xml',
      '<data android:scheme="codelloyexample" />',
    ],
  ])('%s has %s', (file, text) => {
    expect(read(file)).toContain(text);
  });

  it('signs both iOS configurations with the entitlement and a placeholder domain', () => {
    const project = read('ios/CodelloyExample.xcodeproj/project.pbxproj');

    expect(project.match(/CODE_SIGN_ENTITLEMENTS = /g)).toHaveLength(2);
    expect(
      project.match(/EXAMPLE_LINK_DOMAIN = links\.example\.com;/g)
    ).toHaveLength(2);
  });
});

describe('the Expo example app', () => {
  it('starts the SDK in the entry file', () => {
    expect(read('index.js', 'example-expo')).toContain(
      'Codelloy.init({ key: CODELLOY_KEY, debug: __DEV__ });'
    );
  });

  it('has its own scheme and the link domain in app.json', () => {
    expect(expo.scheme).toBe('codelloyexpo');
    expect(expo.ios.associatedDomains).toEqual(['applinks:links.example.com']);
    expect(expo.android.intentFilters).toEqual([
      {
        action: 'VIEW',
        autoVerify: true,
        data: [{ scheme: 'https', host: 'links.example.com' }],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ]);
  });

  // On iOS 26, the header of Expo Router is transparent by default and covers the top of the screen.
  it.each([
    ['app/index.tsx', 'contentInsetAdjustmentBehavior="automatic"'],
    ['app/product/[id].tsx', 'headerTransparent: false'],
  ])('keeps the text of %s below the iOS header', (file, text) => {
    expect(read(file, 'example-expo')).toContain(text);
  });

  it.each([
    'https://links.example.com/abc',
    'https://links.example.com',
    'https://links.example.com?x=1',
    'https://Links.Example.com/abc',
    'https://links.example.com:8443/abc',
  ])('keeps %s away from Expo Router', (path) => {
    expect(redirectSystemPath({ path, initial: true })).toBe('/');
    expect(redirectSystemPath({ path, initial: false })).toBeNull();
  });

  it.each([
    'codelloyexpo://product/42',
    'https://links.example.com.evil.test/abc',
  ])('leaves %s to Expo Router', (path) => {
    expect(redirectSystemPath({ path, initial: true })).toBe(path);
    expect(redirectSystemPath({ path, initial: false })).toBe(path);
  });
});
