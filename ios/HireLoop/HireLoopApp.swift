import HireLoopCore
import SwiftUI

@main
struct HireLoopApp: App {
    @State private var model = AppModel()

    var body: some Scene {
        WindowGroup {
            RootView(model: model)
                .tint(Brand.indigo)
                .toggleStyle(SwitchToggleStyle(tint: Brand.indigoFill))
        }
    }
}

struct RootView: View {
    @Bindable var model: AppModel

    var body: some View {
        switch model.screen {
        case .starting:
            ProgressView().controlSize(.large)
        case .signIn:
            SignInView(model: model)
        case let .offline(why):
            OfflineView(model: model, why: why)
        case let .signedIn(account):
            MainTabs(model: model, account: account)
        }
    }
}

struct MainTabs: View {
    @Bindable var model: AppModel
    let account: Account

    var body: some View {
        // Swipe is the main screen (Raymond, 2026-12-23); the bottom tabs are how the user moves
        // between views. The same four as on Android.
        TabView(selection: $model.tab) {
            SwipeView(model: model)
                .tabItem { Label("Swipe", systemImage: "rectangle.stack") }
                .tag(Tab.swipe)
            AutoApplyView(model: model)
                .tabItem { Label("Auto Apply", systemImage: "bolt") }
                .tag(Tab.autoApply)
            WebTab(model: model, holder: model.documents)
                .tabItem { Label("Documents", systemImage: "doc.text") }
                .tag(Tab.documents)
            ProfileView(model: model, account: account)
                .tabItem { Label("Profile", systemImage: "person.crop.circle") }
                .tag(Tab.profile)
        }
        .onChange(of: model.tab) { _, tab in
            if tab == .autoApply {
                model.refreshStats()
                model.refreshAutoApply()
            }
        }
        // Back from the background, perhaps hours later: an empty deck looks for new matches.
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.willEnterForegroundNotification)) { _ in
            model.cameBack()
        }
        .sheet(item: $model.savedFile) { file in
            ShareSheet(items: [file.url])
        }
    }
}

/// The share sheet, where a file the website saved goes to Files or another app.
struct ShareSheet: UIViewControllerRepresentable {
    let items: [Any]
    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }
    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}

struct OfflineView: View {
    let model: AppModel
    let why: String

    var body: some View {
        VStack(spacing: 16) {
            Image(systemName: "wifi.exclamationmark")
                .font(.system(size: 44))
                .foregroundStyle(Brand.muted)
            Text("Can't reach HireLoop").font(.title2.bold())
            Text(why)
                .multilineTextAlignment(.center)
                .foregroundStyle(Brand.muted)
            Text(model.savedAddress).font(.footnote).foregroundStyle(Brand.muted)
            Button("Try again") { model.retry() }
                .buttonStyle(.borderedProminent)
                .tint(Brand.indigoFill)
                .accessibilityIdentifier("retry-button")
            Button("Sign out", role: .destructive) { model.signOut() }
                .disabled(model.signingOut)
        }
        .padding(32)
    }
}
