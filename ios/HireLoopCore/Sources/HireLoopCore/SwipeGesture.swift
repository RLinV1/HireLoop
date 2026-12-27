public struct DragPoint: Equatable, Sendable {
    public let x: Double
    public let at: Double

    public init(x: Double, at: Double) {
        self.x = x
        self.at = at
    }
}

public enum SwipeGesture {
    static let flickDistance = 32.0
    static let flickSpeed = 0.5
    static let flickWindow = 100.0

    public static func speed(_ points: [DragPoint], now: Double) -> Double {
        let recent = points.filter { now - $0.at <= flickWindow }
        guard let first = recent.first, let last = recent.last, last.at > first.at else { return 0 }
        return (last.x - first.x) / (last.at - first.at)
    }

    public static func way(_ dragged: Double, threshold: Double, speed: Double = 0) -> Swipe? {
        let way: Swipe = dragged > 0 ? .right : .left
        let along = dragged > 0 ? speed : -speed
        if along <= -flickSpeed { return nil }
        if abs(dragged) > threshold { return way }
        return abs(dragged) >= flickDistance && along >= flickSpeed ? way : nil
    }
}
