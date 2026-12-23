import SwiftUI

/// The extension's and the web app's colors (frontend/src/shared-ui/tokens.css).
enum Brand {
    static let indigo = Color(hex: 0x4B3DF5)
    static let indigoDark = Color(hex: 0x3A2DE0)
    static let tint = Color(hex: 0xEFEDFF)
    static let ink = Color(hex: 0x0E1320)
    static let muted = Color(hex: 0x4A5163)
    static let line = Color(hex: 0xE7E9EE)
    static let well = Color(hex: 0xF6F7F9)
    static let mint = Color(hex: 0x14C08A)
    static let mintTint = Color(hex: 0xE3F8EF)
    static let skip = Color(hex: 0xD64545)
}

extension Color {
    init(hex: UInt32) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255,
            opacity: 1
        )
    }
}

/// A white panel with the web app's hairline border.
struct Panel: ViewModifier {
    var fill: Color = .white
    func body(content: Content) -> some View {
        content
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(fill, in: RoundedRectangle(cornerRadius: 12))
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(Brand.line))
    }
}

extension View {
    func panel(fill: Color = .white) -> some View { modifier(Panel(fill: fill)) }
}
