import HireLoopCore
import SwiftUI

struct SignInView: View {
    @Bindable var model: AppModel
    @State private var address = ""
    @State private var email = ""
    /// Only in memory: never saved with the app's state.
    @State private var password = ""
    @FocusState private var focus: Field?

    enum Field { case address, email, password }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("http://192.168.1.20:8000", text: $address)
                        .keyboardType(.URL)
                        .textContentType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .focused($focus, equals: .address)
                        .submitLabel(.next)
                        .onSubmit { focus = .email }
                        .accessibilityIdentifier("address-field")
                } header: {
                    Text("HireLoop API address")
                } footer: {
                    Text("The address the extension uses. Plain http:// works only on your home network; anything else needs https://.")
                }
                Section {
                    TextField("Email", text: $email)
                        .keyboardType(.emailAddress)
                        .textContentType(.username)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .focused($focus, equals: .email)
                        .submitLabel(.next)
                        .onSubmit { focus = .password }
                        .accessibilityIdentifier("email-field")
                    SecureField("Password", text: $password)
                        .textContentType(.password)
                        .focused($focus, equals: .password)
                        .submitLabel(.go)
                        .onSubmit(submit)
                        .accessibilityIdentifier("password-field")
                } footer: {
                    Text("Use an applicant account. If you signed up with Google, LinkedIn or GitHub, set a password in the web app first.")
                }
                if let error = model.signInError {
                    Section {
                        Text(error)
                            .foregroundStyle(Brand.skip)
                            .accessibilityIdentifier("sign-in-error")
                    }
                }
                Section {
                    Button(action: submit) {
                        HStack {
                            Spacer()
                            if model.signInBusy { ProgressView() } else { Text("Sign in").bold() }
                            Spacer()
                        }
                    }
                    .disabled(model.signInBusy)
                    .accessibilityIdentifier("sign-in-button")
                }
            }
            .navigationTitle("HireLoop")
        }
        .onAppear {
            if address.isEmpty { address = model.savedAddress }
        }
    }

    private func submit() {
        focus = nil
        model.signIn(address: address, email: email, password: password)
    }
}
