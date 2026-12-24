import Foundation

/// One choice of a filter: what the query says, and what the app shows.
public struct FilterChoice: Decodable, Identifiable, Equatable, Sendable {
    public let value: String
    public let label: String
    public var id: String { value }
    public init(value: String, label: String) {
        self.value = value
        self.label = label
    }
}

public struct PayUnit: Decodable, Identifiable, Equatable, Sendable {
    public let value: String
    public let label: String
    public let options: [FilterChoice]
    public var id: String { value }
}

public struct UnitsBy: Decodable, Equatable, Sendable {
    public let param: String
    public let values: [String: [String]]
}

public struct JobFilter: Decodable, Identifiable, Equatable, Sendable {
    public static let many = "many"
    public static let one = "one"
    public static let typed = "typed"
    public static let pay = "pay"
    public static let places = "/jobs/locations"
    public static let roles = "/jobs/facets#role"
    public static let seasons = "/jobs/facets#start_term"

    public let id: String
    public let param: String
    public let title: String
    public let kind: String
    public let options: [FilterChoice]
    public let optionsFrom: String?
    public let max: Int
    public let minLength: Int
    public let maxLength: Int
    public let maxParam: String?
    public let unitParam: String?
    public let maxAmount: Int
    public let units: [PayUnit]
    public let unitsBy: UnitsBy?

    enum CodingKeys: String, CodingKey {
        case id, param, title, kind, options, max, units
        case optionsFrom = "options_from", minLength = "min_length", maxLength = "max_length", maxParam = "max_param"
        case unitParam = "unit_param", maxAmount = "max_amount", unitsBy = "units_by"
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        param = try c.decode(String.self, forKey: .param)
        title = try c.decode(String.self, forKey: .title)
        kind = try c.decode(String.self, forKey: .kind)
        options = try c.decodeIfPresent([FilterChoice].self, forKey: .options) ?? []
        optionsFrom = try c.decodeIfPresent(String.self, forKey: .optionsFrom)
        max = try c.decodeIfPresent(Int.self, forKey: .max) ?? Int.max
        minLength = try c.decodeIfPresent(Int.self, forKey: .minLength) ?? 1
        maxLength = try c.decodeIfPresent(Int.self, forKey: .maxLength) ?? 60
        maxParam = try c.decodeIfPresent(String.self, forKey: .maxParam)
        unitParam = try c.decodeIfPresent(String.self, forKey: .unitParam)
        maxAmount = try c.decodeIfPresent(Int.self, forKey: .maxAmount) ?? Int.max
        units = try c.decodeIfPresent([PayUnit].self, forKey: .units) ?? []
        unitsBy = try c.decodeIfPresent(UnitsBy.self, forKey: .unitsBy)
    }

    var drawable: Bool {
        switch kind {
        case JobFilter.many, JobFilter.one:
            return !options.isEmpty || [JobFilter.places, JobFilter.roles, JobFilter.seasons].contains(optionsFrom)
        case JobFilter.typed: return true
        case JobFilter.pay: return unitParam != nil && !units.isEmpty
        default: return false
        }
    }

    public func kept(_ values: [String]) -> [String] {
        var fit: [String] = []
        if kind == JobFilter.typed {
            var seen: Set<String> = []
            for value in values.map({ $0.trimmingCharacters(in: .whitespaces) }) {
                guard (minLength...maxLength).contains(value.count),
                      value.unicodeScalars.contains(where: { JobFilter.upper($0) || JobFilter.lower($0) || JobFilter.digit($0) }),
                      seen.insert(value.lowercased()).inserted else { continue }
                fit.append(value)
            }
        } else if let optionsFrom {
            fit = Set(values.filter { JobFilter.serverTakes(optionsFrom, $0) }).sorted()
        } else {
            fit = options.map(\.value).filter { values.contains($0) }
        }
        return Array(fit.prefix(kind == JobFilter.one ? 1 : max))
    }

    public func units(for filters: DeckFilters) -> [PayUnit] {
        guard let unitsBy else { return units }
        let paid = Set(filters[unitsBy.param].flatMap { unitsBy.values[$0] ?? [] })
        let fit = units.filter { paid.contains($0.value) }
        return fit.isEmpty ? units : fit
    }

    static func serverTakes(_ list: String, _ value: String) -> Bool {
        switch list {
        case places: return isPlace(value)
        case roles: return isRole(value)
        case seasons: return isSeason(value)
        default: return false
        }
    }

    private static func upper(_ c: Unicode.Scalar) -> Bool { ("A"..."Z").contains(c) }
    private static func lower(_ c: Unicode.Scalar) -> Bool { ("a"..."z").contains(c) }
    private static func digit(_ c: Unicode.Scalar) -> Bool { ("0"..."9").contains(c) }

    /// "US" or "US-CA": two capitals, then a dash and 1 to 3 capitals or digits.
    private static func isPlace(_ code: String) -> Bool {
        let s = Array(code.unicodeScalars)
        guard s.count >= 2, upper(s[0]), upper(s[1]) else { return false }
        if s.count == 2 { return true }
        guard s[2] == "-", (4...6).contains(s.count) else { return false }
        return s[3...].allSatisfy { upper($0) || digit($0) }
    }

    /// A job_roles slug: a lowercase letter, then up to 63 lowercase letters, digits or underscores.
    private static func isRole(_ slug: String) -> Bool {
        let s = Array(slug.unicodeScalars)
        guard let first = s.first, lower(first), s.count <= 64 else { return false }
        return s.dropFirst().allSatisfy { lower($0) || digit($0) || $0 == "_" }
    }

    /// "2027", or a season and a dash before it: "summer-2027" (the API's SeasonKey, 20xx years).
    private static func isSeason(_ key: String) -> Bool {
        var year = Substring(key)
        if let dash = key.firstIndex(of: "-") {
            guard ["winter", "spring", "summer", "fall"].contains(String(key[..<dash])) else { return false }
            year = key[key.index(after: dash)...]
        }
        return year.count == 4 && year.hasPrefix("20") && year.unicodeScalars.allSatisfy { digit($0) }
    }
}

public struct DatePosted: Equatable, Identifiable, Sendable {
    public let days: Int
    public let label: String
    public var id: Int { days }
}

/// The Jobs page's filters as the website has them (docs/app-parity.md):
/// their names, choices and limits, read from the server's GET /app-contract
/// or, before that and on an older server, from the copy the app came with.
public struct AppContract: Decodable, Equatable, Sendable {
    public let version: Int
    public let filters: [JobFilter]

    public var datePosted: [DatePosted] {
        (filters.first { $0.id == "date_posted" }?.options ?? []).compactMap { option in
            Int(option.value).map { DatePosted(days: $0, label: option.label) }
        }
    }

    public var deckFilters: [JobFilter] { filters.filter { $0.id != "date_posted" && $0.drawable } }

    public func label(_ id: String, _ value: String) -> String? {
        filters.first { $0.id == id }?.options.first { $0.value == value }?.label
    }

    public func validDays(_ days: Int?) -> Int? {
        datePosted.first { $0.days == days }?.days
    }

    public static func parse(_ text: String) -> AppContract? {
        guard let read = try? JSONDecoder().decode(AppContract.self, from: Data(text.utf8)),
              read.version == 1, !read.filters.isEmpty else { return nil }
        return read
    }

    public static let bundled: AppContract = {
        guard let list = parse(bundledContract) else { preconditionFailure("The bundled filters can't be read") }
        return list
    }()
}
