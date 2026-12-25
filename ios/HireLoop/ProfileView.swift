import HireLoopCore
import SwiftUI

/// The Profile tab: who is signed in and Sign out on one line, then the
/// website's own Profile page.
struct ProfileView: View {
    @Bindable var model: AppModel
    let account: Account

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Text("Signed in as \(account.email)")
                    .font(.footnote)
                    .foregroundStyle(Brand.muted)
                    .lineLimit(1)
                    .truncationMode(.middle)
                Spacer()
                Button(role: .destructive) { model.signOut() } label: {
                    Text(model.signingOut ? "Signing out…" : "Sign out")
                }
                .disabled(model.signingOut)
                .accessibilityIdentifier("sign-out-button")
            }
            .padding(.horizontal)
            .padding(.vertical, 8)
            Divider()
            WebTab(model: model, holder: model.profile)
        }
    }
}
