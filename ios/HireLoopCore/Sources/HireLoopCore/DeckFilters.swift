import Foundation

/// The swipe deck's filters past Date Posted: the Jobs page's Location and
/// Role (codes and slugs from GET /jobs/locations and GET /jobs/facets),
/// its Workplace, Job Type, Experience and Visa (frontend
/// jobs/filter-query.ts WORKPLACE_OPTIONS, JOB_TYPE_OPTIONS,
/// EXPERIENCE_OPTIONS, VISA_OPTIONS), its Salary presets (PAY_OPTIONS) and
/// Start Date seasons (GET /jobs/facets' start_term), sent as GET /jobs' own
/// query names (backend routers/jobs.py read_filters), which the matches
/// route reads too. Within a group any choice matches; groups combine. The
/// Android app's `DeckFilters` is the same.
///
/// The Jobs page's Auto Apply Supported isn't here: the matches route only
/// deals postings auto apply can fill, so the deck is always that.
public struct DeckFilters: Equatable, Sendable {
    /// Place codes, "US" or "US-CA" (the API's PlaceCode).
    public var places: Set<String> = []
    /// job_roles slugs, "software_engineer" (the API's RoleSlug).
    public var roles: Set<String> = []
    public var workStyles: Set<String> = []
    public var jobTypes: Set<String> = []
    public var levels: Set<String> = []
    /// A minimum pay, by the hour or the year, as the Jobs page's Salary.
    public var pay: Pay?
    /// Season keys, "summer-2027" or a bare year (the API's SeasonKey).
    public var startTerms: Set<String> = []
    public var sponsorsVisas = false

    public init(
        places: Set<String> = [], roles: Set<String> = [], workStyles: Set<String> = [], jobTypes: Set<String> = [],
        levels: Set<String> = [], pay: Pay? = nil, startTerms: Set<String> = [], sponsorsVisas: Bool = false
    ) {
        self.places = places
        self.roles = roles
        self.workStyles = workStyles
        self.jobTypes = jobTypes
        self.levels = levels
        self.pay = pay
        self.startTerms = startTerms
        self.sponsorsVisas = sponsorsVisas
    }

    public struct Option: Identifiable, Equatable, Sendable {
        public let value: String
        public let label: String
        public var id: String { value }
        public init(value: String, label: String) {
            self.value = value
            self.label = label
        }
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

    public static let hour = "hour"
    public static let year = "year"
    public static let payUnitLabels = [hour: "Hourly", year: "Yearly"]

    /// The Jobs page's Salary presets, picked from the feed's own pay.
    public static let payOptions: [String: [Int]] = [
        hour: [25, 35, 45, 60],
        year: [80_000, 100_000, 120_000, 150_000],
    ]

    /// How each job type is usually paid (filter-query.ts PAID_BY).
    private static let paidBy: [String: Set<String>] = [
        "internship": [hour], "part_time": [hour], "contract": [hour, year], "full_time": [year],
    ]

    /// The pay units Salary offers for these job types: both when none is picked, hourly first.
    public static func payUnits(_ jobTypes: Set<String>) -> [String] {
        if jobTypes.isEmpty { return [hour, year] }
        let paid = Set(jobTypes.flatMap { paidBy[$0] ?? [] })
        let units = [hour, year].filter { paid.contains($0) }
        return units.isEmpty ? [hour, year] : units
    }

    /// New job types, dropping a pay whose unit none of them is paid in, as the Jobs page greys that unit out.
    public func withJobTypes(_ types: Set<String>) -> DeckFilters {
        var next = self
        next.jobTypes = types
        if let pay, !DeckFilters.payUnits(types).contains(pay.per) { next.pay = nil }
        return next
    }

    /// A Start Date season's words: "summer-2027" is "Summer 2027", a bare year says its season isn't stated.
    public static func seasonLabel(_ key: String) -> String {
        guard let dash = key.firstIndex(of: "-") else { return "\(key) (Season Not Stated)" }
        return key[..<dash].capitalized + " " + key[key.index(after: dash)...]
    }

    /// The API's own limits (routers/jobs.py read_filters): more is a 422.
    public static let maxPlaces = 60
    public static let maxRoles = 60
    public static let maxSeasons = 12
    public static let maxPay = 10_000_000

    /// "US" or "US-CA": two capitals, then a dash and 1 to 3 capitals or digits.
    public static func isPlace(_ code: String) -> Bool {
        let s = Array(code.unicodeScalars)
        func upper(_ c: Unicode.Scalar) -> Bool { ("A"..."Z").contains(c) }
        func digit(_ c: Unicode.Scalar) -> Bool { ("0"..."9").contains(c) }
        guard s.count >= 2, upper(s[0]), upper(s[1]) else { return false }
        if s.count == 2 { return true }
        guard s[2] == "-", (4...6).contains(s.count) else { return false }
        return s[3...].allSatisfy { upper($0) || digit($0) }
    }

    /// A job_roles slug: a lowercase letter, then up to 63 lowercase letters, digits or underscores.
    public static func isRole(_ slug: String) -> Bool {
        let s = Array(slug.unicodeScalars)
        guard let first = s.first, ("a"..."z").contains(first), s.count <= 64 else { return false }
        return s.dropFirst().allSatisfy { ("a"..."z").contains($0) || ("0"..."9").contains($0) || $0 == "_" }
    }

    /// "2027", or a season and a dash before it: "summer-2027" (the API's SeasonKey, 20xx years).
    public static func isSeason(_ key: String) -> Bool {
        var year = Substring(key)
        if let dash = key.firstIndex(of: "-") {
            guard ["winter", "spring", "summer", "fall"].contains(String(key[..<dash])) else { return false }
            year = key[key.index(after: dash)...]
        }
        return year.count == 4 && year.hasPrefix("20") && year.unicodeScalars.allSatisfy { ("0"..."9").contains($0) }
    }

    /// How many choices are on, for the Filters chip.
    public var count: Int {
        var n = places.count + roles.count + workStyles.count + jobTypes.count + levels.count + startTerms.count
        if pay != nil { n += 1 }
        if sponsorsVisas { n += 1 }
        return n
    }

    /// The query, in the options' order, so the same filters always make the same URL.
    public var queryItems: [URLQueryItem] {
        func items(_ name: String, _ values: [String]) -> [URLQueryItem] {
            values.map { URLQueryItem(name: name, value: $0) }
        }
        var out: [URLQueryItem] = []
        out += items("location", places.sorted())
        out += items("role", roles.sorted())
        out += items("work_style", DeckFilters.workplace.map(\.value).filter { workStyles.contains($0) })
        out += items("job_type", DeckFilters.jobType.map(\.value).filter { jobTypes.contains($0) })
        out += items("experience", DeckFilters.experience.map(\.value).filter { levels.contains($0) })
        if let pay {
            out.append(URLQueryItem(name: "min_pay", value: String(pay.min)))
            out.append(URLQueryItem(name: "pay_per", value: pay.per))
        }
        out += items("start_term", startTerms.sorted())
        if sponsorsVisas { out.append(URLQueryItem(name: "visa", value: "sponsors")) }
        return out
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
        func matching(_ key: String, _ ok: (String) -> Bool, _ max: Int) -> Set<String> {
            Set(Set(pairs.filter { $0.0 == key }.map(\.1).filter(ok)).sorted().prefix(max))
        }
        var pay: Pay?
        if let min = pairs.first(where: { $0.0 == "min_pay" }).flatMap({ Int($0.1) }),
           let per = pairs.first(where: { $0.0 == "pay_per" })?.1 {
            pay = Pay.valid(min: min, per: per)
        }
        return DeckFilters(
            places: matching("location", isPlace, maxPlaces),
            roles: matching("role", isRole, maxRoles),
            workStyles: values("work_style", workplace),
            jobTypes: values("job_type", jobType),
            levels: values("experience", experience),
            pay: pay,
            startTerms: matching("start_term", isSeason, maxSeasons),
            sponsorsVisas: pairs.contains { $0.0 == "visa" && $0.1 == "sponsors" }
        )
    }
}

/// A minimum pay: `min` dollars per `per` ("hour" or "year").
public struct Pay: Equatable, Sendable {
    public let min: Int
    public let per: String

    /// Nil unless `min` is from 1 to the API's cap and `per` is hour or year.
    public static func valid(min: Int, per: String) -> Pay? {
        guard min > 0, min <= DeckFilters.maxPay, per == DeckFilters.hour || per == DeckFilters.year else { return nil }
        return Pay(min: min, per: per)
    }

    private init(min: Int, per: String) {
        self.min = min
        self.per = per
    }

    /// "$25+/hr", "$100k+/yr", as the Jobs page's presets read.
    public var label: String {
        let amount: String
        if min >= 1000 && min % 1000 == 0 {
            amount = "\(min / 1000)k"
        } else {
            let f = NumberFormatter()
            f.numberStyle = .decimal
            f.locale = Locale(identifier: "en_US")
            amount = f.string(from: NSNumber(value: min)) ?? String(min)
        }
        return "$\(amount)+/" + (per == DeckFilters.hour ? "hr" : "yr")
    }
}

/// One place, role or season the server lists, and how many jobs it holds.
public struct FilterChoice: Identifiable, Equatable, Sendable {
    public let value: String
    public let label: String
    public var id: String { value }
    public init(value: String, label: String) {
        self.value = value
        self.label = label
    }
}

/// How the Filters sheet lists Location, Role and Start Date, which can run long.
public enum FilterChoices {
    /// The rows shown before "Show all": the busiest, by job count.
    public static let shortList = 12

    /// Places by job count, a state as "California, US" so two countries' states can't be confused.
    public static func places(_ options: [LocationOption]) -> [FilterChoice] {
        options.filter { DeckFilters.isPlace($0.code) }.sorted { $0.jobs > $1.jobs }.map { o in
            let country = o.code.split(separator: "-").first.map(String.init) ?? o.code
            return FilterChoice(value: o.code, label: o.code.contains("-") ? "\(o.label), \(country)" : o.label)
        }
    }

    public static func roles(_ options: [RoleOption]) -> [FilterChoice] {
        options.filter { DeckFilters.isRole($0.value) }.sorted { $0.jobs > $1.jobs }.map { FilterChoice(value: $0.value, label: $0.label) }
    }

    /// Seasons in the server's calendar order, each in words.
    public static func seasons(_ options: [FacetCount]) -> [FilterChoice] {
        options.filter { DeckFilters.isSeason($0.value) }.map { FilterChoice(value: $0.value, label: DeckFilters.seasonLabel($0.value)) }
    }

    /// The rows to show: the first `limit` options (all with nil), then any
    /// picked one past them, then any picked one the server no longer lists
    /// (named by its code), so a choice that is on is always on screen to turn off.
    public static func shown(_ options: [FilterChoice], picked: Set<String>, limit: Int?) -> [FilterChoice] {
        let head = limit.map { Array(options.prefix($0)) } ?? options
        let later = options.dropFirst(head.count).filter { picked.contains($0.value) }
        let listed = Set(options.map(\.value))
        let gone = picked.filter { !listed.contains($0) }.sorted().map { FilterChoice(value: $0, label: $0) }
        return head + later + gone
    }
}

/// What the Filters sheet lists from the server: places, roles and Start Date seasons.
public struct FilterLists: Equatable, Sendable {
    public var places: [FilterChoice]
    public var roles: [FilterChoice]
    public var seasons: [FilterChoice]

    public init(places: [FilterChoice], roles: [FilterChoice], seasons: [FilterChoice]) {
        self.places = places
        self.roles = roles
        self.seasons = seasons
    }

    /// From the API's answers: checked, busiest first, labelled.
    public init(locations: [LocationOption], facets: Facets) {
        self.init(
            places: FilterChoices.places(locations),
            roles: FilterChoices.roles(facets.role),
            seasons: FilterChoices.seasons(facets.startTerm)
        )
    }
}
