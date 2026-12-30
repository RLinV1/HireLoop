import HireLoopCore
import UIKit
import WebKit

/// One website tab's view (Documents, Profile), kept for as long as the app
/// is signed in, so switching tabs keeps its page. It opens on `path`.
///
/// It stays on the website's origin (`WebAddress.sameSite`): any other
/// http(s) link opens in Safari, and the view opens no new windows. The
/// website's own Supabase sign-in lives in the view's cookies, apart from the
/// app's API session; Sign out clears them. Certificate errors are refused
/// (WebKit's default: no challenge handler here). There is no script bridge
/// into the app. Files the website saves (a resume PDF) are downloads, kept
/// in the app's own folder and offered in the share sheet.
@MainActor
final class WebHolder: NSObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    private(set) var webView: WKWebView?
    private(set) var site: String?
    /// The website didn't load (a sentence), or nil once a page did.
    var onProblem: ((String?) -> Void)?
    var onSaved: ((URL) -> Void)?
    var onLogin: (() -> Void)?
    private var loadedOnce = false
    private var destinations: [ObjectIdentifier: URL] = [:]
    /// Watches the page's address: the website's own router moves to /login
    /// without a new load, so `didFinish` never sees it (Android's
    /// `doUpdateVisitedHistory` does the same).
    private var addressWatch: NSKeyValueObservation?
    /// The page this tab opens on: "/resumes", "/profile".
    let path: String

    init(path: String) {
        self.path = path
        super.init()
    }

    func view(for site: String) -> WKWebView {
        if let webView, self.site == site { return webView }
        reset()
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        config.dataDetectorTypes = []
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = self
        view.uiDelegate = self
        view.allowsBackForwardNavigationGestures = true
        view.allowsLinkPreview = false
        view.accessibilityIdentifier = "website"
        let refresh = UIRefreshControl()
        refresh.addTarget(self, action: #selector(pulled(_:)), for: .valueChanged)
        view.scrollView.refreshControl = refresh
        addressWatch = view.observe(\.url, options: [.new]) { [weak self] view, _ in
            // WebKit reports `url` changes on the main thread.
            MainActor.assumeIsolated { self?.addressChanged(view) }
        }
        webView = view
        self.site = site
        if let url = URL(string: site + path) { view.load(URLRequest(url: url)) }
        return view
    }

    func reload() {
        guard let webView else { return }
        if webView.url == nil, let site, let url = URL(string: site + path) {
            webView.load(URLRequest(url: url))
        } else {
            webView.reload()
        }
    }

    func reset() {
        addressWatch?.invalidate()
        addressWatch = nil
        webView?.stopLoading()
        webView?.navigationDelegate = nil
        webView?.uiDelegate = nil
        webView?.removeFromSuperview()
        webView = nil
        site = nil
        loadedOnce = false
    }

    @objc private func pulled(_ control: UIRefreshControl) {
        reload()
        control.endRefreshing()
    }

    // MARK: navigation

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async -> WKNavigationActionPolicy {
        policy(for: navigationAction)
    }

    private func policy(for action: WKNavigationAction) -> WKNavigationActionPolicy {
        guard let url = action.request.url, let site else { return .cancel }
        if action.shouldPerformDownload { return isWebsite(url) ? .download : .cancel }
        let scheme = url.scheme?.lowercased() ?? ""
        let mainFrame = action.targetFrame?.isMainFrame ?? true
        if !mainFrame {
            // Frames inside a website page load as the website asks (as on Android).
            return ["http", "https", "about", "blob", "data"].contains(scheme) ? .allow : .cancel
        }
        if WebAddress.sameSite(url, web: site) { return .allow }
        if scheme == "blob", isWebsite(url) { return .allow }
        if action.navigationType == .linkActivated || action.navigationType == .other {
            openOutside(url)
        }
        return .cancel
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse) async -> WKNavigationResponsePolicy {
        let attachment = (navigationResponse.response as? HTTPURLResponse)?
            .value(forHTTPHeaderField: "Content-Disposition")?.lowercased().hasPrefix("attachment") ?? false
        if navigationResponse.isForMainFrame && (attachment || !navigationResponse.canShowMIMEType) {
            return .download
        }
        return .allow
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        loadedOnce = true
        onProblem?(nil)
        addressChanged(webView)
    }

    /// A website tab on /login (a full load or the website's own router):
    /// the app hands it a session (`AppModel.signWebsiteIn`, at most once a minute).
    private func addressChanged(_ view: WKWebView) {
        guard view === webView, let site, WebSignIn.isLogin(view.url, web: site) else { return }
        onLogin?()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        failed(error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        failed(error)
    }

    private func failed(_ error: Error) {
        let e = error as NSError
        // A cancelled load (a link sent to Safari, a new load) isn't a problem.
        if e.domain == NSURLErrorDomain && e.code == NSURLErrorCancelled { return }
        if e.domain == "WebKitErrorDomain" && e.code == 102 { return }
        onProblem?(loadedOnce
            ? "The page didn't load. Check your connection and pull down to try again."
            : "The website didn't open at \(site ?? "that address"). Check that it's running, or enter its address.")
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    // MARK: windows

    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for action: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        // No new windows: a website link opens here, any other in Safari.
        if let url = action.request.url, let site {
            if WebAddress.sameSite(url, web: site) {
                webView.load(URLRequest(url: url))
            } else if action.navigationType == .linkActivated || action.navigationType == .other {
                openOutside(url)
            }
        }
        return nil
    }

    private func openOutside(_ url: URL) {
        guard let web = JobFormat.webURL(url.absoluteString) else {
            if ["mailto", "tel"].contains(url.scheme?.lowercased() ?? "") { UIApplication.shared.open(url) }
            return
        }
        UIApplication.shared.open(web)
    }

    private func isWebsite(_ url: URL) -> Bool {
        guard let site else { return false }
        if url.scheme?.lowercased() == "blob" {
            // blob:http://host:3000/uuid belongs to the page that made it.
            let inner = String(url.absoluteString.dropFirst("blob:".count))
            return URL(string: inner).map { WebAddress.sameSite($0, web: site) } ?? false
        }
        return WebAddress.sameSite(url, web: site)
    }

    // MARK: downloads

    static var savedFolder: URL {
        FileManager.default.temporaryDirectory.appendingPathComponent("HireLoop downloads", isDirectory: true)
    }

    static func removeSavedFiles() {
        try? FileManager.default.removeItem(at: savedFolder)
    }

    /// A file name that stays inside the folder: no path, no leading dot, not too long.
    nonisolated static func safeName(_ suggested: String) -> String {
        var name = suggested
            .components(separatedBy: CharacterSet(charactersIn: "/\\:\u{0}"))
            .joined(separator: "-")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        while name.hasPrefix(".") { name.removeFirst() }
        if name.count > 120 { name = String(name.suffix(120)) }
        return name.isEmpty ? "HireLoop file" : name
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String) async -> URL? {
        let folder = WebHolder.savedFolder.appendingPathComponent(UUID().uuidString, isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        } catch {
            return nil
        }
        let url = folder.appendingPathComponent(WebHolder.safeName(suggestedFilename))
        destinations[ObjectIdentifier(download)] = url
        return url
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let url = destinations.removeValue(forKey: ObjectIdentifier(download)) else { return }
        onSaved?(url)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        destinations.removeValue(forKey: ObjectIdentifier(download))
        onProblem?("The file didn't save. Try again.")
    }
}
