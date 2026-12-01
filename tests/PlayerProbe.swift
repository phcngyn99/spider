import AppKit
import WebKit

@main
enum PlayerProbe {
    static func pump(_ seconds: Double) {
        let deadline = Date().addingTimeInterval(seconds)
        let app = NSApplication.shared
        while Date() < deadline {
            if let event = app.nextEvent(matching: .any, until: Date().addingTimeInterval(0.05),
                                         inMode: .default, dequeue: true) {
                app.sendEvent(event)
            }
        }
    }

    static func main() {
        setbuf(stdout, nil)
        _ = NSApplication.shared

        let html = "<html><head><title>t</title></head><body><img srcset=\"//x 2x\" src=\"a.png\"></body></html>"
        let hardened = String(data: LibrarySchemeHandler.harden(Data(html.utf8)), encoding: .utf8) ?? ""
        precondition(hardened.contains("Content-Security-Policy"), "CSP not injected")
        precondition(hardened.range(of: "<head><meta") != nil, "CSP not placed after <head>")
        precondition(!hardened.contains("srcset="), "srcset not stripped")
        precondition(hardened.contains("src=\"a.png\""), "harden damaged the img element")
        let svg = Data("<?xml version=\"1.0\"?><svg xmlns=\"http://www.w3.org/2000/svg\"></svg>".utf8)
        precondition(LibrarySchemeHandler.mimeType(for: URL(fileURLWithPath: "icon.php"), data: svg) == "image/svg+xml",
                     "SVG media saved with a .php extension must keep its SVG MIME type")
        let library = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
            .appendingPathComponent("dist/Web Crawler.saver/Contents/Resources/web/offline-library", isDirectory: true)
        let original = try? String(contentsOf: library.appendingPathComponent("Dark (TV series) - Wikipedia.html"), encoding: .utf8)
        precondition(original?.contains("srcset=") == true, "original file must keep its srcset attributes")
        precondition(LibrarySchemeHandler.harden(Data(original!.utf8)).count > 0, "harden failed on real page")

        let handler = LibrarySchemeHandler(library: library)
        let article = handler.resolvedPath("/Dark (TV series) - Wikipedia.html")
        precondition(article?.hasSuffix("Dark (TV series) - Wikipedia.html") == true, "handler must serve the article")
        precondition(handler.resolvedPath("/Dark (TV series) - Wikipedia_files/load.php")?.hasSuffix("load.php") == true,
                     "handler must serve companion files")
        precondition(handler.resolvedPath("/../etc/passwd") == nil, "handler must block traversal")
        precondition(handler.resolvedPath("/..%2F..%2Fetc%2Fpasswd") == nil, "handler must block encoded traversal")
        precondition(handler.resolvedPath("/../../private/etc/passwd") == nil, "handler must block nested traversal")
        let missing = handler.resolvedPath("/wikipedia-index.json")
        precondition(missing == nil || missing!.hasPrefix(library.path), "handler escaped the library root")

        var articles = Library.articles(in: library)
        precondition(articles.count >= 1, "library scan found no articles")
        precondition(articles.contains { $0.title == "Dark (TV series)" }, "library title parsing failed")
        if let requested = ProcessInfo.processInfo.environment["WEB_CRAWLER_PROBE_ARTICLE"] {
            articles = articles.filter { $0.title.localizedCaseInsensitiveCompare(requested) == .orderedSame }
            precondition(!articles.isEmpty, "requested article missing from bundled library: \(requested)")
        }
        let pool = Library.pool(from: articles, limit: 0, shuffle: true, random: { 0.5 })
        precondition(Library.pick(from: pool, after: pool.first) != nil, "library pick failed")
        if pool.count > 1 {
            precondition(Library.next(after: pool.first, in: pool) != pool.first, "sequential order failed")
        }
        print("Library: \(articles.count) article(s): \(articles.map { $0.title }.joined(separator: " | "))")

        let snapshotOnly = ProcessInfo.processInfo.environment["WEB_CRAWLER_PROBE_SNAPSHOT_ONLY"] != nil
        let frame = snapshotOnly ? NSRect(x: 0, y: 0, width: 1920, height: 1080)
                                 : NSRect(x: 0, y: 0, width: 1440, height: 900)
        let parent = NSView(frame: frame)
        let testSource = LibraryArticleSource(root: library, articles: articles, kind: "test")
        let options = ["count": 1 as NSObject, "fps": 30 as NSObject, "scroll": 1.0 as NSObject,
                       "theme": "dark" as NSObject, "speed": 1 as NSObject] as [String: NSObject]
        let player = ArticlePlayer(parent: parent, resource: URL(fileURLWithPath: "Resources/web"),
                                   options: options, seed: 4242, instanceID: "probe", source: testSource) {
            fatalError("Library fallback triggered unexpectedly")
        }
        player.start()
        let driver = Timer.scheduledTimer(withTimeInterval: 1.0 / 30.0, repeats: true) { _ in
            player.crawlerTick(NSNumber(value: Date().timeIntervalSince1970 * 1000))
        }
        RunLoop.main.add(driver, forMode: .common)

        if snapshotOnly {
            let deadline = Date().addingTimeInterval(15)
            while Date() < deadline && (player.diagnostics["targets"] ?? 0) < 300 { pump(0.25) }
            let targetCount = player.diagnostics["targets"] ?? 0
            precondition(targetCount >= 300, "bundled Wikipedia page did not build DOM targets: \(player.diagnostics)")
            let output = "dist/wikipedia-layout-compare.png"
            player.crawlerSnapshot(output as NSString)
            pump(2)
            precondition(FileManager.default.fileExists(atPath: output), "WKWebView comparison capture missing")
            print("Bundled page snapshot: \(player.currentTitle ?? "?"); targets=\(targetCount); \(output)")
            player.stop()
            return
        }

        var stats: [String: Int] = [:]
        var settled = false
        for _ in 0..<120 {
            pump(0.5)
            stats = player.diagnostics
            if (stats["targets"] ?? 0) > 300 && (stats["spiders"] ?? 0) >= 1 { settled = true; break }
        }
        precondition(settled, "overlay never reported targets/spiders: \(stats)")
        if ProcessInfo.processInfo.environment["WEB_CRAWLER_PROBE_CRAWL"] != nil {
            let deadline = Date().addingTimeInterval(32)
            while Date() < deadline && (player.diagnostics["engineTime"] ?? 0) < 28_000 {
                pump(0.25)
            }
            let result = player.diagnostics
            precondition((result["engineTime"] ?? 0) >= 28_000 && (result["scrollY"] ?? 0) > 150,
                         "article did not animate and scroll during crawl: \(result)")
            precondition((result["crawlSpanX"] ?? 0) >= 450 && (result["tears"] ?? 0) >= 6,
                         "crawl lacked lateral travel or repeated word grabs: \(result)")
            print("Crawl probe: PASS; spanX=\(result["crawlSpanX"]!) tears=\(result["tears"]!) scroll=\(result["scrollY"]!) engineMs=\(result["engineTime"]!)")
            player.stop()
            return
        }
        if ProcessInfo.processInfo.environment["WEB_CRAWLER_PROBE_STALL"] != nil {
            precondition(articles.count > 1, "stall recovery requires a second article")
            let originalTitle = player.currentTitle
            guard let web = parent.subviews.compactMap({ $0 as? WKWebView }).first else {
                fatalError("missing article WebKit view")
            }
            web.evaluateJavaScript("window.crawlerFrame = () => {}; true") { _, error in
                precondition(error == nil, "could not freeze the test animation: \(String(describing: error))")
            }
            let deadline = Date().addingTimeInterval(22)
            while Date() < deadline {
                pump(0.25)
                if player.currentTitle != originalTitle && (player.diagnostics["engineTime"] ?? 0) > 0 {
                    print("Stall probe: PASS; \(originalTitle ?? "?") recovered to \(player.currentTitle ?? "?")")
                    player.stop()
                    return
                }
            }
            fatalError("animation did not recover from injected stall: \(player.diagnostics)")
        }
        if ProcessInfo.processInfo.environment["WEB_CRAWLER_PROBE_GEOMETRY_ONLY"] != nil {
            pump(2)
            let before = player.diagnostics
            pump(5)
            let after = player.diagnostics
            let passes = (after["geometryPasses"] ?? 0) - (before["geometryPasses"] ?? 0)
            let scrollDelta = (after["scrollY"] ?? 0) - (before["scrollY"] ?? 0)
            precondition(scrollDelta > 0, "article did not scroll during geometry probe: \(after)")
            precondition(passes <= 3, "scrolling caused repeated full geometry scans: passes=\(passes), \(after)")
            print("Geometry probe: PASS; targets=\(after["targets"] ?? 0) scans=\(passes) scroll=\(scrollDelta)")
            player.stop()
            return
        }
        let firstScroll = stats["scrollY"] ?? 0
        var scrolled = false
        for _ in 0..<180 {
            pump(0.5)
            stats = player.diagnostics
            if (stats["scrollY"] ?? 0) > firstScroll + 150 { scrolled = true; break }
        }
        precondition(scrolled, "article never scrolled: \(stats)")
        var tears = stats["tears"] ?? 0
        for _ in 0..<240 where tears == 0 {
            pump(0.5)
            tears = player.diagnostics["tears"] ?? 0
        }
        precondition(tears > 0, "spider never extracted text: \(stats)")
        print("Live: targets=\(stats["targets"] ?? 0) spiders=\(stats["spiders"] ?? 0) " +
              "scrollY=\(stats["scrollY"] ?? 0) tears=\(tears) article=\(player.currentTitle ?? "?")")
        player.crawlerSnapshot("dist/player-probe-snapshot.png")
        pump(3)
        precondition(FileManager.default.fileExists(atPath: "dist/player-probe-snapshot.png"),
                     "WKWebView snapshot was not written")
        player.stop()
        print("Player probe: PASS")
    }
}

extension LibrarySchemeHandler {
    func resolvedPath(_ path: String) -> String? {
        let encoded = path.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed)!
        let url = URL(string: "wikiorbit://library" + encoded)!
        return resolve(url)?.path
    }
}
