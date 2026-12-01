import AppKit
import ScreenSaver
import CoreGraphics
import Darwin

@main
enum NativeProbe {
    private static func verifyConfiguration(_ saver: ScreenSaverView) {
        let keys = ["count", "size", "speed", "scroll", "fps", "theme", "content", "density", "glitch", "silk", "fragments", "shuffle", "articleLimit"]
        let defaults = ScreenSaverDefaults(forModuleWithName: "local.finnguyen.web-crawler")!
        var original: [String: Any] = [:]
        for key in keys {
            if let value = defaults.object(forKey: key) { original[key] = value }
        }
        defer {
            for key in keys {
                if let value = original[key] { defaults.set(value, forKey: key) }
                else { defaults.removeObject(forKey: key) }
            }
            defaults.synchronize()
            saver.stopAnimation()
            saver.startAnimation()
        }

        precondition(saver.hasConfigureSheet, "Missing options sheet")
        func descendants(_ node: NSView) -> [NSView] { [node] + node.subviews.flatMap(descendants) }
        func controls(in window: NSWindow) -> [NSPopUpButton] {
            descendants(window.contentView!).compactMap { $0 as? NSPopUpButton }
        }
        func button(_ title: String, in window: NSWindow) -> NSButton {
            descendants(window.contentView!).compactMap { $0 as? NSButton }.first { $0.title == title }!
        }

        let cancelWindow = saver.configureSheet!
        var inputs = Dictionary(uniqueKeysWithValues: controls(in: cancelWindow).map { ($0.accessibilityLabel() ?? "", $0) })
        precondition(inputs.count == 13, "Expected 13 configuration controls")
        precondition(inputs["Maximum spiders"]?.titleOfSelectedItem == "1", "Wrong default spider cap")
        precondition(inputs["Frame rate"]?.titleOfSelectedItem == "Balanced (30 FPS)", "Wrong default frame rate")
        precondition(inputs["Theme"]?.titleOfSelectedItem == "Dark", "Wrong default theme")
        precondition(inputs["Page scroll speed"]?.titleOfSelectedItem == "Human", "Wrong default scroll pace")
        precondition(inputs["Article order"]?.titleOfSelectedItem == "Shuffle", "Wrong default article order")
        precondition(inputs["Articles in rotation"]?.titleOfSelectedItem == "All", "Wrong default article rotation")
        inputs["Maximum spiders"]?.selectItem(at: 2)
        button("Restore Defaults", in: cancelWindow).performClick(nil)
        precondition(inputs["Maximum spiders"]?.titleOfSelectedItem == "1", "Restore Defaults failed")
        button("Cancel", in: cancelWindow).performClick(nil)
        precondition(defaults.object(forKey: "count") as? Int == original["count"] as? Int,
                     "Cancel changed preferences")

        let saveWindow = saver.configureSheet!
        inputs = Dictionary(uniqueKeysWithValues: controls(in: saveWindow).map { ($0.accessibilityLabel() ?? "", $0) })
        inputs["Maximum spiders"]?.selectItem(at: 1)
        inputs["Frame rate"]?.selectItem(at: 2)
        inputs["Theme"]?.selectItem(at: 1)
        inputs["Silk threads"]?.selectItem(at: 0)
        inputs["Page scroll speed"]?.selectItem(at: 2)
        inputs["Articles in rotation"]?.selectItem(at: 2)
        button("OK", in: saveWindow).performClick(nil)
        precondition(defaults.object(forKey: "count") as? Int == 2, "Spider count did not persist")
        precondition(defaults.object(forKey: "fps") as? Int == 60, "Frame rate did not persist")
        precondition(defaults.object(forKey: "theme") as? String == "graphite", "Theme did not persist")
        precondition(defaults.object(forKey: "silk") as? Bool == false, "Silk setting did not persist")
        precondition(defaults.object(forKey: "scroll") as? Double == 1.6, "Scroll pace did not persist")
        precondition(defaults.object(forKey: "articleLimit") as? Int == 5, "Article rotation did not persist")
        precondition(abs(saver.animationTimeInterval - 1.0 / 60.0) < 0.001, "Saved frame rate did not apply")
        print("Configuration: 13 controls; defaults, restore, cancel, save and live FPS update passed; prior preferences restored.")
    }

    static func main() {
        setbuf(stdout, nil)
        let args = CommandLine.arguments
        if args.count == 2 && args[1] == "displays" {
            var count: UInt32 = 0
            let result = CGGetOnlineDisplayList(0, nil, &count)
            print("Core Graphics displays: \(count), result \(result.rawValue)")
            for screen in NSScreen.screens {
                print("\(screen.localizedName): \(screen.frame.size), \(screen.backingScaleFactor)x")
            }
            return
        }
        guard args.count == 5, let seconds = Double(args[3]), let scale = Double(args[4]),
              let bundle = Bundle(path: args[1]), let cls = bundle.principalClass as? ScreenSaverView.Type else {
            fatalError("Usage: NativeProbe bundle output.png seconds scale")
        }
        let frame = NSRect(x: 0, y: 0, width: 1440, height: 900)
        typealias Initializer = @convention(c) (AnyObject, Selector, CGRect, Bool) -> AnyObject?
        func makeView(_ bounds: CGRect, preview: Bool) -> ScreenSaverView {
            let allocated = (cls as AnyObject).perform(NSSelectorFromString("alloc")).takeUnretainedValue()
            let selector = NSSelectorFromString("initWithFrame:isPreview:")
            guard let method = class_getInstanceMethod(cls, selector) else { fatalError("Missing designated initializer") }
            let initialize = unsafeBitCast(method_getImplementation(method), to: Initializer.self)
            guard let saver = initialize(allocated, selector, bounds, preview) as? ScreenSaverView else {
                fatalError("Cannot instantiate the bundle principal class")
            }
            return saver
        }
        let saver = makeView(frame, preview: false)
        let preview = makeView(NSRect(x: 0, y: 0, width: 280, height: 180), preview: true)
        let space = CGColorSpace(name: CGColorSpace.sRGB)!
        let canvas = CGContext(data: nil, width: Int(frame.width * scale), height: Int(frame.height * scale),
                               bitsPerComponent: 8, bytesPerRow: 0, space: space,
                               bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        canvas.translateBy(x: 0, y: CGFloat(canvas.height))
        canvas.scaleBy(x: scale, y: -scale)
        func paint(_ view: ScreenSaverView) {
            NSGraphicsContext.saveGraphicsState()
            NSGraphicsContext.current = NSGraphicsContext(cgContext: canvas, flipped: true)
            view.draw(view.bounds)
            NSGraphicsContext.restoreGraphicsState()
        }
        paint(saver)
        saver.startAnimation()
        saver.startAnimation()
        saver.animateOneFrame()
        paint(saver)
        let diagnosticsSelector = NSSelectorFromString("crawlerDiagnostics")
        precondition(saver.responds(to: diagnosticsSelector), "Screensaver does not expose renderer diagnostics")
        let diagnostics = saver.perform(diagnosticsSelector)?.takeUnretainedValue() as? NSDictionary
        print("Native article probe: \(diagnostics ?? [:])")
        precondition(diagnostics?["renderer"] as? String == "wkwebview-wikipedia",
                     "Screensaver selected a non-Wikipedia renderer: \(diagnostics ?? [:])")
        precondition(diagnostics?["librarySource"] as? String == "bundle",
                     "Screensaver did not use its bundled Wikipedia pages: \(diagnostics ?? [:])")
        precondition((diagnostics?["library"] as? Int ?? 0) > 0,
                     "Screensaver has no full Wikipedia pages: \(diagnostics ?? [:])")
        precondition(!(diagnostics?["article"] as? String ?? "").isEmpty,
                     "Screensaver did not select a Wikipedia article: \(diagnostics ?? [:])")
        for _ in 0..<3 {
            preview.startAnimation()
            preview.animateOneFrame()
            paint(preview)
            preview.stopAnimation()
            preview.animateOneFrame()
        }
        _ = NSApplication.shared
        verifyConfiguration(saver)
        setbuf(stdout, nil)
        let started = ProcessInfo.processInfo.systemUptime
        var last = started
        var next = started
        var intervalFrames = 0
        var frames = 0
        var frameTime = 0.0
        var peakFrame = 0.0
        var lastRSS = 0.0
        func sample(_ now: Double) {
            var usage = rusage()
            getrusage(RUSAGE_SELF, &usage)
            lastRSS = max(lastRSS, Double(usage.ru_maxrss) / 1_048_576)
            let cpu = Double(usage.ru_utime.tv_sec + usage.ru_stime.tv_sec) +
                Double(usage.ru_utime.tv_usec + usage.ru_stime.tv_usec) / 1e6
            let elapsed = now - started
            var info = mach_task_basic_info()
            var count = mach_msg_type_number_t(MemoryLayout<mach_task_basic_info>.size / MemoryLayout<integer_t>.size)
            let status = withUnsafeMutablePointer(to: &info) { pointer in
                pointer.withMemoryRebound(to: integer_t.self, capacity: Int(count)) {
                    task_info(mach_task_self_, task_flavor_t(MACH_TASK_BASIC_INFO), $0, &count)
                }
            }
            let rss = status == KERN_SUCCESS ? Double(info.resident_size) / 1_048_576 : -1
            let fps = Double(intervalFrames) / max(0.001, now - last)
            print(String(format: "%.1fs frames=%d fps=%.2f mean=%.3fms peak=%.3fms cpu=%.3fs rss=%.1fMiB peakRSS=%.1fMiB",
                         elapsed, frames, fps, frameTime / Double(max(intervalFrames, 1)) * 1000,
                         peakFrame * 1000, cpu, rss, lastRSS))
            intervalFrames = 0
            frameTime = 0
            peakFrame = 0
            last = now
        }
        while ProcessInfo.processInfo.systemUptime - started < seconds {
            autoreleasepool {
                let before = ProcessInfo.processInfo.systemUptime
                if seconds > 30 && frames == 100 { saver.setFrameSize(NSSize(width: 1024, height: 640)) }
                if seconds > 30 && frames == 150 { saver.setFrameSize(frame.size) }
                if seconds > 30 && frames == 200 { Thread.sleep(forTimeInterval: 0.33) }
                saver.animateOneFrame()
                paint(saver)
                let now = ProcessInfo.processInfo.systemUptime
                frames += 1
                intervalFrames += 1
                frameTime += now - before
                peakFrame = max(peakFrame, now - before)
                if now - last >= 60 { sample(now) }
            }
            next += saver.animationTimeInterval
            let wait = next - ProcessInfo.processInfo.systemUptime
            if wait > 0 { Thread.sleep(forTimeInterval: wait) }
            else if wait < -0.1 { next -= wait }
        }
        sample(ProcessInfo.processInfo.systemUptime)
        guard let image = canvas.makeImage(), let png = NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:]) else {
            fatalError("Could not encode screenshot")
        }
        try! png.write(to: URL(fileURLWithPath: args[2]))
        saver.stopAnimation()
        saver.animateOneFrame()
        print("Bundle drew \(frames) frames and completed three preview start/stop cycles.")
    }
}
