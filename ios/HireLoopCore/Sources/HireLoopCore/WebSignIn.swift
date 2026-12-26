import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

public enum WebSignIn {
    public static let scheme = "hireloop"

    public static func verifier() -> String {
        base64URL(Data((0..<32).map { _ in UInt8.random(in: .min ... .max) }))
    }

    #if canImport(CryptoKit)
    public static func challenge(_ verifier: String) -> String {
        base64URL(Data(SHA256.hash(data: Data(verifier.utf8))))
    }
    #endif

    public static func page(web: String, challenge: String) -> URL? {
        URL(string: "\(web)/app-sign-in?challenge=\(challenge)&app=app")
    }

    public static func code(_ link: URL) -> String? {
        guard let parts = URLComponents(url: link, resolvingAgainstBaseURL: false),
              parts.scheme == scheme, parts.host == "signed-in",
              let items = parts.queryItems, items.count == 1, items[0].name == "code",
              let code = items[0].value, isCode(code) else { return nil }
        return code
    }

    public static func handOver(web: String, code: String, next: String) -> URL? {
        guard isCode(code), let page = next.addingPercentEncoding(withAllowedCharacters: .alphanumerics) else { return nil }
        return URL(string: "\(web)/app-session#code=\(code)&next=\(page)")
    }

    public static func isLogin(_ url: URL?, web: String) -> Bool {
        guard let url, WebAddress.sameSite(url, web: web),
              let page = URLComponents(url: url, resolvingAgainstBaseURL: false),
              page.path == (URLComponents(string: web)?.path ?? "") + "/login" else { return false }
        return !(page.queryItems ?? []).contains { $0.name == "error" && $0.value == "app_session" }
    }

    private static func isCode(_ text: String) -> Bool {
        text.utf8.count == 43 && text.utf8.allSatisfy {
            (48...57).contains($0) || (65...90).contains($0) || (97...122).contains($0) || $0 == 45 || $0 == 95
        }
    }

    private static func base64URL(_ data: Data) -> String {
        data.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }
}
