import AppKit
import ScreenSaver
import QuartzCore

private final class ExtensionPreferences: NSObject {
    static let didChange = Notification.Name("local.finnguyen.web-crawler.preferences-changed")
    static let shared = ExtensionPreferences()

    private let defaults: ScreenSaverDefaults
    private let keys = Preferences.options.map(\.key)

    private override init() {
        defaults = ScreenSaverDefaults(forModuleWithName: Preferences.extensionIdentifier)!
        super.init()
        for key in keys { defaults.addObserver(self, forKeyPath: key, options: [.new], context: nil) }
    }

    deinit {
        for key in keys { defaults.removeObserver(self, forKeyPath: key) }
    }

    func load() -> [String: NSObject] {
        defaults.synchronize()
        return Preferences.load(from: defaults)
    }

    func save(_ values: [String: NSObject]) {
        for option in Preferences.options {
            defaults.set(option.values.first { $0 == values[option.key] } ?? option.values[option.initial],
                         forKey: option.key)
        }
        defaults.synchronize()
        NotificationCenter.default.post(name: Self.didChange, object: self)
    }

    override func observeValue(forKeyPath keyPath: String?, of object: Any?,
                               change: [NSKeyValueChangeKey: Any]?, context: UnsafeMutableRawPointer?) {
        guard let keyPath, keys.contains(keyPath) else {
            super.observeValue(forKeyPath: keyPath, of: object, change: change, context: context)
            return
        }
        DispatchQueue.main.async { NotificationCenter.default.post(name: Self.didChange, object: self) }
    }
}

@objc(WebCrawlerExtensionPrincipal)
final class WebCrawlerExtensionPrincipal: ScreenSaverExtension {}

@objc(WebCrawlerExtensionViewController)
final class WebCrawlerExtensionViewController: ScreenSaverViewController {
    private var saverView: WebCrawlerExtensionView?

    override func loadView() {
        let view = WebCrawlerExtensionView(frame: .zero, isPreview: false)
        view?.autoresizingMask = [.width, .height]
        saverView = view
        self.view = view ?? NSView(frame: .zero)
    }
}

@objc(WebCrawlerExtensionView)
final class WebCrawlerExtensionView: ScreenSaverView {
    private var player: ArticlePlayer?
    private var recoveryAttempts = 0
    private var recoveryScheduled = false
    private var recoveryGeneration = 0
    private var running = false
    private var options = ExtensionPreferences.shared.load()
    private var settingsObserver: NSObjectProtocol?

    override init?(frame: NSRect, isPreview: Bool) {
        super.init(frame: frame, isPreview: isPreview)
        wantsLayer = true
        layer?.backgroundColor = NSColor(calibratedRed: 8/255, green: 10/255, blue: 12/255, alpha: 1).cgColor
    }

    required init?(coder: NSCoder) { super.init(coder: coder) }

    override var isFlipped: Bool { true }
    override var isOpaque: Bool { true }

    override func startAnimation() {
        guard !running else { return }
        options = ExtensionPreferences.shared.load()
        recoveryAttempts = 0
        recoveryScheduled = false
        recoveryGeneration += 1
        let fps = (options["fps"] as? NSNumber)?.doubleValue ?? 30
        animationTimeInterval = 1 / fps
        running = true
        createRenderer()
        observeSettings()
        super.startAnimation()
    }

    override func stopAnimation() {
        guard running else { return }
        running = false
        if let settingsObserver { NotificationCenter.default.removeObserver(settingsObserver) }
        settingsObserver = nil
        player?.stop()
        player = nil
        recoveryScheduled = false
        recoveryGeneration += 1
        needsDisplay = true
        super.stopAnimation()
    }

    override func animateOneFrame() {
        guard running, let player else { return }
        let now = CACurrentMediaTime()
        player.crawlerTick(NSNumber(value: now * 1000))
    }

    override func viewDidMoveToWindow() {
        super.viewDidMoveToWindow()
        if window == nil { stopAnimation() }
        else {
            resizePlayer()
            if !running { startAnimation() }
        }
    }

    override func setFrameSize(_ newSize: NSSize) {
        super.setFrameSize(newSize)
        resizePlayer()
        needsDisplay = true
    }

    override func viewDidChangeBackingProperties() {
        super.viewDidChangeBackingProperties()
        resizePlayer()
        needsDisplay = true
    }

    override func draw(_ dirtyRect: NSRect) {
        guard let context = NSGraphicsContext.current?.cgContext else { return }
        context.setFillColor(NSColor(calibratedRed: 8/255, green: 10/255, blue: 12/255, alpha: 1).cgColor)
        context.fill(dirtyRect)
    }

    private func createRenderer() {
        guard player == nil,
              let resource = Bundle(for: WebCrawlerExtensionView.self).resourceURL?.appendingPathComponent("web") else { return }
        guard let source = Library.source(bundledAt: resource.appendingPathComponent("offline-library", isDirectory: true)) else {
            NSLog("Web Crawler extension: bundled Wikipedia pages missing; keeping display black")
            return
        }
        let next = ArticlePlayer(parent: self, resource: resource, options: options,
                                 seed: .random(in: 1...UInt32.max), instanceID: UUID().uuidString,
                                 source: source) { [weak self] in
            self?.recoverWikipediaPlayer(resource, source: source)
        }
        player = next
        next.start()
    }

    private func observeSettings() {
        guard settingsObserver == nil else { return }
        settingsObserver = NotificationCenter.default.addObserver(forName: ExtensionPreferences.didChange,
            object: nil, queue: .main) { [weak self] _ in self?.applySettings() }
    }

    private func applySettings() {
        let updated = ExtensionPreferences.shared.load()
        guard updated != options else { return }
        options = updated
        animationTimeInterval = 1 / ((options["fps"] as? NSNumber)?.doubleValue ?? 30)
        player?.stop()
        player = nil
        recoveryAttempts = 0
        recoveryScheduled = false
        recoveryGeneration += 1
        createRenderer()
    }

    private func recoverWikipediaPlayer(_ resource: URL, source: LibraryArticleSource) {
        guard running, !recoveryScheduled else { return }
        player?.stop()
        player = nil
        recoveryAttempts += 1
        guard recoveryAttempts <= 3 else {
            NSLog("Web Crawler extension: Wikipedia renderer retries exhausted; keeping display black")
            needsDisplay = true
            return
        }
        recoveryScheduled = true
        recoveryGeneration += 1
        let generation = recoveryGeneration
        DispatchQueue.main.asyncAfter(deadline: .now() + Double(recoveryAttempts)) { [weak self] in
            guard let self, self.running, self.recoveryGeneration == generation else { return }
            self.recoveryScheduled = false
            let next = ArticlePlayer(parent: self, resource: resource, options: self.options,
                                     seed: .random(in: 1...UInt32.max), instanceID: UUID().uuidString,
                                     source: source) { [weak self] in
                self?.recoverWikipediaPlayer(resource, source: source)
            }
            self.player = next
            next.start()
        }
    }

    private func resizePlayer() {
        player?.resize(bounds.size)
    }
}

@objc(WebCrawlerConfigurationViewController)
final class WebCrawlerConfigurationViewController: ScreenSaverConfigurationViewController {
    private var fields: [String: NSPopUpButton] = [:]

    override func loadView() {
        let rows = Preferences.options.map { option -> [NSView] in
            let label = NSTextField(labelWithString: option.title)
            let field = NSPopUpButton()
            field.setAccessibilityLabel(option.title)
            field.addItems(withTitles: option.labels)
            fields[option.key] = field
            return [label, field]
        }
        let grid = NSGridView(views: rows)
        grid.rowSpacing = 7
        grid.columnSpacing = 14
        grid.column(at: 0).xPlacement = .trailing
        grid.column(at: 1).xPlacement = .fill
        let defaults = NSButton(title: "Restore Defaults", target: self, action: #selector(restoreDefaults))
        let cancel = NSButton(title: "Cancel", target: self, action: #selector(cancelChanges))
        let save = NSButton(title: "OK", target: self, action: #selector(saveChanges))
        cancel.keyEquivalent = "\u{1b}"
        save.keyEquivalent = "\r"
        let spacer = NSView()
        spacer.setContentHuggingPriority(.defaultLow, for: .horizontal)
        let buttons = NSStackView(views: [defaults, spacer, cancel, save])
        buttons.spacing = 8
        let stack = NSStackView(views: [grid, buttons])
        stack.orientation = .vertical
        stack.spacing = 20
        stack.alignment = .leading
        stack.edgeInsets = NSEdgeInsets(top: 21, left: 23, bottom: 21, right: 23)
        buttons.widthAnchor.constraint(equalTo: grid.widthAnchor).isActive = true
        view = stack
        preferredContentSize = stack.fittingSize
        refreshFields()
    }

    override func configureSheetWillPresent() {
        super.configureSheetWillPresent()
        refreshFields()
    }

    @objc private func restoreDefaults() {
        for option in Preferences.options { fields[option.key]?.selectItem(at: option.initial) }
    }

    @objc private func cancelChanges() { configureSheetDidEnd() }

    @objc private func saveChanges() {
        let selection = Dictionary(uniqueKeysWithValues: Preferences.options.map { option in
            let index = fields[option.key]?.indexOfSelectedItem ?? option.initial
            return (option.key, option.values[option.values.indices.contains(index) ? index : option.initial])
        })
        ExtensionPreferences.shared.save(selection)
        configureSheetDidEnd()
    }

    private func refreshFields() {
        guard isViewLoaded else { return }
        let current = ExtensionPreferences.shared.load()
        for option in Preferences.options {
            let selected = current[option.key] ?? option.values[option.initial]
            let index = option.values.firstIndex(of: selected) ?? option.initial
            fields[option.key]?.selectItem(at: index)
        }
    }
}
