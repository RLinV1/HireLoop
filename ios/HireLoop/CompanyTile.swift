import HireLoopCore
import ImageIO
import SwiftUI
import UIKit

/// The card's company tile: the company's first letter, replaced by its logo
/// when the user's own server keeps one (`HireLoopCore/Logo.swift`), as the
/// Android and desktop apps do. The logo is named "<company> logo" as on
/// Android; the letter is hidden from VoiceOver, as the name is next to it.
struct CompanyTile: View {
    let card: JobCard
    let logos: LogoCache?
    @State private var image: UIImage?

    var body: some View {
        Group {
            if let image {
                Image(uiImage: image)
                    .resizable()
                    .interpolation(.high)
                    .scaledToFit()
                    .padding(7)
                    .frame(width: 48, height: 48)
                    .background(Color.white, in: Circle())
                    .overlay(Circle().stroke(Brand.tint, lineWidth: 1))
                    .accessibilityLabel("\(card.company) logo")
                    .accessibilityIdentifier("company-logo")
            } else {
                Text(JobFormat.initial(card.company))
                    .font(.title2.bold())
                    .foregroundStyle(Brand.indigoDark)
                    .frame(width: 48, height: 48)
                    .background(Brand.tint, in: Circle())
                    .accessibilityHidden(true)
            }
        }
        .task(id: card.id) {
            image = nil
            guard let logos, let domain = card.companyDomain, let data = await logos.logo(domain) else { return }
            image = LogoImage.decode(data, maxSide: 144)
        }
    }
}

/// Draws a logo small without decoding it at full size first, and refuses
/// one whose pixel count is huge before anything is allocated for it.
enum LogoImage {
    static let maxPixels = 4096 * 4096

    static func decode(_ data: Data, maxSide: Int) -> UIImage? {
        let noCache = [kCGImageSourceShouldCache: false] as CFDictionary
        guard let source = CGImageSourceCreateWithData(data as CFData, noCache),
              CGImageSourceGetCount(source) > 0,
              let props = CGImageSourceCopyPropertiesAtIndex(source, 0, noCache) as? [CFString: Any],
              let width = (props[kCGImagePropertyPixelWidth] as? NSNumber)?.intValue,
              let height = (props[kCGImagePropertyPixelHeight] as? NSNumber)?.intValue,
              width > 0, height > 0, width <= maxPixels / height else { return nil }
        let options = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceThumbnailMaxPixelSize: maxSide,
        ] as [CFString: Any] as CFDictionary
        guard let cg = CGImageSourceCreateThumbnailAtIndex(source, 0, options) else { return nil }
        return UIImage(cgImage: cg)
    }
}
