import XCTest
@testable import HireLoopCore

final class SwipeGestureTests: XCTestCase {
    func testASlowDragSwipesOnlyPastTheThreshold() {
        XCTAssertEqual(SwipeGesture.way(121, threshold: 120), .right)
        XCTAssertEqual(SwipeGesture.way(-121, threshold: 120), .left)
        XCTAssertNil(SwipeGesture.way(120, threshold: 120))
        XCTAssertNil(SwipeGesture.way(0, threshold: 120))
    }

    func testAQuickFlickSwipesEarlyAndAQuickPullBackNever() {
        XCTAssertEqual(SwipeGesture.way(32, threshold: 120, speed: 0.5), .right)
        XCTAssertEqual(SwipeGesture.way(-32, threshold: 120, speed: -0.5), .left)
        XCTAssertNil(SwipeGesture.way(50, threshold: 120, speed: 0.2))
        XCTAssertNil(SwipeGesture.way(31, threshold: 120, speed: 3))
        XCTAssertNil(SwipeGesture.way(50, threshold: 120, speed: -1))
        XCTAssertNil(SwipeGesture.way(121, threshold: 120, speed: -1))
        XCTAssertNil(SwipeGesture.way(-121, threshold: 120, speed: 1))
    }

    func testTheSpeedIsTheLastMomentsAndAPauseIsSlow() {
        let quick = [DragPoint(x: 0, at: 0), DragPoint(x: 10, at: 400), DragPoint(x: 60, at: 450)]
        XCTAssertEqual(SwipeGesture.speed(quick, now: 450), 1)
        XCTAssertEqual(SwipeGesture.speed(quick, now: 700), 0)
        XCTAssertEqual(SwipeGesture.speed([quick[0]], now: 0), 0)
        XCTAssertEqual(SwipeGesture.speed([], now: 0), 0)
    }
}
