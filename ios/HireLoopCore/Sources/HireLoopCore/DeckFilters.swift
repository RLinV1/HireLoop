import Foundation

/// The swipe deck's filters past Date Posted: the Jobs page's Workplace,
/// Job Type, Experience and Visa (frontend jobs/filter-query.ts
/// WORKPLACE_OPTIONS, JOB_TYPE_OPTIONS, EXPERIENCE_OPTIONS, VISA_OPTIONS),
/// sent as GET /jobs' own query names (backend routers/jobs.py read_filters),
/// which the matches route reads too. Within a group any choice matches;
/// groups combine. The Android app's `DeckFilters` is the same.
public struct DeckFilters: Equatable, Sendable {
    public var workStyles: Set<String> = []
    public var jobTypes: Set<String> = []
    public var levels: Set<String> = []
    public var sponsorsVisas = false

    public init(workStyles: Set<String> = [], jobTypes: Set<String> = [], levels: Set<String> = [], sponsorsVisas: Bool = false) {
        self.workStyles = workStyles
        self.jobTypes = jobTypes
        self.levels = levels
        self.sponsorsVisas = sponsorsVisas
    }

    public struct Option: Identifiable, Equatable, Sendable {
        public let value: String
        public let label: String
        public var id: String { value }
    }

    public static let workplace = [
        Option(value: "onsite", label: "On-Site"), Option(value: "hybrid", label: "Hybrid"), Option(value: "remote", label: "Remote"),
    ]
    public static let jobType = [
        Option(value: "internship", label: "Internship"), Option(value: "full_time", label: "Full-Time"),
        Option(value: "part_time", label: "Part-Time"), Option(value: "contract", label: "Contract"),
    ]
    public static let experience = [
        Option(value: "new_grad", label: "Entry Level / New Grad"), Option(value: "experienced", label: "Experienced"),
    ]
    public static let sponsorsVisasLabel = "Sponsors Visas"

    /// How many choices are on, for the Filters chip.
    public var count: Int { workStyles.count + jobTypes.count + levels.count + (sponsorsVisas ? 1 : 0) }

    /// The query, in the options' order, so the same filters always make the same URL.
    public var queryItems: [URLQueryItem] {
        DeckFilters.workplace.filter { workStyles.contains($0.value) }.map { URLQueryItem(name: "work_style", value: $0.value) }
            + DeckFilters.jobType.filter { jobTypes.contains($0.value) }.map { URLQueryItem(name: "job_type", value: $0.value) }
            + DeckFilters.experience.filter { levels.contains($0.value) }.map { URLQueryItem(name: "experience", value: $0.value) }
            + (sponsorsVisas ? [URLQueryItem(name: "visa", value: "sponsors")] : [])
    }

    /// For the phone's settings: the query, as `key=value` joined by `&`.
    public func encode() -> String {
        queryItems.map { "\($0.name)=\($0.value ?? "")" }.joined(separator: "&")
    }

    /// Saved filters, keeping only today's choices (a value an older app saved is dropped).
    public static func decode(_ saved: String?) -> DeckFilters {
        guard let saved, !saved.isEmpty else { return DeckFilters() }
        let pairs: [(String, String)] = saved.split(separator: "&").compactMap { part in
            guard let i = part.firstIndex(of: "="), i != part.startIndex else { return nil }
            return (String(part[..<i]), String(part[part.index(after: i)...]))
        }
        func values(_ key: String, _ options: [Option]) -> Set<String> {
            Set(pairs.filter { $0.0 == key }.map(\.1).filter { v in options.contains { $0.value == v } })
        }
        return DeckFilters(
            workStyles: values("work_style", workplace),
            jobTypes: values("job_type", jobType),
            levels: values("experience", experience),
            sponsorsVisas: pairs.contains { $0.0 == "visa" && $0.1 == "sponsors" }
        )
    }
}
