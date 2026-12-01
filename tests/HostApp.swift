import AppKit
import ScreenSaver

@main
final class HostAppMain: NSObject {
    static func main() {
        let args = CommandLine.arguments
        guard args.count >= 3 else { exit(2) }
        let app = NSApplication.shared
        app.setActivationPolicy(.regular)
        app.activate(ignoringOtherApps: true)

        guard let bundle = Bundle(url: URL(fileURLWithPath: args[1])),
              let cls = bundle.principalClass as? NSObject.Type else {
            NSLog("HostApp: cannot load principal class from %@", args[1])
            exit(3)
        }
        let frame = NSRect(x: 0, y: 0, width: 1440, height: 900)
        let window = NSWindow(contentRect: frame, styleMask: [.titled, .closable],
                              backing: .buffered, defer: false)
        window.title = "Web Crawler Host"
        window.makeKeyAndOrderFront(nil)

        let selector = NSSelectorFromString("initWithFrame:isPreview:")
        let saver: NSView?
        if let method = class_getInstanceMethod(cls, selector) {
            let allocated = (cls as AnyObject).perform(NSSelectorFromString("alloc"))!.takeUnretainedValue()
            typealias Init = @convention(c) (AnyObject, Selector, NSRect, Bool) -> AnyObject
            let imp = method_getImplementation(method)
            let initFn = unsafeBitCast(imp, to: Init.self)
            saver = initFn(allocated, selector, frame, false) as? NSView
        } else { saver = nil }
        guard let view = saver else {
            NSLog("HostApp: cannot instantiate ScreenSaverView")
            exit(4)
        }
        view.frame = frame
        view.autoresizingMask = [.width, .height]
        window.contentView = view
        if let screenSaverView = view as? ScreenSaverView {
            screenSaverView.startAnimation()
            NSLog("HostApp: animation started, backing scale %.1f", window.backingScaleFactor)
        } else {
            NSLog("HostApp: principal class is not a ScreenSaverView")
        }

        var seconds = args.count > 3 ? Double(args[3]) ?? 45 : 45
        let burst = args.count > 4 ? Int(args[4]) ?? 1 : 1
        let spacing = args.count > 5 ? Double(args[5]) ?? 12 : 12
        let prefix = args[2]
        func report(_ tag: String) {
            if let diag = view.perform(NSSelectorFromString("crawlerDiagnostics"))?.takeUnretainedValue() as? NSDictionary {
                NSLog("HostApp: diagnostics[%@] %@", tag, diag)
            }
        }
        func snapshot(_ index: Int) {
            let path = burst > 1 ? prefix + "-\(index).png" : prefix
            report("t\(index)")
            view.perform(NSSelectorFromString("crawlerCaptureSnapshot:"), with: path)
            NSLog("HostApp: snapshot requested to %@", path)
        }
        Timer.scheduledTimer(withTimeInterval: 3, repeats: false) { _ in report("early") }
        for index in 0..<burst {
            Timer.scheduledTimer(withTimeInterval: seconds + Double(index) * spacing, repeats: false) { _ in
                snapshot(index)
            }
        }
        seconds += Double(burst) * spacing + 4
        Timer.scheduledTimer(withTimeInterval: seconds, repeats: false) { _ in
            NSApplication.shared.terminate(nil)
        }
        app.run()
    }
}
