import AppKit
import ScreenSaver

@main
enum PreferencesProbe {
    static func main() {
        let module = "local.finnguyen.web-crawler.test.\(UUID().uuidString)"
        let defaults = ScreenSaverDefaults(forModuleWithName: module)!
        defer { defaults.removePersistentDomain(forName: module); defaults.synchronize() }
        let initial = Preferences.load(moduleName: module)
        precondition(initial["count"] as? Int == 1, "Module-scoped defaults missing")
        var changed = initial
        changed["count"] = 3 as NSNumber
        changed["fps"] = 60 as NSNumber
        Preferences.save(changed, moduleName: module)
        let reloaded = Preferences.load(moduleName: module)
        precondition(reloaded["count"] as? Int == 3, "Module-scoped count did not persist")
        precondition(reloaded["fps"] as? Int == 60, "Module-scoped frame rate did not persist")
        print("Preferences probe: isolated screensaver domain round-tripped count and FPS.")
    }
}
