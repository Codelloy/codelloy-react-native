// swift-tools-version: 6.0
import PackageDescription

// For apps that use the Swift Package Manager setup of React Native. CocoaPods uses CodelloyReactNative.podspec.
// React Native links this folder into build/generated/autolinking/libs/ of the app. The paths of its two packages start
// there.
let package = Package(
    name: "CodelloyReactNative",
    platforms: [.iOS(.v15)],
    products: [
        .library(name: "CodelloyReactNative", targets: ["CodelloyReactNative", "CodelloyReactNativeModule"])
    ],
    dependencies: [
        .package(name: "ReactNative", path: "../../../../xcframeworks"),
        .package(name: "React-GeneratedCode", path: "../../../ios")
    ],
    targets: [
        .binaryTarget(name: "CodelloySDK", path: "ios/Frameworks/CodelloySDK.xcframework"),
        // One target cannot hold Swift and Objective-C.
        .target(
            name: "CodelloyReactNative",
            dependencies: ["CodelloySDK"],
            path: "ios",
            exclude: ["Codelloy.mm", "Frameworks", "spm"],
            sources: ["CodelloyImpl.swift"],
            swiftSettings: [.swiftLanguageMode(.v5)]
        ),
        .target(
            name: "CodelloyReactNativeModule",
            dependencies: [
                "CodelloyReactNative",
                .product(name: "ReactHeaders", package: "ReactNative"),
                .product(name: "ReactNativeHeaders", package: "ReactNative"),
                .product(name: "ReactNativeDependenciesHeaders", package: "ReactNative"),
                .product(name: "ReactAppHeaders", package: "React-GeneratedCode")
            ],
            path: "ios",
            exclude: ["CodelloyImpl.swift", "Frameworks"],
            sources: ["Codelloy.mm"],
            publicHeadersPath: "spm",
            // The defines that React Native asks of each library, to match its own binaries.
            cxxSettings: [
                .define("RCT_NEW_ARCH_ENABLED", to: "1"),
                .define("DEBUG", .when(configuration: .debug)),
                .define("NDEBUG", .when(configuration: .release))
            ]
        )
    ],
    cxxLanguageStandard: .cxx20
)
