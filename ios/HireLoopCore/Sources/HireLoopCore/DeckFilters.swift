import Foundation

/// The swipe deck's filters past Date Posted: what is picked, by query name.
/// Which filters there are, their choices and their limits come from the
/// list the website uses too (`AppContract`, docs/app-parity.md), and the
/// matches route reads the same names as the Jobs page (backend
/// routers/jobs.py read_filters). Within a group any choice matches; groups
/// combine. The Android app's `DeckFilters` is the same.
///
/// The Jobs page's Auto Apply Supported isn't here: the matches route only
/// deals postings auto apply can fill, so the deck is always that.
public struct DeckFilters: Equatable, Sendable {
    private var picks: [String: [String]] = [:]

    public init(_ picks: [String: [String]] = [:]) {
        self.picks = picks.filter { !$0.value.isEmpty }
    }

    public subscript(param: String) -> [String] { picks[param] ?? [] }

    public func with(_ param: String, _ values: [String]) -> DeckFilters {
        var next = picks
        next[param] = values
        return DeckFilters(next)
    }

    public func pay(_ filter: JobFilter) -> Pay? {
        guard let unit = filter.unitParam, let per = self[unit].first,
              filter.units.contains(where: { $0.value == per }) else { return nil }
        func amount(_ param: String?) -> Int? {
            guard let param, let n = self[param].first.flatMap({ Int($0) }), n > 0, n <= filter.maxAmount else { return nil }
            return n
        }
        let min = amount(filter.param)
        let max = amount(filter.maxParam)
        return min == nil && max == nil ? nil : Pay(min: min, max: max, per: per)
    }

    public func withPay(_ filter: JobFilter, _ pay: Pay?) -> DeckFilters {
        var next = with(filter.param, pay?.min.map { [String($0)] } ?? [])
        if let max = filter.maxParam { next = next.with(max, pay?.max.map { [String($0)] } ?? []) }
        if let unit = filter.unitParam { next = next.with(unit, pay.map { [$0.per] } ?? []) }
        return next
    }

    /// How many choices are on, for the Filters chip: a pay range is one.
    public func count(_ contract: AppContract) -> Int {
        contract.deckFilters.reduce(0) { n, f in
            n + (f.kind == JobFilter.pay ? (pay(f) == nil ? 0 : 1) : f.kept(self[f.param]).count)
        }
    }

    /// Only what `contract` offers, so a choice an older app or list saved is
    /// dropped, as is a pay the picked job types aren't paid in.
    public func kept(_ contract: AppContract) -> DeckFilters {
        var next = DeckFilters()
        for f in contract.deckFilters where f.kind != JobFilter.pay {
            next = next.with(f.param, (next[f.param] + f.kept(self[f.param])).sorted())
        }
        for f in contract.deckFilters where f.kind == JobFilter.pay {
            if let pay = pay(f), f.units(for: next).contains(where: { $0.value == pay.per }) {
                next = next.withPay(f, pay)
            }
        }
        return next
    }

    /// The query, by name, so the same filters always make the same URL.
    public var queryItems: [URLQueryItem] {
        picks.sorted { $0.key < $1.key }.flatMap { param, values in
            values.sorted().map { URLQueryItem(name: param, value: $0) }
        }
    }

    private static let plain = CharacterSet(
        charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.*"
    )

    /// For the phone's settings: the query, as `key=value` joined by `&`.
    public func encode() -> String {
        queryItems.map { item in
            let value = (item.value ?? "").addingPercentEncoding(withAllowedCharacters: DeckFilters.plain) ?? ""
            return "\(item.name)=\(value.replacingOccurrences(of: "%20", with: "+"))"
        }.joined(separator: "&")
    }

    /// Saved filters, keeping only what `contract` offers.
    public static func decode(_ saved: String?, _ contract: AppContract) -> DeckFilters {
        var picks: [String: [String]] = [:]
        for part in (saved ?? "").split(separator: "&") {
            guard let i = part.firstIndex(of: "="), i != part.startIndex,
                  let value = part[part.index(after: i)...].replacingOccurrences(of: "+", with: " ").removingPercentEncoding
            else { continue }
            picks[String(part[..<i]), default: []].append(value)
        }
        return DeckFilters(picks).kept(contract)
    }
}

/// A pay range in dollars per `per` ("hour" or "year"), open at the end that is nil.
public struct Pay: Equatable, Sendable {
    public let min: Int?
    public let max: Int?
    public let per: String

    public init(min: Int?, max: Int? = nil, per: String) {
        self.min = min
        self.max = max
        self.per = per
    }

    /// "$25+/hr", "$100k+/yr", as the Jobs page's presets read; "$80k to $120k/yr" with a maximum.
    public var label: String {
        func money(_ n: Int) -> String {
            if n >= 1000 && n % 1000 == 0 { return "$\(n / 1000)k" }
            let f = NumberFormatter()
            f.numberStyle = .decimal
            f.locale = Locale(identifier: "en_US")
            return "$" + (f.string(from: NSNumber(value: n)) ?? String(n))
        }
        let unit = ["hour": "hr", "year": "yr"][per] ?? per
        guard let max else { return "\(money(min ?? 0))+/\(unit)" }
        guard let min else { return "Up to \(money(max))/\(unit)" }
        return "\(money(min)) to \(money(max))/\(unit)"
    }
}

/// How the Filters sheet lists Location, Role and Start Date, which can run long.
public enum FilterChoices {
    /// The rows shown before "Show all": the busiest, by job count.
    public static let shortList = 12

    /// Places by job count, a state as "California, US" so two countries' states can't be confused.
    public static func places(_ options: [LocationOption]) -> [FilterChoice] {
        options.filter { JobFilter.serverTakes(JobFilter.places, $0.code) }.sorted { $0.jobs > $1.jobs }.map { o in
            let country = o.code.split(separator: "-").first.map(String.init) ?? o.code
            return FilterChoice(value: o.code, label: o.code.contains("-") ? "\(o.label), \(country)" : o.label)
        }
    }

    public static func roles(_ options: [RoleOption]) -> [FilterChoice] {
        options.filter { JobFilter.serverTakes(JobFilter.roles, $0.value) }.sorted { $0.jobs > $1.jobs }.map { FilterChoice(value: $0.value, label: $0.label) }
    }

    /// Seasons in the server's calendar order, each in words.
    public static func seasons(_ options: [FacetCount]) -> [FilterChoice] {
        options.filter { JobFilter.serverTakes(JobFilter.seasons, $0.value) }.map { FilterChoice(value: $0.value, label: seasonLabel($0.value)) }
    }

    /// A Start Date season's words: "summer-2027" is "Summer 2027", a bare year says its season isn't stated.
    public static func seasonLabel(_ key: String) -> String {
        guard let dash = key.firstIndex(of: "-") else { return "\(key) (Season Not Stated)" }
        return key[..<dash].capitalized + " " + key[key.index(after: dash)...]
    }

    /// The rows to show: the first `limit` options (all with nil), then any
    /// picked one past them, then any picked one the server no longer lists
    /// (named by its code), so a choice that is on is always on screen to turn off.
    public static func shown(_ options: [FilterChoice], picked: [String], limit: Int?) -> [FilterChoice] {
        let head = limit.map { Array(options.prefix($0)) } ?? options
        let later = options.dropFirst(head.count).filter { picked.contains($0.value) }
        let listed = Set(options.map(\.value))
        let gone = picked.filter { !listed.contains($0) }.sorted().map { FilterChoice(value: $0, label: $0) }
        return head + later + gone
    }
}

/// What the Filters sheet lists from the server, by the list the shared file names (`JobFilter.optionsFrom`).
public struct FilterLists: Equatable, Sendable {
    private let lists: [String: [FilterChoice]]

    /// From the API's answers: checked, busiest first, labelled.
    public init(locations: [LocationOption], facets: Facets) {
        lists = [
            JobFilter.places: FilterChoices.places(locations),
            JobFilter.roles: FilterChoices.roles(facets.role),
            JobFilter.seasons: FilterChoices.seasons(facets.startTerm),
        ]
    }

    public subscript(list: String) -> [FilterChoice] { lists[list] ?? [] }
}
