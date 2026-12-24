import Foundation

/// The deck's company logos: which domains may be asked for, which answers
/// count as an image, and the session's cache. The app draws the bytes
/// (`HireLoop/CompanyTile.swift`); this part has no UIKit, so it is tested
/// with `swift test`.
public enum Logo {
    /// The server's own cap on a logo (backend services/company_logos.py MAX_BYTES).
    public static let maxBytes = 512 * 1024

    /// A registered domain, as the server's company_logos.DOMAIN takes it:
    /// labels of a-z, 0-9 and inner hyphens, at least two of them.
    public static func isDomain(_ text: String) -> Bool {
        guard !text.isEmpty, text.utf8.count <= 253 else { return false }
        let labels = text.split(separator: ".", omittingEmptySubsequences: false)
        guard labels.count >= 2 else { return false }
        for label in labels {
            guard let first = label.first, let last = label.last, first != "-", last != "-" else { return false }
            for ch in label.unicodeScalars {
                let ok = ("a"..."z").contains(ch) || ("0"..."9").contains(ch) || ch == "-"
                if !ok { return false }
            }
        }
        return true
    }

    /// PNG, JPEG, GIF, WebP or ICO by their first bytes: the bitmap types the
    /// server keeps. An SVG (the server's sixth type) isn't drawn; the
    /// letter shows.
    public static func isRaster(_ data: Data) -> Bool {
        let b = [UInt8](data.prefix(12))
        func starts(_ p: [UInt8]) -> Bool { b.count >= p.count && Array(b.prefix(p.count)) == p }
        if starts([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) { return true }
        if starts([0xFF, 0xD8, 0xFF]) { return true }
        if starts(Array("GIF87a".utf8)) || starts(Array("GIF89a".utf8)) { return true }
        if b.count >= 12, starts(Array("RIFF".utf8)), Array(b[8..<12]) == Array("WEBP".utf8) { return true }
        if starts([0x00, 0x00, 0x01, 0x00]) { return true }
        return false
    }
}

/// The session's logos: each domain asked of the user's server once (a miss
/// is kept too, so a company with no logo isn't asked again), a request in
/// flight shared, the oldest dropped past `limit`. A failed load isn't told
/// apart from a miss by the API, so both are kept; the cache goes with the
/// session at sign-out.
public actor LogoCache {
    private let load: @Sendable (String) async -> Data?
    private let limit: Int
    private var kept: [String: Data?] = [:]
    private var order: [String] = []
    private var running: [String: Task<Data?, Never>] = [:]

    public init(limit: Int = 200, load: @escaping @Sendable (String) async -> Data?) {
        self.limit = limit
        self.load = load
    }

    public func logo(_ domain: String) async -> Data? {
        let key = domain.lowercased()
        if let hit = kept[key] {
            order.removeAll { $0 == key }
            order.append(key)
            return hit
        }
        if let task = running[key] { return await task.value }
        let load = self.load
        let task = Task { await load(key) }
        running[key] = task
        let data = await task.value
        running[key] = nil
        kept[key] = .some(data)
        order.append(key)
        while order.count > limit { kept[order.removeFirst()] = nil }
        return data
    }

    public var count: Int { kept.count }
}
