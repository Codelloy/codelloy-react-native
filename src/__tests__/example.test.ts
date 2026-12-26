/// <reference types="node" />
import { readFileSync } from 'fs';
import { join } from 'path';

const read = (file: string) =>
  readFileSync(join(__dirname, '../../example', file), 'utf8');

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
