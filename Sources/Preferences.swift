import AppKit
import ScreenSaver

struct SaverPreference {
    let key: String
    let title: String
    let labels: [String]
    let values: [NSObject]
    let initial: Int

    init(_ key: String, _ title: String, _ labels: [String], _ values: [NSObject], _ initial: Int) {
        self.key = key
        self.title = title
        self.labels = labels
        self.values = values
        self.initial = initial
    }
}

enum Preferences {
    static let identifier = "local.finnguyen.web-crawler"
    static let extensionIdentifier = "local.finnguyen.web-crawler.screensaver"
    static var options: [SaverPreference] {
        [
            .init("count", "Maximum spiders", ["1", "2", "3"], [1, 2, 3].map(NSNumber.init(value:)), 0),
            .init("size", "Spider size", ["Small", "Medium", "Large"], [0.78, 1, 1.24].map(NSNumber.init(value:)), 1),
            .init("speed", "Movement speed", ["Slow", "Normal", "Fast"], [0.7, 1, 1.35].map(NSNumber.init(value:)), 1),
            .init("scroll", "Page scroll speed", ["Slow", "Human", "Fast"], [0.55, 1, 1.6].map(NSNumber.init(value:)), 1),
            .init("fps", "Frame rate", ["Eco (15 FPS)", "Balanced (30 FPS)", "Smooth (60 FPS)"], [15, 30, 60].map(NSNumber.init(value:)), 1),
            .init("theme", "Theme", ["Dark", "Graphite"], ["dark" as NSString, "graphite" as NSString], 0),
            .init("content", "Content type", ["Technical documents", "Systems and networking", "Data and computing"],
                  ["technical" as NSString, "systems" as NSString, "data" as NSString], 0),
            .init("density", "Text density", ["Low", "Medium", "High"],
                  ["low" as NSString, "medium" as NSString, "high" as NSString], 2),
            .init("glitch", "Glitch intensity", ["Off", "Subtle", "Strong"],
                  ["off" as NSString, "subtle" as NSString, "strong" as NSString], 1),
            .init("silk", "Silk threads", ["Off", "Enabled"], [NSNumber(value: false), NSNumber(value: true)], 1),
            .init("wordEffects", "Special word effects", ["Off", "Enabled"], [NSNumber(value: false), NSNumber(value: true)], 1),
            .init("effectFrequency", "Word effect frequency", ["Occasional", "Normal", "Frequent"],
                  ["occasional" as NSString, "normal" as NSString, "frequent" as NSString], 1),
            .init("reproduction", "Spider eggs", ["Off", "Enabled"], [NSNumber(value: false), NSNumber(value: true)], 1),
            .init("fragments", "Maximum fragments", (1...8).map(String.init), (1...8).map(NSNumber.init(value:)), 4),
            .init("shuffle", "Article order", ["Shuffle", "Sequential"], ["shuffle" as NSString, "sequential" as NSString], 0),
            .init("articleLimit", "Articles in rotation", ["All", "3", "5", "10"], [0, 3, 5, 10].map(NSNumber.init(value:)), 0)
        ]
    }

    static func load(moduleName: String = identifier) -> [String: NSObject] {
        load(from: ScreenSaverDefaults(forModuleWithName: moduleName))
    }

    static func load(from store: UserDefaults?) -> [String: NSObject] {
        Dictionary(uniqueKeysWithValues: options.map { option in
            let candidate = store?.object(forKey: option.key) as? NSObject
            return (option.key, option.values.first { $0 == candidate } ?? option.values[option.initial])
        })
    }

    static func save(_ values: [String: NSObject], moduleName: String = identifier) {
        guard let store = ScreenSaverDefaults(forModuleWithName: moduleName) else { return }
        for option in options {
            store.set(option.values.first { $0 == values[option.key] } ?? option.values[option.initial], forKey: option.key)
        }
        store.synchronize()
    }
}
