#!/bin/sh
# Makes a temporary React Native app, installs the packed wrapper, type-checks a file that calls each function and
# builds the app.
# Usage: scripts/compat-app.sh <react-native version|latest> <old|new> <ios|ios-spm|android> [folder]
# Run scripts/fetch-native.sh first for ios and ios-spm. Android gets the pinned release from Maven Central.
# ios is CocoaPods and needs Ruby with Bundler. ios-spm is the Swift Package Manager setup, the default of new
# apps from React Native 0.89. Android needs JDK 17.
set -eu
cd "$(dirname "$0")/.."

[ $# -ge 3 ] || {
    echo "Usage: scripts/compat-app.sh <react-native version|latest> <old|new> <ios|ios-spm|android> [folder]" >&2
    exit 1
}
version=$1 arch=$2 platform=$3
dir=${4:-$(mktemp -d)}
[ "$version" != latest ] || version=$(npm view react-native version)
case $arch in
    old) new_arch=false ;;
    new) new_arch=true ;;
    *) echo "The architecture is old or new." >&2 && exit 1 ;;
esac
# The CLI of React Native 0.74 is version 13.
case $version in
    0.74.*) cli=13.6.9 ;;
    *) cli=latest ;;
esac

mkdir -p "$dir"
# The files that npm publishes. --ignore-scripts skips prepack, so ios/Frameworks keeps its XCFramework. npm still runs
# prepare (the bob build of lib/) when it packs a folder.
npm pack --ignore-scripts --pack-destination "$dir" >/dev/null
tarball=$(ls "$dir"/codelloy-react-native-*.tgz)
cd "$dir"
rm -rf CompatApp
# Without --pm npm, the CLI can select Yarn with Plug'n'Play, and the template files are not copied.
npx --yes "@react-native-community/cli@$cli" init CompatApp --version "$version" --pm npm --skip-install \
    --skip-git-init --install-pods false
cd CompatApp
npm install --no-audit --no-fund "$tarball"

cat >Codelloy.ts <<'EOF'
import * as Codelloy from '@codelloy/react-native';

Codelloy.init({
  key: 'pk_test_x',
  clipboard: true,
  signalMatching: true,
  autoMatch: false,
  minConfidence: 'medium',
  debug: true,
  baseUrl: 'http://localhost:8080/link',
});
const remove: () => void = Codelloy.onLink((link: Codelloy.CodelloyLink) => {
  console.log(link.id, link.url, link.shortUrl, link.isDeferred, link.matchType, link.confidence);
});
remove();
void Codelloy.match().then((link: Codelloy.CodelloyLink | null) => link?.url);
const handled: boolean = Codelloy.handleLink('https://links.example.com/abc');
const id: string | null = Codelloy.installId();
const reset: boolean = Codelloy.resetForTesting();
console.log(handled, id, reset);
EOF
npx tsc --noEmit

if [ "$platform" = ios ]; then
    # The native SDK needs iOS 15.0. React Native 0.74 supports iOS 13.4.
    sed -i.bak 's/^platform :ios, min_ios_version_supported$/platform :ios, [min_ios_version_supported.to_f, 15.0].max.to_s/' \
        ios/Podfile
    # The app target needs it too.
    sed -i.bak 's/IPHONEOS_DEPLOYMENT_TARGET = 1[0-4]\.[0-9]*;/IPHONEOS_DEPLOYMENT_TARGET = 15.0;/' \
        ios/CompatApp.xcodeproj/project.pbxproj
    # sed exits 0 when nothing matches: fail here, not later in the build.
    if ! grep -q 'IPHONEOS_DEPLOYMENT_TARGET = ' ios/CompatApp.xcodeproj/project.pbxproj ||
        grep 'IPHONEOS_DEPLOYMENT_TARGET = ' ios/CompatApp.xcodeproj/project.pbxproj |
        grep -v -E ' = (1[5-9]|[2-9][0-9])(\.[0-9]+)*;'; then
        echo "The app target must be iOS 15.0 or higher." >&2
        exit 1
    fi
    # The Gemfile of React Native 0.74 allows json 2.10, which breaks its pod install (unknown keyword: quirks_mode).
    [ "$cli" != 13.6.9 ] || echo "gem 'json', '< 2.10'" >>Gemfile
    # Ruby 3.4 no longer ships kconv, which CocoaPods needs. It is in nkf. The Gemfile of React Native 0.74 lacks it.
    [ "$cli" != 13.6.9 ] || echo "gem 'nkf'" >>Gemfile
    bundle install --quiet
    if [ "$new_arch" = true ]; then flag=1; else flag=0; fi
    (cd ios && RCT_NEW_ARCH_ENABLED=$flag bundle exec pod install)
    xcodebuild -quiet -workspace ios/CompatApp.xcworkspace -scheme CompatApp -configuration Debug -sdk iphonesimulator \
        -destination 'generic/platform=iOS Simulator' -derivedDataPath ios/build CODE_SIGNING_ALLOWED=NO build
elif [ "$platform" = ios-spm ]; then
    [ "$new_arch" = true ] || { echo "ios-spm needs the new architecture." >&2 && exit 1; }
    # The command that the CLI runs for a new app.
    npx react-native spm add --deintegrate --yes
    xcodebuild -quiet -project ios/CompatApp.xcodeproj -scheme CompatApp -configuration Debug -sdk iphonesimulator \
        -destination 'generic/platform=iOS Simulator' -derivedDataPath ios/build/dd CODE_SIGNING_ALLOWED=NO build
    # A wrong declaration in the header for Swift Package Manager still builds. It fails only when the app calls it.
    declarations() {
        sed -n '/^@interface CodelloyImpl/,/^@end/p' "$1" | grep '^[-@]' | grep -v SWIFT_UNAVAILABLE |
            sed -e 's/ SWIFT_WARN_UNUSED_RESULT;/;/' -e 's/ OBJC_DESIGNATED_INITIALIZER;/;/' | sort -u
    }
    header=CodelloyReactNative-Swift.h
    declarations "ios/build/dd/Build/Intermediates.noindex/GeneratedModuleMaps-iphonesimulator/$header" >generated.txt
    declarations "node_modules/@codelloy/react-native/ios/spm/$header" | diff generated.txt -
else
    sed -i.bak "s/^newArchEnabled=.*/newArchEnabled=$new_arch/" android/gradle.properties
    (cd android && ./gradlew assembleDebug -PreactNativeArchitectures=arm64-v8a --console=plain)
fi
echo "React Native $version ($arch architecture) builds with the wrapper on $platform."
