import Foundation

/// A calendar day as a count of days since 1970-01-01, so day sums and weeks
/// need no Calendar. `Days.of` turns an API time into the day where the
/// user is.
public enum Days {
    /// Days since 1970-01-01 for a proleptic Gregorian date.
    public static func from(year: Int, month: Int, day: Int) -> Int {
        let y = month <= 2 ? year - 1 : year
        let era = (y >= 0 ? y : y - 399) / 400
        let yoe = y - era * 400
        let mp = (month + 9) % 12
        let doy = (153 * mp + 2) / 5 + day - 1
        let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy
        return era * 146097 + doe - 719468
    }

    /// (year, month, day) for a day count.
    public static func civil(_ days: Int) -> (year: Int, month: Int, day: Int) {
        let z = days + 719468
        let era = (z >= 0 ? z : z - 146096) / 146097
        let doe = z - era * 146097
        let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365
        let doy = doe - (365 * yoe + yoe / 4 - yoe / 100)
        let mp = (5 * doy + 2) / 153
        let d = doy - (153 * mp + 2) / 5 + 1
        let m = mp < 10 ? mp + 3 : mp - 9
        return (yoe + era * 400 + (m <= 2 ? 1 : 0), m, d)
    }

    /// Monday of the week holding `days`.
    public static func monday(of days: Int) -> Int {
        // 1970-01-01 was a Thursday: Monday is 0 in ((d + 3) mod 7).
        let weekday = ((days + 3) % 7 + 7) % 7
        return days - weekday
    }

    /// The day `date` falls on in `zone`.
    public static func of(_ date: Date, in zone: TimeZone) -> Int {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = zone
        let c = cal.dateComponents([.year, .month, .day], from: date)
        return from(year: c.year ?? 1970, month: c.month ?? 1, day: c.day ?? 1)
    }

    /// "Dec 2".
    public static func label(_ days: Int) -> String {
        let c = civil(days)
        let names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        return "\(names[c.month - 1]) \(c.day)"
    }

    /// The API's ISO times ("2026-12-15T20:32:35.123456+00:00", "…Z") as the
    /// day where the user is. A time with no offset is UTC (the API stores
    /// UTC); a bare date ("2026-12-02") is taken as it is.
    public static func of(iso: String?, in zone: TimeZone) -> Int? {
        guard let iso, iso.count >= 10 else { return nil }
        let chars = Array(iso)
        func number(_ from: Int, _ count: Int) -> Int? {
            guard from + count <= chars.count else { return nil }
            let s = String(chars[from..<(from + count)])
            guard s.allSatisfy({ $0.isASCII && $0.isNumber }) else { return nil }
            return Int(s)
        }
        guard let y = number(0, 4), chars[4] == "-", let mo = number(5, 2), chars[7] == "-", let d = number(8, 2),
              (1...12).contains(mo), (1...31).contains(d) else { return nil }
        let dateOnly = from(year: y, month: mo, day: d)
        guard chars.count > 10, chars[10] == "T" || chars[10] == " " else { return dateOnly }
        guard let h = number(11, 2), chars.count > 13, chars[13] == ":", let mi = number(14, 2) else { return dateOnly }
        var i = 16
        var s = 0
        if i < chars.count, chars[i] == ":", let sec = number(i + 1, 2) {
            s = sec
            i += 3
        }
        if i < chars.count, chars[i] == "." || chars[i] == "," {
            i += 1
            while i < chars.count, chars[i].isASCII, chars[i].isNumber { i += 1 }
        }
        var offset = 0
        if i < chars.count {
            let sign = chars[i]
            if sign == "Z" || sign == "z" {
                offset = 0
            } else if sign == "+" || sign == "-", let oh = number(i + 1, 2) {
                var om = 0
                if i + 3 < chars.count, chars[i + 3] == ":" {
                    om = number(i + 4, 2) ?? 0
                } else {
                    om = number(i + 3, 2) ?? 0
                }
                offset = (oh * 60 + om) * 60 * (sign == "-" ? -1 : 1)
            } else {
                return dateOnly
            }
        }
        let seconds = (dateOnly * 86400) + h * 3600 + mi * 60 + s - offset
        return of(Date(timeIntervalSince1970: TimeInterval(seconds)), in: zone)
    }
}
