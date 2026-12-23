// swift-tools-version:5.9
// HireLoop for iOS's logic: the API client, address checks, the swipe deck,
// statistics and the card's wording. Foundation only, no UIKit, so
// `swift test` runs it on a Mac (and on Linux) without a simulator.
import PackageDescription

let package = Package(
    name: "HireLoopCore",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [
        .library(name: "HireLoopCore", targets: ["HireLoopCore"]),
    ],
    targets: [
        .target(name: "HireLoopCore"),
        .testTarget(name: "HireLoopCoreTests", dependencies: ["HireLoopCore"]),
    ]
)
