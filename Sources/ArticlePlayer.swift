import AppKit
import WebKit

final class ArticlePlayer: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
    static let scheme = "wikiorbit"
    fileprivate static let csp = "default-src 'none'; img-src wikiorbit: data: blob:; " +
        "style-src 'unsafe-inline' wikiorbit:; font-src wikiorbit: data:; media-src wikiorbit:; " +
        "form-action 'none'; base-uri 'none'"

    private weak var parent: NSView?
    private let resource: URL
    private let options: [String: NSObject]
    private let seed: UInt32
    private let instanceID: String
    private let source: LibraryArticleSource
    private let displayIndex: Int?
    private let displayCount: Int
    private let screenNumber: Int?
    private let presentsNativeFrames: Bool
    private let onExhausted: () -> Void
    private var web: WKWebView?
    private var handler: LibrarySchemeHandler?
    private var current: LibraryArticle?
    private var failedArticles = Set<URL>()
    private var navigation: WKNavigation?
    private var navigationTimeout: DispatchWorkItem?
    private var switching = false
    private var generation = 0
    private var framePending = false
    private var lastFrameTick: CFTimeInterval?
    private var lastProgress: CFTimeInterval?
    private var presentationView: NSView?
    private var presentationPending = false
    private var nextPresentation: CFTimeInterval = 0
    private var presentedFrames = 0
    private(set) var diagnostics: [String: Int] = [:]
    private var lastBreadcrumb = 0.0

    private func writeBreadcrumb(event: String) {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first?
            .appendingPathComponent("Web Crawler", isDirectory: true)
        guard let base else { return }
        try? FileManager.default.createDirectory(at: base, withIntermediateDirectories: true)
        var payload: [String: Any] = ["event": event, "renderer": "wkwebview",
            "article": current?.title ?? "", "librarySource": source.kind,
            "libraryCount": source.articles.count, "time": Date().timeIntervalSince1970,
            "instance": instanceID, "process": Int(ProcessInfo.processInfo.processIdentifier),
            "seed": seed, "displayCount": displayCount]
        if let displayIndex { payload["displayIndex"] = displayIndex }
        if let screenNumber { payload["screenNumber"] = screenNumber }
        payload["presentation"] = presentsNativeFrames ? "native-layer" : "web-view"
        for (key, value) in diagnostics { payload[key] = value }
        guard let data = try? JSONSerialization.data(withJSONObject: payload, options: [.sortedKeys]) else { return }
        try? data.write(to: base.appendingPathComponent("playback-\(instanceID).json"), options: .atomic)
        let line = String(data: data, encoding: .utf8) ?? ""
        let historyURL = base.appendingPathComponent("playback-\(instanceID).jsonl")
        let existing = (try? String(contentsOf: historyURL, encoding: .utf8)) ?? ""
        var lines = existing.split(separator: "\n").map(String.init)
        lines.append(line)
        if lines.count > 50 { lines = Array(lines.suffix(50)) }
        let history = lines.joined(separator: "\n") + "\n"
        try? Data(history.utf8).write(to: historyURL, options: .atomic)
    }

    @objc func crawlerTick(_ milliseconds: NSNumber) {
        guard let web, navigation == nil, !switching else { return }
        let now = CACurrentMediaTime()
        if (diagnostics["engineTime"] ?? 0) > 0 { presentFrame(from: web, at: now) }
        if let previous = lastFrameTick, now - previous > 2 {
            lastProgress = now
        }
        lastFrameTick = now
        if let lastProgress, now - lastProgress > 12 {
            writeBreadcrumb(event: "animation-stalled")
            skipCurrent()
            return
        }
        guard !framePending else { return }
        framePending = true
        let expectedGeneration = generation
        web.evaluateJavaScript("window.crawlerFrame && window.crawlerFrame(\(milliseconds.doubleValue)); true") { [weak self] _, _ in
            guard let self, self.generation == expectedGeneration else { return }
            self.framePending = false
        }
    }

    private func presentFrame(from web: WKWebView, at time: CFTimeInterval) {
        guard let layer = presentationView?.layer, !presentationPending, time >= nextPresentation,
              web.bounds.width > 0, web.bounds.height > 0 else { return }
        presentationPending = true
        let fps = (options["fps"] as? NSNumber)?.doubleValue ?? 30
        nextPresentation = time + 1 / max(1, min(15, fps))
        let config = WKSnapshotConfiguration()
        config.rect = web.bounds
        config.snapshotWidth = NSNumber(value: min(Double(web.bounds.width), 1920))
        config.afterScreenUpdates = false
        let expectedGeneration = generation
        web.takeSnapshot(with: config) { [weak self, weak layer] image, _ in
            guard let self, self.generation == expectedGeneration else { return }
            self.presentationPending = false
            guard let layer, let image,
                  let pixels = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else { return }
            CATransaction.begin()
            CATransaction.setDisableActions(true)
            layer.contents = pixels
            CATransaction.commit()
            self.presentedFrames += 1
            self.diagnostics["presentedFrames"] = self.presentedFrames
        }
    }

    @objc func crawlerSnapshot(_ path: NSString) {
        guard let web = view else { return }
        let configuration = WKSnapshotConfiguration()
        configuration.rect = web.bounds
        web.takeSnapshot(with: configuration) { image, error in
            guard let image else {
                NSLog("Web Crawler: snapshot failed %@", error?.localizedDescription ?? "?")
                return
            }
            guard let tiff = image.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
                  let png = rep.representation(using: .png, properties: [:]) else { return }
            try? png.write(to: URL(fileURLWithPath: path as String), options: .atomic)
            NSLog("Web Crawler: snapshot written to %@", path)
        }
    }

    init(parent: NSView, resource: URL, options: [String: NSObject], seed: UInt32, instanceID: String,
         source: LibraryArticleSource, displayIndex: Int? = nil, displayCount: Int = 1,
         screenNumber: Int? = nil, presentsNativeFrames: Bool = false,
         onExhausted: @escaping () -> Void) {
        self.parent = parent
        self.resource = resource
        self.options = options
        self.seed = seed
        self.instanceID = instanceID
        self.source = source
        self.displayIndex = displayIndex
        self.displayCount = displayCount
        self.screenNumber = screenNumber
        self.presentsNativeFrames = presentsNativeFrames
        self.onExhausted = onExhausted
        super.init()
    }

    var currentTitle: String? { current?.title }
    var articleCount: Int { source.articles.count }
    var librarySource: String { source.kind }

    func resize(_ size: NSSize) {
        web?.frame = NSRect(origin: .zero, size: size)
    }

    func start() {
        guard let parent, web == nil else { return }
        NSLog("Web Crawler[%@]: starting Wikipedia WKWebView from %@ (%ld pages); parent frame %@",
              instanceID, source.kind, source.articles.count, NSStringFromRect(parent.frame))
        generation += 1
        navigationTimeout?.cancel()
        navigationTimeout = nil
        let schemeHandler = LibrarySchemeHandler(library: source.root, appRoot: resource)
        handler = schemeHandler
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(schemeHandler, forURLScheme: Self.scheme)
        config.websiteDataStore = .nonPersistent()
        let controller = config.userContentController
        controller.add(self, name: "crawler")
        controller.addUserScript(WKUserScript(source: bootScript(),
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        controller.addUserScript(WKUserScript(source: "window.__marker1=1;",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        for file in ["config.js", "content/documents.js", "content/wikipedia.js", "engine/ik.js", "engine/spider.js", "engine/scene.js", "engine/renderer.js"] {
            guard let source = try? String(contentsOf: resource.appendingPathComponent(file), encoding: .utf8) else {
                onExhausted(); return
            }
            controller.addUserScript(WKUserScript(source: source + "\n;window.__engineLoaded='\(file)';",
                injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        controller.addUserScript(WKUserScript(source: "window.__marker2=2;",
            injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        guard let overlay = try? String(contentsOf: resource.appendingPathComponent("overlay/overlay.js"), encoding: .utf8) else {
            onExhausted(); return
        }
        controller.addUserScript(WKUserScript(source: overlay, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        let web = WKWebView(frame: parent.bounds, configuration: config)
        web.underPageBackgroundColor = NSColor(red: 0.063, green: 0.078, blue: 0.094, alpha: 1)
        web.autoresizingMask = [.width, .height]
        web.navigationDelegate = self
        web.allowsLinkPreview = false
        web.alphaValue = 0
        parent.addSubview(web)
        if presentsNativeFrames {
            let output = NSView(frame: parent.bounds)
            output.autoresizingMask = [.width, .height]
            output.wantsLayer = true
            output.layer?.isOpaque = true
            output.layer?.backgroundColor = web.underPageBackgroundColor.cgColor
            output.layer?.contentsGravity = .resize
            parent.addSubview(output, positioned: .above, relativeTo: web)
            presentationView = output
        }
        self.web = web
        loadNext(after: nil)
    }

    func stop() {
        generation += 1
        navigation = nil
        framePending = false
        presentationPending = false
        nextPresentation = 0
        lastFrameTick = nil
        lastProgress = nil
        navigationTimeout?.cancel()
        navigationTimeout = nil
        switching = false
        LibraryRotation.shared.release(instanceID)
        if current != nil { writeBreadcrumb(event: "stopped") }
        presentationView?.removeFromSuperview()
        presentationView = nil
        presentedFrames = 0
        guard let web = view else { return }
        web.navigationDelegate = nil
        web.configuration.userContentController.removeAllUserScripts()
        web.configuration.userContentController.removeAllScriptMessageHandlers()
        web.stopLoading()
        web.removeFromSuperview()
        self.web = nil
        handler = nil
        current = nil
        diagnostics = [:]
    }

    private var view: WKWebView? { web }

    private func bootScript() -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: options),
              let json = String(data: data, encoding: .utf8) else { return "window.crawlerOptions={};" }
        var script = "window.crawlerOptions=\(json);window.crawlerSeed=\(seed);window.crawlerLibrary=true;"
        if let displayIndex {
            script += "window.crawlerDisplay={index:\(displayIndex),count:\(displayCount)};"
        }
        if let testPace = ProcessInfo.processInfo.environment["WEB_CRAWLER_TEST_SCROLL_PACE"] {
            script += "window.crawlerTestPace=\(testPace);"
        }
        if (ProcessInfo.processInfo.environment["WEB_CRAWLER_TEST_LIFECYCLE"] != nil) {
            script += "window.crawlerEggFast=true;"
        }
        if (ProcessInfo.processInfo.environment["WEB_CRAWLER_TEST_IMAGE_FX"] != nil) {
            script += "window.crawlerImageFast=true;"
        }
        if ProcessInfo.processInfo.environment["WEB_CRAWLER_TEST_WORD_FX"] != nil {
            script += "window.crawlerWordFast=true;"
        }
        return script
    }

    private var pool: [LibraryArticle] = []

    private func loadNext(after previous: LibraryArticle?) {
        guard let web else { return }
        generation += 1
        framePending = false
        presentationPending = false
        nextPresentation = 0
        lastFrameTick = nil
        lastProgress = nil
        diagnostics = [:]
        switching = false
        let shuffle = (options["shuffle"] as? NSString) != "sequential"
        let limit = (options["articleLimit"] as? NSNumber)?.intValue ?? 0
        pool = Library.pool(from: source.articles.filter { !failedArticles.contains($0.url) },
                            limit: limit, shuffle: shuffle,
                            random: { Double(UInt32.random(in: 0..<UInt32.max)) / 4294967296.0 })
        let next = LibraryRotation.shared.pick(for: instanceID, from: pool, after: previous,
                                               shuffle: shuffle)
        guard let next else {
            onExhausted()
            return
        }
        current = next
        writeBreadcrumb(event: "loading")
        let url = Self.articleURL(for: next.url, in: source.root)
        navigation = web.load(URLRequest(url: url))
        let expectedGeneration = generation
        let timeout = DispatchWorkItem { [weak self] in
            guard let self, self.generation == expectedGeneration, self.current == next else { return }
            self.skipCurrent()
        }
        navigationTimeout = timeout
        DispatchQueue.main.asyncAfter(deadline: .now() + 20, execute: timeout)
    }

    static func articleURL(for file: URL, in library: URL) -> URL {
        let root = library.path.hasSuffix("/") ? library.path : library.path + "/"
        let relative = String(file.path.dropFirst(root.count))
        let encoded = relative.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed)!
        return URL(string: "\(scheme)://library/\(encoded)") ?? URL(fileURLWithPath: file.path)
    }


    private func advance() {
        guard !switching else { return }
        switching = true
        let expectedGeneration = generation
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { [weak self] in
            guard let self, self.generation == expectedGeneration, self.web != nil else { return }
            self.loadNext(after: self.current)
        }
    }


    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.name == "crawler", message.webView === web, message.frameInfo.isMainFrame,
              let body = message.body as? [String: Any] else { return }
        if body["event"] as? String == "pageDone" { advance() }
        if body["event"] as? String == "error" {
            NSLog("Web Crawler: overlay error %@", body["message"] as? String ?? "?")
            writeBreadcrumb(event: "overlay-error")
        }
        if let stats = body["stats"] as? [String: Any] {
            var values: [String: Int] = [:]
            for (key, value) in stats {
                if let number = value as? NSNumber { values[key] = number.intValue }
                else if let text = value as? String, let number = Int(text) { values[key] = number }
            }
            if let engineTime = values["engineTime"], engineTime > (diagnostics["engineTime"] ?? 0) {
                lastProgress = CACurrentMediaTime()
            }
            if presentsNativeFrames { values["presentedFrames"] = presentedFrames }
            diagnostics = values
        }
        let now = CACurrentMediaTime()
        if now - lastBreadcrumb >= 5 {
            lastBreadcrumb = now
            writeBreadcrumb(event: "playing")
        }
    }


    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let isMain = action.targetFrame?.isMainFrame ?? false
        let allowed = isMain && action.request.url?.scheme == Self.scheme
        decisionHandler(allowed ? .allow : .cancel)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard webView === view, let navigation, navigation === self.navigation else { return }
        self.navigation = nil
        lastProgress = CACurrentMediaTime()
        navigationTimeout?.cancel()
        navigationTimeout = nil
        if let current { failedArticles.remove(current.url) }
        webView.alphaValue = 1
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if webView === view, let navigation, navigation === self.navigation { skipCurrent() }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if webView === view, let navigation, navigation === self.navigation { skipCurrent() }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if webView === view { skipCurrent() }
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? { nil }

    private func skipCurrent() {
        guard web != nil, !switching else { return }
        navigation = nil
        navigationTimeout?.cancel()
        navigationTimeout = nil
        NSLog("Web Crawler[%@]: article %@ failed; skipping to next offline article", instanceID, current?.title ?? "(unknown)")
        if let current { failedArticles.insert(current.url) }
        guard failedArticles.count < source.articles.count else {
            onExhausted()
            return
        }
        switching = true
        let expectedGeneration = generation
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in
            guard let self, self.generation == expectedGeneration, self.web != nil else { return }
            self.loadNext(after: nil)
        }
    }
}

final class LibrarySchemeHandler: NSObject, WKURLSchemeHandler {
    private let library: URL
    private let appRoot: URL?
    static let nightCSSPath = "/overlay/vector-night.css"
    private static let mimes: [String: String] = [
        "html": "text/html", "css": "text/css", "svg": "image/svg+xml",
        "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg",
        "gif": "image/gif", "webp": "image/webp", "ico": "image/x-icon",
        "woff": "font/woff", "woff2": "font/woff2", "ttf": "font/ttf", "otf": "font/otf",
        "json": "application/json", "txt": "text/plain", "php": "application/octet-stream"
    ]

    init(library: URL, appRoot: URL? = nil) {
        self.library = library.standardizedFileURL
        self.appRoot = appRoot?.standardizedFileURL
    }

    func resolve(_ url: URL) -> URL? {
        guard url.scheme == ArticlePlayer.scheme else { return nil }
        if url.host == "library" {
            let path = url.path
            guard !path.isEmpty else { return nil }
            for forbidden in ["..", "\0"] where path.contains(forbidden) { return nil }
            let base = library.path
            let target = URL(fileURLWithPath: base).appendingPathComponent(path).standardizedFileURL
            guard target.path.hasPrefix(base + "/") || target.path == base else { return nil }
            return target
        }
        if url.host == "app", let appRoot {
            let path = url.path
            guard !path.isEmpty else { return nil }
            for forbidden in ["..", "\0"] where path.contains(forbidden) { return nil }
            let target = appRoot.appendingPathComponent(path).standardizedFileURL
            guard target.path.hasPrefix(appRoot.path + "/") else { return nil }
            NSLog("Web Crawler: app resource %@", target.lastPathComponent)
            return target
        }
        return nil
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        let url = urlSchemeTask.request.url
        guard let file = resolve(url ?? URL(fileURLWithPath: "/")) else {
            fail(urlSchemeTask, 404)
            return
        }
        guard let data = try? Data(contentsOf: file) else {
            fail(urlSchemeTask, 404)
            return
        }
        var type = Self.mimeType(for: file, data: data)
        var served = data
        if type == "text/html" {
            served = Self.harden(data)
            type = "text/html; charset=utf-8"
        }
        let headers = ["Access-Control-Allow-Origin": "*",
                       "Cache-Control": "no-store",
                       "X-Content-Type-Options": "nosniff",
                       "Content-Type": type]
        let response = HTTPURLResponse(url: url ?? file, statusCode: 200, httpVersion: "HTTP/1.1",
                                       headerFields: headers)!
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(served)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    static func looksLikeCSS(_ data: Data) -> Bool {
        let head = String(data: data.prefix(512), encoding: .utf8) ?? ""
        return head.range(of: "(^|[\\s;}])(@charset|@media|@supports|:root|\\.[a-z-]+\\s*\\{|#[a-z-]+\\s*\\{)",
            options: [.regularExpression, .caseInsensitive]) != nil
    }

    static func mimeType(for file: URL, data: Data) -> String {
        let declared = Self.mimes[file.pathExtension.lowercased()] ?? "application/octet-stream"
        guard declared == "application/octet-stream" else { return declared }
        if looksLikeCSS(data) { return "text/css" }
        if looksLikeSVG(data) { return "image/svg+xml" }
        return declared
    }

    static func looksLikeSVG(_ data: Data) -> Bool {
        let head = (String(data: data.prefix(2048), encoding: .utf8) ?? "")
            .replacingOccurrences(of: "\u{FEFF}", with: "")
        return head.range(of: "^\\s*(?:<\\?xml[^>]*>\\s*)?(?:<!DOCTYPE[^>]*>\\s*)?<svg\\b",
                          options: [.regularExpression, .caseInsensitive]) != nil
    }

    static func harden(_ data: Data, nightCSS: String = "wikiorbit://app" + LibrarySchemeHandler.nightCSSPath) -> Data {
        guard var html = String(data: data, encoding: .utf8) ?? String(data: data, encoding: .isoLatin1) else { return data }
        if let openingTag = html.range(of: "<html\\b[^>]*>", options: [.regularExpression, .caseInsensitive]) {
            var tag = String(html[openingTag])
            tag = tag.replacingOccurrences(of: "client-nojs", with: "client-js")
            html.replaceSubrange(openingTag, with: tag)
        }
        html = html.replacingOccurrences(of: #"(?<=(\s))srcset\s*=\s*("[^"]*"|'[^']*')"#,
                                         with: "", options: .regularExpression)
        let policy = "<meta http-equiv=\"Content-Security-Policy\" content=\"\(ArticlePlayer.csp)\">"
        let night = "<link rel=\"stylesheet\" href=\"\(nightCSS)\">"
        if let range = html.range(of: "<head[^>]*>", options: [.regularExpression, .caseInsensitive]) {
            html.replaceSubrange(range.upperBound..<range.upperBound, with: policy)
        } else {
            html = policy + html
        }
        if let end = html.range(of: "</head>", options: [.caseInsensitive]) {
            html.replaceSubrange(end.lowerBound..<end.lowerBound, with: night)
        } else {
            html += night
        }
        return Data(html.utf8)
    }

    private func fail(_ task: WKURLSchemeTask, _ code: Int) {
        let fallback = URL(string: "\(ArticlePlayer.scheme)://library/")!
        let response = HTTPURLResponse(url: task.request.url ?? fallback, statusCode: code,
                                       httpVersion: nil, headerFields: nil) ?? HTTPURLResponse()
        task.didReceive(response)
        task.didReceive(Data())
        task.didFinish()
    }
}
