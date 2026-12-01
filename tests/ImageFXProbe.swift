import AppKit
import WebKit

@main
enum ImageFXProbe {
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
        let args = CommandLine.arguments
        let prefix = args.count > 1 ? args[1] : "dist/imgfx-probe"
        let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1440, height: 900),
                              styleMask: [.titled, .closable], backing: .buffered, defer: false)
        let parent = NSView(frame: NSRect(x: 0, y: 0, width: 1440, height: 900))
        window.contentView = parent
        window.makeKeyAndOrderFront(nil)
        let options = ["count": 1 as NSObject, "fps": 30 as NSObject, "scroll": 1.0 as NSObject,
                       "theme": "dark" as NSObject, "speed": 1 as NSObject] as [String: NSObject]
        let library = Library.directory
        let testSource = LibraryArticleSource(root: library, articles: Library.articles(), kind: "test")
        let player = ArticlePlayer(parent: parent, resource: URL(fileURLWithPath: "Resources/web"),
                                   options: options, seed: 4242, instanceID: "probe", source: testSource) {
            fatalError("Library fallback triggered unexpectedly")
        }
        player.start()
        let driver = Timer.scheduledTimer(withTimeInterval: 1.0 / 30.0, repeats: true) { _ in
            player.crawlerTick(NSNumber(value: Date().timeIntervalSince1970 * 1000))
        }
        RunLoop.main.add(driver, forMode: .common)

        var settled = false
        var stats: [String: Int] = [:]
        for _ in 0..<120 {
            pump(0.5)
            stats = player.diagnostics
            if (stats["targets"] ?? 0) > 300 && (stats["spiders"] ?? 0) >= 1 { settled = true; break }
        }
        precondition(settled, "overlay never reported targets/spiders: \(stats)")
        print("Settled: targets=\(stats["targets"] ?? 0)")

        var gripShots = 0, strandShots = 0, maxGrips = 0, samples = 0
        var beadShots = 0
        var lastInk = 0
        var wordShots = 0
        var wordBursts = 0
        var distinctWords = 0
        var lastReactionInk = 0
        var prevReactions = 0
        var reactionInk = 0
        let deadline = Date().addingTimeInterval(170)
        var lastStats = ""
        while Date() < deadline && (gripShots < 1 || beadShots < 3 || distinctWords < 2) {
            pump(0.22)
            stats = player.diagnostics
            let grips = stats["grips"] ?? 0
            let totalSamples = stats["samples"] ?? 0
            let ink = stats["sampleInk"] ?? 0
            let reactions = stats["reactions"] ?? 0
            let rInk = stats["reactionInk"] ?? 0
            maxGrips = max(maxGrips, grips)
            let newSample = totalSamples > samples && ink != 0
            if newSample { samples = totalSamples; lastInk = ink }
            let newReaction = reactions > prevReactions && rInk != 0
            if newReaction {
                reactionInk = rInk
                if rInk != lastReactionInk { distinctWords += 1 }
                lastReactionInk = rInk
            }
            prevReactions = reactions
            if (grips > 0 && gripShots < 1) {
                let path = "\(prefix)-grip-\(gripShots).png" as NSString
                player.perform(NSSelectorFromString("crawlerSnapshot:"), with: path)
                gripShots += 1
                print("snapshot grip grips=\(grips) samplesTotal=\(totalSamples)")
                pump(1.2)
            } else if newSample && beadShots < 3 {
                for offset in [0.05, 0.5, 0.95] {
                    pump(offset)
                    let path = "\(prefix)-bead-\(beadShots).png" as NSString
                    player.perform(NSSelectorFromString("crawlerSnapshot:"), with: path)
                    print("snapshot bead-\(beadShots) ink=#\(String(lastInk, radix: 16)) samplesTotal=\(samples)")
                    beadShots += 1
                }
                pump(1.0)
            } else if newReaction && wordShots < 6 {
                for offset in [0.08, 0.45, 1.1] {
                    pump(offset)
                    let path = "\(prefix)-word-\(wordShots).png" as NSString
                    player.perform(NSSelectorFromString("crawlerSnapshot:"), with: path)
                    print("snapshot word-\(wordShots) ink=#\(String(reactionInk, radix: 16)) reactions=\(reactions)")
                    wordShots += 1
                }
                wordBursts += 1
                pump(0.8)
            }
            lastStats = "grips=\(grips) samples=\(totalSamples) reactions=\(reactions) tears=\(stats["tears"] ?? 0)"
        }
        _ = wordBursts
        driver.invalidate()
        player.stop()
        print("ImageFX probe done: \(lastStats) maxGrips=\(maxGrips) samples=\(samples) gripShots=\(gripShots) beadShots=\(beadShots) wordShots=\(wordShots)")
    }
}
