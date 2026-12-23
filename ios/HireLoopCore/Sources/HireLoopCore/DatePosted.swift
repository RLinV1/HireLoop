/// The Jobs page's Date Posted choices (frontend jobs/filter-query.ts
/// DATE_POSTED_OPTIONS), in days. The server only lists jobs from the last
/// two weeks (backend queries/jobs/filters.py RECENT_DAYS), so no choice
/// reaches further back, and picking none shows that whole window.
public enum DatePosted {
    public struct Choice: Equatable, Identifiable, Sendable {
        public let days: Int
        public let label: String
        public var id: Int { days }
    }

    public static let options: [Choice] = [
        Choice(days: 1, label: "Past 24 Hours"),
        Choice(days: 3, label: "Past 3 Days"),
        Choice(days: 7, label: "Past Week"),
        Choice(days: 14, label: "Past 2 Weeks"),
    ]

    /// A saved choice that is still one of `options`, else none.
    public static func valid(_ days: Int?) -> Int? {
        guard let days, options.contains(where: { $0.days == days }) else { return nil }
        return days
    }
}
