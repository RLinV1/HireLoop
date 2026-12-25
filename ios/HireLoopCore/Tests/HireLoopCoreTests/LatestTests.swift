import XCTest
@testable import HireLoopCore

@MainActor
final class LatestTests: XCTestCase {
    func testOnlyTheNewestRequestCounts() async {
        let latest = Latest()
        let first = latest.begin()
        let second = latest.begin()
        XCTAssertFalse(latest.isNewest(first), "an older request that ends last is dropped")
        XCTAssertTrue(latest.isNewest(second))
    }

    func testResetDropsEveryRequestInFlight() async {
        let latest = Latest()
        let request = latest.begin()
        latest.reset()
        XCTAssertFalse(latest.isNewest(request), "an answer after sign-out is dropped")
        XCTAssertTrue(latest.isNewest(latest.begin()))
    }
}
