import AppKit
import ScreenSaver
import QuartzCore

@objc(WebCrawlerScreenSaverView)
final class WebCrawlerScreenSaverView: ScreenSaverView {
    private var player: ArticlePlayer?
    private var playerRecoveryAttempts = 0
    private var recoveryScheduled = false
    private var recoveryGeneration = 0
    private var running = false
    private var configuration: ConfigurationView?
    private var options = Preferences.load()
    private var animateFrames: Int64 = 0
    private let displayInstanceID = UUID().uuidString

    override init?(frame: NSRect, isPreview: Bool) {
        super.init(frame: frame, isPreview: isPreview)
        configureBackingLayer()
        updateInterval()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        configureBackingLayer()
        updateInterval()
    }

    override class func performGammaFade() -> Bool { false }
    override var isFlipped: Bool { true }
    override var isOpaque: Bool { true }

    private func configureBackingLayer() {
        wantsLayer = true
        layer?.isOpaque = true
        layer?.backgroundColor = NSColor(calibratedRed: 8/255, green: 10/255, blue: 12/255, alpha: 1).cgColor
    }

    override func startAnimation() {
        guard !running else { return }
        options = Preferences.load()
        playerRecoveryAttempts = 0
        recoveryScheduled = false
        recoveryGeneration += 1
        updateInterval()
        running = true
        installRenderer()
        super.startAnimation()
    }

    override func stopAnimation() {
        running = false
        removeRenderer()
        super.stopAnimation()
    }

    override func animateOneFrame() {
        guard running else { return }
        let now = CACurrentMediaTime()
        animateFrames += 1
        if let player {
            player.crawlerTick(NSNumber(value: now * 1000))
            return
        }
    }

    override func viewDidMoveToWindow() {
        super.viewDidMoveToWindow()
        if window == nil { removeRenderer() }
        else if running && player == nil && !recoveryScheduled { installRenderer() }
    }

    override func viewDidChangeBackingProperties() {
        super.viewDidChangeBackingProperties()
        player?.resize(bounds.size)
    }

    override func setFrameSize(_ newSize: NSSize) {
        super.setFrameSize(newSize)
        if let player {
            player.resize(bounds.size)
        } else if running && !recoveryScheduled {
            installRenderer()
        }
    }

    override func draw(_ dirtyRect: NSRect) {
        guard let context = NSGraphicsContext.current?.cgContext else { return }
        context.setFillColor(NSColor(calibratedRed: 8/255, green: 10/255, blue: 12/255, alpha: 1).cgColor)
        context.fill(dirtyRect)
    }

    override var hasConfigureSheet: Bool { true }
    @objc func crawlerCaptureSnapshot(_ path: NSString) { player?.crawlerSnapshot(path) }
    @objc func crawlerDiagnostics() -> NSDictionary {
        var values: [String: Any] = ["renderer": "wkwebview-wikipedia"]
        values["frames"] = Int(animateFrames)
        if let player {
            values["library"] = player.articleCount
            values["librarySource"] = player.librarySource
            values["article"] = player.currentTitle ?? ""
            for (key, value) in player.diagnostics { values["overlay." + key] = value }
        }
        return values as NSDictionary
    }
    override var configureSheet: NSWindow? {
        configuration = ConfigurationView { [weak self] in
            guard let self, self.running else { return }
            self.stopAnimation()
            self.startAnimation()
        }
        return configuration?.window
    }

    private func updateInterval() {
        let fps = (options["fps"] as? NSNumber)?.doubleValue ?? 30
        animationTimeInterval = 1 / (isPreview ? min(fps, 30) : fps)
    }

    private func installRenderer() {
        guard window != nil, bounds.width > 0, bounds.height > 0 else { return }
        guard let resource = Bundle(for: WebCrawlerScreenSaverView.self).resourceURL?.appendingPathComponent("web") else { return }
        let librarySource = Library.source(
            bundledAt: resource.appendingPathComponent("offline-library", isDirectory: true))
        let screens = NSScreen.screens.sorted {
            (screenNumber(for: $0) ?? Int.max) < (screenNumber(for: $1) ?? Int.max)
        }
        let screenID = window?.screen.flatMap(screenNumber(for:))
        let displayIndex = screenID.flatMap { id in screens.firstIndex { screenNumber(for: $0) == id } }
        if let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first?
            .appendingPathComponent("Web Crawler", isDirectory: true) {
            try? FileManager.default.createDirectory(at: base, withIntermediateDirectories: true)
            let payload: [String: Any] = ["event": "rendererSelected", "renderer": "wkwebview-wikipedia",
                                          "library": librarySource?.articles.count ?? 0,
                                          "librarySource": librarySource?.kind ?? "none",
                                          "instance": displayInstanceID,
                                          "process": Int(ProcessInfo.processInfo.processIdentifier),
                                          "screenNumber": screenID ?? -1, "displayIndex": displayIndex ?? -1,
                                          "displayCount": screens.count,
                                          "frame": NSStringFromRect(frame), "isPreview": isPreview,
                                          "time": Date().timeIntervalSince1970]
            if let data = try? JSONSerialization.data(withJSONObject: payload, options: [.sortedKeys]) {
                try? data.write(to: base.appendingPathComponent("playback-\(displayInstanceID).json"), options: .atomic)
            }
        }
        if let librarySource {
            installPlayer(resource, instanceID: displayInstanceID, source: librarySource,
                          displayIndex: displayIndex, displayCount: screens.count, screenNumber: screenID)
        } else {
            NSLog("Web Crawler[%@]: bundled Wikipedia pages missing; keeping display black", displayInstanceID)
        }
    }

    private func installPlayer(_ resource: URL, instanceID: String, source: LibraryArticleSource,
                               displayIndex: Int?, displayCount: Int, screenNumber: Int?) {
        let displaySize = window?.screen?.frame.size
        let fillsDisplay = displaySize.map {
            bounds.width >= $0.width * 0.9 && bounds.height >= $0.height * 0.9
        } ?? false
        let useNativePresentation: Bool
        if #available(macOS 26, *) { useNativePresentation = !isPreview || fillsDisplay }
        else { useNativePresentation = false }
        let renderer = ArticlePlayer(parent: self, resource: resource, options: options,
                                     seed: .random(in: 1...UInt32.max), instanceID: instanceID,
                                     source: source, displayIndex: displayIndex, displayCount: displayCount,
                                     screenNumber: screenNumber, presentsNativeFrames: useNativePresentation) { [weak self] in
            self?.recoverWikipediaPlayer(resource, instanceID: instanceID, source: source,
                                         displayIndex: displayIndex, displayCount: displayCount,
                                         screenNumber: screenNumber)
        }
        player = renderer
        renderer.start()
    }

    private func recoverWikipediaPlayer(_ resource: URL, instanceID: String, source: LibraryArticleSource,
                                        displayIndex: Int?, displayCount: Int, screenNumber: Int?) {
        guard running, !recoveryScheduled else { return }
        player?.stop()
        player = nil
        playerRecoveryAttempts += 1
        guard playerRecoveryAttempts <= 3 else {
            NSLog("Web Crawler[%@]: Wikipedia renderer failed after bounded retries; keeping display black", instanceID)
            needsDisplay = true
            return
        }
        recoveryScheduled = true
        let delay = Double(playerRecoveryAttempts)
        recoveryGeneration += 1
        let generation = recoveryGeneration
        DispatchQueue.main.asyncAfter(deadline: .now() + delay) { [weak self] in
            guard let self, self.running, self.recoveryGeneration == generation else { return }
            self.recoveryScheduled = false
            self.installPlayer(resource, instanceID: instanceID, source: source,
                               displayIndex: displayIndex, displayCount: displayCount, screenNumber: screenNumber)
        }
    }

    private func screenNumber(for screen: NSScreen) -> Int? {
        (screen.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber)?.intValue
    }

    private func removeRenderer() {
        recoveryGeneration += 1
        player?.stop()
        player = nil
        recoveryScheduled = false
        needsDisplay = true
    }
}
