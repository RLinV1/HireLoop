import SwiftUI

/// The web app's colors (frontend/src/shared-ui/tokens.css), light and
/// dark (frontend/src/app/theme-dark.css). Each one follows the phone's
/// appearance, as the website in the Documents and Profile tabs does.
enum Brand {
    static let indigo = Color(light: 0x4B3DF5, dark: 0x968EFF)
    static let indigoFill = Color(light: 0x4B3DF5, dark: 0x6256F2)
    static let indigoDark = Color(light: 0x3A2DE0, dark: 0xAAA3FF)
    static let tint = Color(light: 0xEFEDFF, dark: 0x26224F)
    static let ink = Color(light: 0x0E1320, dark: 0xE9EBF1)
    static let muted = Color(light: 0x4A5163, dark: 0xA2AABA)
    static let line = Color(light: 0xE7E9EE, dark: 0x2A2F3A)
    static let well = Color(light: 0xF6F7F9, dark: 0x0F1117)
    /// A card or panel: white, or the dark theme's panel.
    static let panel = Color(light: 0xFFFFFF, dark: 0x171A22)
    static let mint = Color(light: 0x107A52, dark: 0x1A9A69)
    static let mintTint = Color(light: 0xE3F8EF, dark: 0x10291F)
    static let skip = Color(light: 0xC02A3D, dark: 0xF4717E)
    /// A toast: dark on the light page, light on the dark one.
    static let inverse = Color(light: 0x0E1320, dark: 0xE9EBF1)
    static let onInverse = Color(light: 0xFFFFFF, dark: 0x0E1320)
}

extension Color {
    init(hex: UInt32) {
        self.init(uiColor: UIColor(hex: hex))
    }

    /// A color that follows the phone's light or dark appearance.
    init(light: UInt32, dark: UInt32) {
        self.init(uiColor: UIColor { traits in
            UIColor(hex: traits.userInterfaceStyle == .dark ? dark : light)
        })
    }
}

extension UIColor {
    convenience init(hex: UInt32) {
        self.init(
            red: CGFloat((hex >> 16) & 0xFF) / 255,
            green: CGFloat((hex >> 8) & 0xFF) / 255,
            blue: CGFloat(hex & 0xFF) / 255,
            alpha: 1
        )
    }
}

/// A panel with the web app's hairline border.
struct Panel: ViewModifier {
    var fill: Color = Brand.panel
    func body(content: Content) -> some View {
        content
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(fill, in: RoundedRectangle(cornerRadius: 12))
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(Brand.line))
    }
}

extension View {
    func panel(fill: Color = Brand.panel) -> some View { modifier(Panel(fill: fill)) }
}
