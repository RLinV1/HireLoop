import Foundation

/// One week's applications, for the bar chart. `start` is that week's Monday (`Days`).
public struct WeekCount: Equatable, Identifiable, Sendable {
    public var start: Int
    public var applied: Int
    public var id: Int { start }
}

/// The statistics screen, worked out from the applications list (every stage).
public struct Stats: Equatable, Sendable {
    public var queued: Int
    public var needsYou: Int
    /// Started at an employer's form (the extension filled it), not yet
    /// submitted, or saved: the web app's Tracker shows a saved job as In
    /// Progress (frontend applications/tracker-stage.ts), so this does too.
    public var inProgress: Int
    public var applied: Int
    public var interviewing: Int
    public var offers: Int
    public var rejected: Int
    public var skipped: Int
    public var appliedLast7Days: Int
    /// Applications that heard back (an interview, an offer or a rejection), as a share of all applied. Nil with none applied.
    public var responseRate: Double?
    /// Applications that reached an interview or an offer, as a share of all applied.
    public var interviewRate: Double?
    /// Oldest first, the current week last.
    public var weeks: [WeekCount]

    public static func from(
        _ applications: [Application],
        today: Int? = nil,
        zone: TimeZone = .current,
        weekCount: Int = 8
    ) -> Stats {
        let today = today ?? Days.of(Date(), in: zone)
        var by: [String: Int] = [:]
        for a in applications { by[a.stage, default: 0] += 1 }
        func n(_ stage: String) -> Int { by[stage] ?? 0 }
        let appliedDays = applications
            .filter { Stages.appliedStages.contains($0.stage) }
            .compactMap { Days.of(iso: $0.appliedAt, in: zone) }
        let applied = Stages.appliedStages.reduce(0) { $0 + n($1) }
        let heard = n(Stages.interviewing) + n(Stages.offer) + n(Stages.rejected)
        let thisMonday = Days.monday(of: today)
        let weeks = (0..<weekCount).reversed().map { back -> WeekCount in
            let start = thisMonday - 7 * back
            return WeekCount(start: start, applied: appliedDays.filter { $0 >= start && $0 < start + 7 }.count)
        }
        return Stats(
            queued: n(Stages.queued),
            needsYou: n(Stages.needsYou),
            inProgress: n(Stages.inProgress) + n(Stages.saved),
            applied: applied,
            interviewing: n(Stages.interviewing),
            offers: n(Stages.offer),
            rejected: n(Stages.rejected),
            skipped: n(Stages.skipped),
            appliedLast7Days: appliedDays.filter { (0...6).contains(today - $0) }.count,
            responseRate: applied > 0 ? Double(heard) / Double(applied) : nil,
            interviewRate: applied > 0 ? Double(n(Stages.interviewing) + n(Stages.offer)) / Double(applied) : nil,
            weeks: weeks
        )
    }

    /// "42%", or "–" with nothing to count.
    public static func percent(_ rate: Double?) -> String {
        guard let rate else { return "–" }
        return "\(Int((rate * 100).rounded()))%"
    }
}
