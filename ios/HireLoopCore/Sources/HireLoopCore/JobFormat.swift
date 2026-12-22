import Foundation

/// How a job card says its facts, one short line each.
public enum JobFormat {
    static let workStyle = ["remote": "Remote", "hybrid": "Hybrid", "on_site": "On site", "onsite": "On site"]
    static let jobType = [
        "internship": "Internship", "full_time": "Full time", "part_time": "Part time",
        "contract": "Contract", "temporary": "Temporary",
    ]
    static let period = ["year": "year", "month": "month", "week": "week", "hour": "hour", "day": "day"]

    /// Place and work style, the job type and start, the pay, when it was posted. Empty facts are left out.
    public static func facts(_ card: JobCard, today: Int? = nil, zone: TimeZone = .current) -> [String] {
        let today = today ?? Days.of(Date(), in: zone)
        let where_ = [card.place, card.workStyle.map { workStyle[$0] ?? $0 }].compactMap { $0 }.filter { !$0.isEmpty }
        let kind = [card.jobType.map { jobType[$0] ?? $0 }, card.startTerm].compactMap { $0 }.filter { !$0.isEmpty }
        return [
            where_.isEmpty ? nil : where_.joined(separator: " · "),
            kind.isEmpty ? nil : kind.joined(separator: " · "),
            pay(card),
            posted(card.postedAt, today: today, zone: zone),
        ].compactMap { $0 }
    }

    /// "$120k to $150k a year", "$45 an hour". Nil when the posting names no pay.
    public static func pay(_ card: JobCard) -> String? {
        let low = card.salaryMin ?? card.salary
        let high = card.salaryMax.flatMap { $0 == low ? nil : $0 }
        guard low != nil || high != nil else { return nil }
        let sign = (card.salaryCurrency == nil || card.salaryCurrency == "USD") ? "$" : "\(card.salaryCurrency!) "
        func money(_ v: Double) -> String {
            if v >= 1000 && v.truncatingRemainder(dividingBy: 1000) == 0 { return "\(sign)\(Int((v / 1000).rounded()))k" }
            if v >= 1000 { return "\(sign)\(String(format: "%.1f", v / 1000))k" }
            if v.truncatingRemainder(dividingBy: 1) == 0 { return "\(sign)\(Int(v.rounded()))" }
            return "\(sign)\(String(format: "%.2f", v))"
        }
        let amount: String
        if let low, let high {
            amount = "\(money(low)) to \(money(high))"
        } else {
            amount = money((low ?? high)!)
        }
        guard let p = card.salaryPeriod.flatMap({ period[$0] }) else { return amount }
        return "\(amount) \(p == "hour" ? "an" : "a") \(p)"
    }

    /// "Posted today", "Posted 3 days ago", else "Posted Dec 2". A time with
    /// an offset counts on the phone's own calendar (`zone`): a posting from
    /// 02:00 UTC is "yesterday" for someone in New York that evening.
    public static func posted(_ iso: String?, today: Int, zone: TimeZone = .current) -> String? {
        guard let day = Days.of(iso: iso, in: zone) else { return nil }
        let days = today - day
        if days <= 0 { return "Posted today" }
        if days == 1 { return "Posted yesterday" }
        if days < 7 { return "Posted \(days) days ago" }
        return "Posted \(Days.label(day))"
    }

    /// Only an http or https address with a host opens in the browser.
    public static func webURL(_ text: String) -> URL? {
        guard let c = URLComponents(string: text.trimmingCharacters(in: .whitespaces)),
              let scheme = c.scheme?.lowercased(), scheme == "https" || scheme == "http",
              let host = c.host, !host.isEmpty, c.user == nil, c.password == nil else { return nil }
        return c.url
    }

    /// The letter that stands in for the company's logo.
    public static func initial(_ company: String) -> String {
        String(company.trimmingCharacters(in: .whitespaces).prefix(1)).uppercased()
    }
}
