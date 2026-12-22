/// The Jobs page's Date Posted choices (frontend jobs/filter-query.ts
/// DATE_POSTED_OPTIONS), in days. The server only lists jobs from the last
/// two weeks (backend queries/jobs/filters.py RECENT_DAYS), so no choice
/// reaches further back, and picking none shows that whole window.
public enum DatePosted {
    public static let options: [(days: Int, label: String)] = [
        (1, "Past 24 Hours"),
        (3, "Past 3 Days"),
        (7, "Past Week"),
        (14, "Past 2 Weeks"),
    ]

    /// A saved choice that is still one of `options`, else none.
    public static func valid(_ days: Int?) -> Int? {
        guard let days, options.contains(where: { $0.days == days }) else { return nil }
        return days
    }
}
