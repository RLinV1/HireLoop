import HireLoopCore
import SwiftUI
import WebKit

/// A website tab (Documents, Profile): the website itself in its phone
/// layout, opened on the holder's page, with every other page of the web app
/// a link away. Its own sign-in is the website's (email and password; Google
/// refuses in-app views).
struct WebTab: View {
    @Bindable var model: AppModel
    let holder: WebHolder
    @State private var problem: String?

    var body: some View {
        if let site = model.webAddress {
            WebsiteView(holder: holder, site: site) { problem = $0 }
                .ignoresSafeArea(edges: .bottom)
                .overlay(alignment: .top) {
                    if let problem {
                        VStack(alignment: .leading, spacing: 8) {
                            Text(problem).font(.subheadline)
                            HStack {
                                Button("Try again") {
                                    self.problem = nil
                                    holder.reload()
                                }
                                .buttonStyle(.borderedProminent)
                                .tint(Brand.indigoFill)
                                Button("Change address") {
                                    self.problem = nil
                                    model.forgetWebAddress()
                                }
                                .buttonStyle(.bordered)
                            }
                        }
                        .panel()
                        .padding()
                        .accessibilityIdentifier("web-problem")
                    }
                }
        } else {
            WebAddressPrompt(model: model, guess: model.savedAddress)
        }
    }
}

struct WebsiteView: UIViewRepresentable {
    let holder: WebHolder
    let site: String
    let onProblem: (String?) -> Void

    func makeUIView(context: Context) -> UIView {
        let box = UIView()
        place(in: box)
        return box
    }

    func updateUIView(_ box: UIView, context: Context) {
        place(in: box)
    }

    /// The holder's one view, moved into this container (SwiftUI may make a new container for the tab).
    private func place(in box: UIView) {
        holder.onProblem = onProblem
        let web = holder.view(for: site)
        guard web.superview !== box else { return }
        web.removeFromSuperview()
        web.frame = box.bounds
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        box.addSubview(web)
    }
}

/// Asked when the API named no website the phone can open, or the user wants another.
struct WebAddressPrompt: View {
    let model: AppModel
    let guess: String
    @State private var input = ""
    @State private var error: String?

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("http://192.168.1.20:3000", text: $input)
                        .keyboardType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .onSubmit(save)
                        .accessibilityIdentifier("web-address-field")
                } header: {
                    Text("HireLoop website address")
                } footer: {
                    Text("The address you open HireLoop at in a browser. On a home server it is usually the API's address with port 3000.")
                }
                if let error {
                    Text(error).foregroundStyle(Brand.skip)
                }
                Button("Open the website", action: save)
                    .accessibilityIdentifier("web-address-save")
            }
            .navigationTitle("HireLoop")
        }
        .onAppear {
            if input.isEmpty, let host = URLComponents(string: guess)?.host, let scheme = URLComponents(string: guess)?.scheme {
                let shown = host.contains(":") ? "[\(host)]" : host
                input = "\(scheme)://\(shown):3000"
            }
        }
    }

    private func save() {
        error = model.setWebAddress(input)
    }
}
