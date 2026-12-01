import AppKit
import JavaScriptCore
import ImageIO

final class NativeRenderer {
    private let context: JSContext
    private let scene: JSValue
    private let engine: JSValue
    private let options: [String: NSObject]
    private var paths: [[Any]] = []
    private var marks: [[Any]] = []
    private var fragments: [[Any]] = []
    private var sections: [Section] = []
    private var articles: [Article] = []
    private var articleStorage: NSTextStorage?
    private var articleLayout: NSLayoutManager?
    private var articleContainer: NSTextContainer?
    private var articleTargets: [ArticleTarget] = []
    private var articleLines: [ArticleLine] = []
    private var articleTop: CGFloat = 30
    private var articleLeft: CGFloat = 0
    private var articleWidth: CGFloat = 0
    private var articleHeight: CGFloat = 0
    private var articleScroll: CGFloat = 0
    private var lastArticleScroll: CGFloat = 0
    private var articleAge = 0.0
    private var targetRefresh = 0.0
    private var articleSerial = 100_000
    private var articleIndex = -1
    private var articleSwitchCount = 0
    private var articleImageCount = 0
    private var articleAttachmentCount = 0
    private var articleLargestImageDimension = 0
    private var articleVisibleGlyphCount = 0
    private var articleTableCount = 0
    private var articleError = ""
    private var documentVersion = -1
    private var time = 0.0
    private var font = NSFont.monospacedSystemFont(ofSize: 12, weight: .regular)
    private var colors: [String: NSColor] = [:]
    private var size = NSSize.zero
    private var scale: CGFloat = 0
    private var scrollPacer: JSValue?
    private var attachmentColors: [Int: String] = [:]
    private let palette = ["#7de1eb", "#8edeb1", "#ec87bf", "#eac277"]
    private let textColors = ["heading": "#a0adb6", "meta": "#5c6a75", "cite": "#8a8fa9",
                              "code": "#7ea79b", "command": "#92a8b7", "link": "#819fb2"]
    private let background: String

    private struct Section {
        var items: [[Any]]
        var frame: CGRect
        var image: CGImage
        var previous: CGImage?
        var previousFrame: CGRect?
        var changed: Double
    }

    private struct Article {
        var title: String
        var file: String
    }

    private struct ArticleTarget {
        var id: Int
        var text: String
        var rect: CGRect
        var color: String?
    }

    private struct ArticleLine {
        var glyphs: NSRange
        var rect: CGRect
    }

    init?(web: URL, options: [String: NSObject], seed: UInt32 = .random(in: 1...UInt32.max)) {
        guard let context = JSContext() else { return nil }
        self.context = context
        self.options = options
        resourceURL = web
        background = options["theme"] == "graphite" as NSString ? "#17191d" : "#080a0c"
        context.exceptionHandler = { _, error in NSLog("Web Crawler: %@", error?.toString() ?? "JavaScript error") }
        let files = ["config.js", "content/documents.js", "content/wikipedia.js", "engine/ik.js", "engine/spider.js",
                     "engine/scene.js", "engine/renderer.js"]
        for file in files {
            let sourceURL = web.appendingPathComponent(file)
            guard let source = try? String(contentsOf: sourceURL, encoding: .utf8) else { return nil }
            context.evaluateScript(source, withSourceURL: sourceURL)
        }
        guard let engine = context.objectForKeyedSubscript("Crawler"), !engine.isUndefined,
              let scene = engine.objectForKeyedSubscript("Scene").construct(withArguments: [seed, options]),
              !scene.isUndefined else { return nil }
        self.engine = engine
        self.scene = scene
        articles = readArticles(web: web)
        if articles.isEmpty { NSLog("Web Crawler: no offline article pages loaded") }
    }

    func resize(_ size: NSSize, backing: CGFloat) {
        guard size.width >= 20, size.height >= 20 else { return }
        let scale = min(backing, 2, sqrt(8_000_000 / (size.width * size.height)))
        guard size != self.size || scale != self.scale else { return }
        self.size = size
        self.scale = scale
        let layout = engine.invokeMethod("layout", withArguments: [size.width, size.height, options])
        let fontSize = layout?.objectForKeyedSubscript("font").toDouble() ?? 12.0
        font = NSFont(name: "Menlo-Regular", size: fontSize) ??
            NSFont.monospacedSystemFont(ofSize: fontSize, weight: .regular)
        let glyph = ("M" as NSString).size(withAttributes: [.font: font]).width
        scene.invokeMethod("resize", withArguments: [size.width, size.height, glyph, fontSize])
        sections.removeAll(keepingCapacity: true)
        loadArticle(resource: resourceURL)
        documentVersion = -1
        advance(0)
    }

    func advance(_ dt: Double) {
        guard scale > 0 else { return }
        articleAge += CrawlerFrameDelta(dt)
        if !articleTargets.isEmpty {
            let maxScroll = max(0, articleHeight - size.height + articleTop * 2)
            if let testTravel = ProcessInfo.processInfo.environment["WEB_CRAWLER_TEST_PAGE_SECONDS"].flatMap(Double.init) {
                let travel = testTravel
                let topDwell = 0.25
                let bottomDwell = 0.25
                let progress = min(1, max(0, (articleAge - topDwell) / travel))
                articleScroll = maxScroll * CGFloat(progress)
                if articleAge >= topDwell + travel + bottomDwell {
                    loadArticle(resource: resourceURL)
                }
            } else if let pacer = scrollPacer {
                let scroll = pacer.invokeMethod("update",
                    withArguments: [CrawlerFrameDelta(dt), Double(maxScroll), Double(size.height)])?.toDouble() ?? 0
                articleScroll = CGFloat(min(max(scroll, 0), maxScroll))
                if pacer.objectForKeyedSubscript("done")?.toBool() == true {
                    loadArticle(resource: resourceURL)
                }
            }
            if time - targetRefresh >= 0.18 {
                targetRefresh = time
                updateArticleTargets()
            }
        }
        if !articleTargets.isEmpty {
            scene.invokeMethod("noteScroll", withArguments: [articleScroll - lastArticleScroll])
            lastArticleScroll = articleScroll
        }
        scene.invokeMethod("advance", withArguments: [dt])
        time = scene.objectForKeyedSubscript("time").toDouble()
        let version = Int(scene.objectForKeyedSubscript("version").toInt32())
        if version != documentVersion && articleStorage == nil {
            documentVersion = version
            rebuildDocument()
        }
        for index in sections.indices where time - sections[index].changed >= 0.86 {
            sections[index].previous = nil
            sections[index].previousFrame = nil
        }
        paths = engine.invokeMethod("vectors", withArguments: [scene])?.toArray() as? [[Any]] ?? []
        let effects = engine.invokeMethod("effects", withArguments: [scene])?.toArray() as? [[[Any]]] ?? [[], []]
        marks = effects[0]
        fragments = effects[1]
    }

    private func rebuildDocument() {
        let groups = engine.invokeMethod("nativeDocument", withArguments: [scene])?.toArray() as? [[[Any]]] ?? []
        var result: [Section] = []
        for (index, items) in groups.enumerated() where !items.isEmpty {
            let old = sections.indices.contains(index) ? sections[index] : nil
            if let old, (old.items as NSArray).isEqual(to: items) {
                result.append(old)
                continue
            }
            guard let first = items.first, let last = items.last else { continue }
            let x = number(first[2])
            let y = number(first[3])
            let height = ceil(number(last[3]) - y + font.pointSize * 2)
            let width = min(ceil(size.width - x), ceil(items.map { item in
                let text = item[0] as? String ?? ""
                return number(item[2]) - x + (text as NSString).size(withAttributes: [.font: font]).width + 3
            }.max() ?? 1))
            guard width > 0, height > 0, let canvas = CGContext(data: nil, width: Int(ceil(width * scale)),
                height: Int(ceil(height * scale)), bitsPerComponent: 8, bytesPerRow: 0,
                space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { continue }
            canvas.translateBy(x: 0, y: CGFloat(canvas.height))
            canvas.scaleBy(x: scale, y: -scale)
            NSGraphicsContext.saveGraphicsState()
            NSGraphicsContext.current = NSGraphicsContext(cgContext: canvas, flipped: true)
            for item in items {
                guard let text = item[0] as? String, let kind = item[1] as? String else { continue }
                var attributes: [NSAttributedString.Key: Any] = [.font: font,
                    .foregroundColor: color(textColors[kind] ?? (background == "#080a0c" ? "#77858e" : "#919aa4"))]
                if kind == "link" { attributes[.underlineStyle] = NSUnderlineStyle.single.rawValue }
                (text as NSString).draw(at: CGPoint(x: number(item[2]) - x, y: number(item[3]) - y), withAttributes: attributes)
            }
            NSGraphicsContext.restoreGraphicsState()
            guard let image = canvas.makeImage() else { continue }
            let frame = CGRect(x: x, y: y, width: CGFloat(canvas.width)/scale, height: CGFloat(canvas.height)/scale)
            result.append(Section(items: items, frame: frame, image: image,
                                  previous: old?.image, previousFrame: old?.frame, changed: time))
        }
        sections = result
    }

    private var resourceURL: URL?

    private func loadArticle(resource: URL?) {
        guard let resource, !articles.isEmpty else { return }
        scene.invokeMethod("resetExternalPage", withArguments: [])
        let random = scene.invokeMethod("random", withArguments: [])?.toDouble() ?? Double.random(in: 0..<1)
        var next = min(articles.count - 1, Int(random * Double(articles.count)))
        if articles.count > 1 && next == articleIndex { next = (next + 1) % articles.count }
        if articleIndex >= 0 { articleSwitchCount += 1 }
        articleIndex = next
        let article = articles[next]
        guard var html = readArticleHTML(at: next, resource: resource) else {
            NSLog("Web Crawler: offline article snapshot is unreadable")
            articleStorage = nil
            return
        }
        html = moveInfoboxToEnd(html)
        let assetRoot = resource.appendingPathComponent("content/wiki-assets", isDirectory: true).absoluteString
        html = html.replacingOccurrences(of: "src=\"content/wiki-assets/", with: "src=\"\(assetRoot)")
        html = html.replacingOccurrences(of: "url(\"content/wiki-assets/", with: "url(\"\(assetRoot)")
        let pointSize = max(10, min(17, size.height / 62))
        let imageWidth = max(150, min(460, size.width * 0.38))
        let css = """
        <style>
        html,body{background:#080a0c!important;color:#929da5!important}
        body{font-family:Menlo,monospace!important;font-size:\(pointSize)px!important;line-height:1.34!important;margin:0!important;padding:0!important}
        .mw-parser-output{max-width:none!important;width:100%!important;column-count:1!important;column-width:auto!important}
        p{margin:0 0 0.8em!important} h1,h2,h3,h4{color:#c0cbd2!important;line-height:1.25!important;margin:1.1em 0 0.45em!important}
        a{color:#89b9c8!important;text-decoration:none!important} code,pre,tt{color:#a5c6b6!important;font-family:Menlo,monospace!important}
        table{border-collapse:collapse!important;max-width:100%!important;margin:0.8em 0!important;color:#aeb8bf!important}
        td,th{border:1px solid #30383d!important;padding:0.28em 0.45em!important;background:transparent!important}
        .infobox{float:right!important;width:34%!important;max-width:\(imageWidth)px!important;margin:0 0 1em 1.2em!important}
        img{max-width:\(imageWidth)px!important;max-height:260px!important;height:auto!important;object-fit:contain!important}
        figure,.thumb{max-width:\(imageWidth)px!important;margin:0.7em 1em 0.7em 0!important}
        .navbox,.metadata,.mw-editsection,.noprint{display:none!important}
        </style>
        """
        let wrapped = "<html><head>\(css)</head><body><h1>\(article.title)</h1>\(html)</body></html>"
        guard let data = wrapped.data(using: .utf8) else { return }
        let imported: NSAttributedString
        do {
            imported = try NSAttributedString(data: data,
                options: [.documentType: NSAttributedString.DocumentType.html,
                          .characterEncoding: String.Encoding.utf8.rawValue,
                          .baseURL: resource], documentAttributes: nil)
        } catch {
            articleError = String(describing: error)
            NSLog("Web Crawler: could not import offline article HTML: %@", articleError)
            articleStorage = nil
            return
        }
        let text = NSMutableAttributedString(attributedString: imported)
        let baseColor = color("#929da5")
        let headingColor = color("#c0cbd2")
        let linkColor = color("#89b9c8")
        let codeColor = color("#a5c6b6")
        text.enumerateAttributes(in: NSRange(location: 0, length: text.length)) { attributes, range, _ in
            let oldFont = attributes[.font] as? NSFont ?? NSFont.monospacedSystemFont(ofSize: pointSize, weight: .regular)
            let isBold = oldFont.fontDescriptor.symbolicTraits.contains(.bold)
            let isCode = oldFont.familyName?.lowercased().contains("mono") == true || oldFont.fontName.lowercased().contains("mono")
            let foreground = attributes[.link] != nil ? linkColor : (isCode ? codeColor : (isBold ? headingColor : baseColor))
            text.addAttribute(.foregroundColor, value: foreground, range: range)
            text.removeAttribute(.backgroundColor, range: range)
        }
        let manager = NSLayoutManager()
        let container = NSTextContainer(containerSize: NSSize(width: max(100, size.width * 0.88), height: 10_000_000))
        container.lineFragmentPadding = 0
        manager.addTextContainer(container)
        let storage = NSTextStorage(attributedString: text)
        storage.addLayoutManager(manager)
        articleImageCount = 0
        articleAttachmentCount = 0
        articleLargestImageDimension = 0
        articleTableCount = html.components(separatedBy: "<table").count - 1
        if text.length > 0 {
            text.enumerateAttribute(.attachment, in: NSRange(location: 0, length: text.length)) { value, range, _ in
                guard let attachment = value as? NSTextAttachment else { return }
                articleAttachmentCount += 1
                guard let data = attachment.fileWrapper?.regularFileContents ?? attachment.image?.tiffRepresentation,
                      let source = CGImageSourceCreateWithData(data as CFData, nil) else { return }
                let options = [kCGImageSourceCreateThumbnailFromImageAlways: true,
                               kCGImageSourceCreateThumbnailWithTransform: true,
                               kCGImageSourceThumbnailMaxPixelSize: 900] as CFDictionary
                guard let bitmap = CGImageSourceCreateThumbnailAtIndex(source, 0, options) else { return }
                if let sampled = dominantColor(of: bitmap) { attachmentColors[range.location] = sampled }
                let width = CGFloat(bitmap.width), height = CGFloat(bitmap.height)
                let firstImage = articleAttachmentCount == 1
                let maxWidth = firstImage ? min(imageWidth, 320) : imageWidth
                let maxHeight: CGFloat = firstImage ? 150 : 260
                let factor = min(1, maxWidth / width, maxHeight / height)
                attachment.image = NSImage(cgImage: bitmap, size: NSSize(width: width, height: height))
                attachment.bounds = CGRect(x: 0, y: 0, width: width * factor, height: height * factor)
                articleImageCount += 1
                articleLargestImageDimension = max(articleLargestImageDimension, bitmap.width, bitmap.height)
            }
        }
        manager.invalidateLayout(forCharacterRange: NSRange(location: 0, length: text.length), actualCharacterRange: nil)
        manager.ensureLayout(for: container)
        let used = manager.usedRect(for: container)
        articleStorage = storage
        articleLayout = manager
        articleContainer = container
        articleLeft = size.width * 0.06
        articleTop = max(24, size.height * 0.035)
        articleWidth = min(size.width * 0.88, used.width)
        articleHeight = max(used.height, size.height)
        articleScroll = 0
        lastArticleScroll = 0
        articleAge = 0
        targetRefresh = -1
        sections.removeAll(keepingCapacity: true)
        attachmentColors.removeAll(keepingCapacity: true)
        buildArticleTargets()
        updateArticleTargets()
        documentVersion = Int(scene.objectForKeyedSubscript("version").toInt32())
        let pace = (options["scroll"] as? NSNumber)?.doubleValue ?? 1
        let seed = scene.invokeMethod("random", withArguments: [])?.toDouble() ?? Double.random(in: 0..<1)
        scrollPacer = engine.invokeMethod("scrollPacer", withArguments: [Int((seed * 4_294_967_296.0).truncatingRemainder(dividingBy: 4_294_967_296.0)), pace])
        resourceURL = resource
    }

    private func readArticles(web: URL) -> [Article] {
        guard let data = try? Data(contentsOf: web.appendingPathComponent("content/wikipedia-index.json")),
              let values = (try? JSONSerialization.jsonObject(with: data)) as? [[String: String]] else { return [] }
        return values.compactMap { row in
            guard let title = row["title"], let file = row["file"] else { return nil }
            return Article(title: title, file: file)
        }
    }

    private func readArticleHTML(at index: Int, resource: URL) -> String? {
        guard articles.indices.contains(index) else { return nil }
        return try? String(contentsOf: resource.appendingPathComponent("content").appendingPathComponent(articles[index].file),
                           encoding: .utf8)
    }

    private func moveInfoboxToEnd(_ html: String) -> String {
        let source = html as NSString
        guard let openingPattern = try? NSRegularExpression(
            pattern: "<table\\b[^>]*\\bclass\\s*=\\s*\"[^\"]*\\binfobox\\b[^\"]*\"[^>]*>",
            options: [.caseInsensitive]),
              let opening = openingPattern.firstMatch(in: html, range: NSRange(location: 0, length: source.length)) else {
            return html
        }
        let tablePattern = try? NSRegularExpression(pattern: "</?table\\b[^>]*>", options: [.caseInsensitive])
        let tail = NSRange(location: NSMaxRange(opening.range), length: source.length - NSMaxRange(opening.range))
        var depth = 1
        var end = NSMaxRange(opening.range)
        for match in tablePattern?.matches(in: html, range: tail) ?? [] {
            let tag = source.substring(with: match.range).lowercased()
            depth += tag.hasPrefix("</") ? -1 : 1
            end = NSMaxRange(match.range)
            if depth == 0 { break }
        }
        guard depth == 0 else { return html }
        let range = NSRange(location: opening.range.location, length: end - opening.range.location)
        let table = source.substring(with: range)
        let before = source.substring(to: range.location)
        let after = source.substring(from: NSMaxRange(range))
        return before + after + "<section class=\"deferred-infobox\">" + table + "</section>"
    }

    private func buildArticleTargets() {
        guard let manager = articleLayout, let container = articleContainer, let storage = articleStorage else { return }
        articleTargets.removeAll(keepingCapacity: true)
        articleLines.removeAll(keepingCapacity: true)
        let glyphRange = manager.glyphRange(for: container)
        manager.enumerateLineFragments(forGlyphRange: glyphRange) { [weak self] lineRect, _, _, lineGlyphs, _ in
            guard let self, lineRect.width > 1, lineRect.height > 0 else { return }
            self.articleLines.append(ArticleLine(glyphs: lineGlyphs, rect: lineRect))
            let chars = manager.characterRange(forGlyphRange: lineGlyphs, actualGlyphRange: nil)
            let value = storage.string as NSString
            var offset = chars.location
            let end = NSMaxRange(chars)
            while offset < end {
                let length = min(34, end - offset)
                let range = NSRange(location: offset, length: length)
                let part = value.substring(with: range).trimmingCharacters(in: .whitespacesAndNewlines)
                if !part.isEmpty {
                    let glyphs = manager.glyphRange(forCharacterRange: range, actualCharacterRange: nil)
                    let rect = manager.boundingRect(forGlyphRange: glyphs, in: container)
                    if rect.width > 1 && rect.height > 1 {
                        self.articleSerial += 1
                        let color = self.articleColor(forRange: NSRange(location: offset, length: length))
                        self.articleTargets.append(ArticleTarget(id: self.articleSerial, text: part, rect: rect, color: color))
                    }
                }
                offset += length
            }
        }
    }

    private func articleColor(forRange range: NSRange) -> String? {
        for (location, sampled) in attachmentColors where NSLocationInRange(location, range) { return sampled }
        guard let storage = articleStorage, storage.length > 0,
              range.location < storage.length,
              let foreground = storage.attribute(.foregroundColor, at: range.location, effectiveRange: nil) as? NSColor
        else { return nil }
        guard let hex = hexColor(foreground), !["#929da5", "#919aa4"].contains(hex) else { return nil }
        return hex
    }

    private func hexColor(_ color: NSColor) -> String? {
        guard let rgb = color.usingColorSpace(.sRGB) else { return nil }
        let channel = { String(Int(round($0 * 255)), radix: 16).padding(toLength: 2, withPad: "0", startingAt: 0) }
        return "#" + channel(rgb.redComponent) + channel(rgb.greenComponent) + channel(rgb.blueComponent)
    }

    private func dominantColor(of image: CGImage) -> String? {
        let side = 10
        guard let context = CGContext(data: nil, width: side, height: side, bitsPerComponent: 8,
            bytesPerRow: side * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        context.interpolationQuality = .medium
        context.draw(image, in: CGRect(x: 0, y: 0, width: side, height: side))
        guard let data = context.data else { return nil }
        let pixels = data.bindMemory(to: UInt8.self, capacity: side * side * 4)
        var red = 0.0, green = 0.0, blue = 0.0, weight = 0.0
        for index in stride(from: 0, to: side * side * 4, by: 4) {
            let r = Double(pixels[index]) / 255, g = Double(pixels[index + 1]) / 255,
                b = Double(pixels[index + 2]) / 255
            let peak = max(r, g, b), low = min(r, g, b)
            let saturation = peak <= 0 ? 0 : (peak - low) / peak
            let contribution = saturation * saturation
            if contribution > 0.02 { red += r * contribution; green += g * contribution; blue += b * contribution; weight += contribution }
        }
        guard weight > 14 else { return nil }
        let lighten = { $0 + (1 - $0) * 0.4 }
        let channel = { String(Int(round($0 * 255)), radix: 16).padding(toLength: 2, withPad: "0", startingAt: 0) }
        return "#" + channel(lighten(red / weight)) + channel(lighten(green / weight)) + channel(lighten(blue / weight))
    }

    private func updateArticleTargets() {
        guard !articleTargets.isEmpty else { return }
        let viewport = CGRect(x: 0, y: -120, width: size.width,
                              height: size.height + 240)
        let values: [[String: Any]] = articleTargets.compactMap { target in
            let rect = target.rect.offsetBy(dx: articleLeft, dy: articleTop - articleScroll)
            guard rect.intersects(viewport) else { return nil }
            return ["id": target.id, "text": target.text, "left": rect.minX, "top": rect.minY,
                    "w": rect.width, "h": rect.height, "color": target.color ?? ""]
        }
        guard let payload = JSValue(object: values, in: context) else { return }
        scene.invokeMethod("setExternalTargets", withArguments: [payload])
    }

    private func drawArticle(in ctx: CGContext) {
        guard let manager = articleLayout, let container = articleContainer else { return }
        let origin = CGPoint(x: articleLeft, y: articleTop - articleScroll)
        let visible = CGRect(x: 0, y: articleScroll, width: container.containerSize.width, height: size.height)
        let lines = articleLines.filter { $0.rect.intersects(visible) }
        articleVisibleGlyphCount = lines.reduce(0) { $0 + $1.glyphs.length }
        ctx.saveGState()
        ctx.clip(to: CGRect(origin: .zero, size: size))
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(cgContext: ctx, flipped: true)
        for line in lines {
            manager.drawBackground(forGlyphRange: line.glyphs, at: origin)
            manager.drawGlyphs(forGlyphRange: line.glyphs, at: origin)
        }
        NSGraphicsContext.restoreGraphicsState()
        ctx.restoreGState()
    }

    func draw(in ctx: CGContext, bounds: NSRect) {
        ctx.setFillColor(color(background).cgColor)
        ctx.fill(bounds)
        if articleStorage != nil { drawArticle(in: ctx) }
        for section in sections {
            if let previous = section.previous, let frame = section.previousFrame {
                let blend = min(1, (time - section.changed) / 0.86)
                draw(previous, at: frame, opacity: 1 - blend, in: ctx)
                draw(section.image, at: section.frame, opacity: blend, in: ctx)
            } else {
                draw(section.image, at: section.frame, opacity: 1, in: ctx)
            }
        }
        for mark in marks {
            let rect = CGRect(x: number(mark[1]), y: number(mark[2]), width: number(mark[3]), height: number(mark[4]))
            let ink = color(mark[5] as? String ?? palette[0])
            if number(mark[6]) > 0 {
                let opacity = number(mark[7])
                ctx.setFillColor(color(background).cgColor)
                ctx.fill(rect)
                let progress = 1 - min(1, opacity / 0.77)
                let clippedWidth = rect.width * max(0.08, 1 - progress * 0.92)
                let tornEdge = CGRect(x: rect.minX, y: rect.minY, width: clippedWidth, height: rect.height)
                ctx.setFillColor(ink.cgColor.copy(alpha: min(0.52, opacity))!)
                ctx.fill(tornEdge)
                ctx.setStrokeColor(ink.cgColor.copy(alpha: min(1, opacity * 2))!)
                ctx.setLineWidth(1)
                ctx.stroke(tornEdge.insetBy(dx: 0.5, dy: 0.5))
            } else {
                ctx.setStrokeColor(ink.cgColor)
                ctx.setFillColor(ink.cgColor.copy(alpha: 0.13)!)
                ctx.fill(rect.insetBy(dx: -2, dy: -2))
                ctx.setLineWidth(1)
                ctx.stroke(rect.insetBy(dx: -2, dy: -2))
            }
        }
        ctx.setLineJoin(.round)
        ctx.setLineCap(.round)
        for entry in paths {
            guard let stroke = entry[0] as? String, let points = entry[3] as? [NSNumber],
                  let fill = entry[5] as? String, points.count >= 4 else { continue }
            ctx.setAlpha(number(entry[2]))
            ctx.setLineWidth(number(entry[1]))
            ctx.setStrokeColor(color(stroke).cgColor)
            ctx.beginPath()
            ctx.move(to: CGPoint(x: points[0].doubleValue, y: points[1].doubleValue))
            for i in stride(from: 2, to: points.count, by: 2) {
                ctx.addLine(to: CGPoint(x: points[i].doubleValue, y: points[i+1].doubleValue))
            }
            if number(entry[4]) > 0 { ctx.closePath() }
            if fill.isEmpty { ctx.strokePath() }
            else {
                ctx.setFillColor(color(fill).cgColor)
                ctx.drawPath(using: .fillStroke)
            }
        }
        ctx.setAlpha(1)
        for fragment in fragments {
            guard let text = fragment[1] as? String else { continue }
            let ink = color(fragment[7] as? String ?? palette[0])
            let attributes: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: ink]
            let dimensions = (text as NSString).size(withAttributes: attributes)
            let rect = CGRect(x: -2, y: -1, width: dimensions.width + 4, height: dimensions.height + 2)
            ctx.saveGState()
            ctx.translateBy(x: number(fragment[2]), y: number(fragment[3]))
            ctx.rotate(by: number(fragment[5]))
            ctx.scaleBy(x: number(fragment[4]), y: number(fragment[4]))
            ctx.setAlpha(number(fragment[6]))
            let glitch = number(fragment[8])
            if glitch > 0 { ctx.clip(to: rect.offsetBy(dx: 0, dy: dimensions.height * 0.1 * glitch)) }
            ctx.setFillColor(color(background).cgColor)
            ctx.fill(rect)
            ctx.setStrokeColor(ink.cgColor)
            ctx.setLineWidth(0.65)
            ctx.stroke(rect)
            (text as NSString).draw(at: .zero, withAttributes: attributes)
            ctx.restoreGState()
        }
    }

    private func draw(_ image: CGImage, at frame: CGRect, opacity: Double, in ctx: CGContext) {
        ctx.saveGState()
        ctx.setAlpha(opacity)
        ctx.translateBy(x: frame.minX, y: frame.maxY)
        ctx.scaleBy(x: 1, y: -1)
        ctx.draw(image, in: CGRect(origin: .zero, size: frame.size))
        ctx.restoreGState()
    }

    private func number(_ value: Any) -> Double { (value as? NSNumber)?.doubleValue ?? 0 }

    private func color(_ key: String) -> NSColor {
        if let color = colors[key] { return color }
        let rgb = UInt32(key.dropFirst(), radix: 16) ?? 0
        let color = NSColor(srgbRed: Double((rgb >> 16) & 255)/255, green: Double((rgb >> 8) & 255)/255,
                            blue: Double(rgb & 255)/255, alpha: 1)
        colors[key] = color
        return color
    }

    var diagnostics: [String: Int] {
        let values = ["tears", "launches", "revisions"]
        var result = Dictionary(uniqueKeysWithValues: values.map { key in
            (key, Int(scene.objectForKeyedSubscript(key).toInt32()))
        })
        result["fragments"] = fragments.count
        result["ranges"] = articleTargets.count
        result["articleCharacters"] = articleStorage?.length ?? 0
        result["articleImages"] = articleImageCount
        result["articleAttachments"] = articleAttachmentCount
        result["articleLargestImageDimension"] = articleLargestImageDimension
        result["articleVisibleGlyphs"] = articleVisibleGlyphCount
        result["articleLineCount"] = articleLines.count
        result["articleFirstLineY"] = Int(articleLines.first?.rect.minY ?? -1)
        result["articleLastLineY"] = Int(articleLines.last?.rect.minY ?? -1)
        result["articleScroll"] = Int(articleScroll)
        result["articleViewportHeight"] = Int(size.height)
        result["articleFirstLineHeight"] = Int(articleLines.first?.rect.height ?? -1)
        result["articleFirstLineWidth"] = Int(articleLines.first?.rect.width ?? -1)
        result["articleTables"] = articleTableCount
        result["articleCount"] = articles.count
        result["articleSwitchCount"] = articleSwitchCount
        result["articleError"] = articleError.isEmpty ? 0 : 1
        return result
    }
}

private func CrawlerFrameDelta(_ value: Double) -> Double { min(0.075, max(0, value)) }
