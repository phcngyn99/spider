import Foundation
import Darwin

struct LibraryArticle: Equatable {
    var title: String
    var url: URL
}

struct LibraryArticleSource {
    var root: URL
    var articles: [LibraryArticle]
    var kind: String
}

enum Library {
    static var directory: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSHomeDirectory() + "/Library/Application Support")
        let dir = base.appendingPathComponent("Web Crawler/Wikipedia", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    static func isArticleFile(_ url: URL) -> Bool {
        guard url.pathExtension.lowercased() == "html" else { return false }
        let name = url.lastPathComponent
        guard !name.hasPrefix(".") else { return false }
        let parent = url.deletingLastPathComponent()
        if parent.lastPathComponent.hasSuffix("_files") { return false }
        guard let handle = try? FileHandle(forReadingFrom: url) else { return false }
        defer { try? handle.close() }
        let head = (try? handle.read(upToCount: 8192)) ?? Data()
        let text = String(data: head, encoding: .utf8) ?? String(data: head, encoding: .isoLatin1) ?? ""
        return text.range(of: "https?://([A-Za-z0-9-]+\\.)*wikipedia\\.org/wiki/",
                          options: [.regularExpression, .caseInsensitive]) != nil
    }

    static func articles() -> [LibraryArticle] {
        articles(in: directory)
    }

    static func articles(in directory: URL) -> [LibraryArticle] {
        let manager = FileManager.default
        guard let enumerator = manager.enumerator(at: directory, includingPropertiesForKeys: [.isDirectoryKey],
                                                  options: [.skipsHiddenFiles]) else { return [] }
        var found: [LibraryArticle] = []
        for case let url as URL in enumerator {
            var isDirectory: ObjCBool = false
            if manager.fileExists(atPath: url.path, isDirectory: &isDirectory), isDirectory.boolValue {
                if url.lastPathComponent.hasSuffix("_files") { enumerator.skipDescendants() }
                continue
            }
            guard isArticleFile(url) else { continue }
            found.append(LibraryArticle(title: title(of: url), url: url))
        }
        return found.sorted { $0.title.localizedCaseInsensitiveCompare($1.title) == .orderedAscending }
    }

    static func source(bundledAt: URL) -> LibraryArticleSource? {
        let bundled = articles(in: bundledAt)
        if !bundled.isEmpty {
            return LibraryArticleSource(root: bundledAt, articles: bundled, kind: "bundle")
        }
        return nil
    }

    static func title(of url: URL) -> String {
        var name = url.deletingPathExtension().lastPathComponent
        for suffix in [" - Wikipedia", " – Wikipedia", " - 维基百科", " - Wikipédia"] where name.hasSuffix(suffix) {
            name = String(name.dropLast(suffix.count))
        }
        return name.isEmpty ? url.deletingPathExtension().lastPathComponent : name
    }

    static func pool(limit: Int, shuffle: Bool, random: () -> Double) -> [LibraryArticle] {
        pool(from: articles(), limit: limit, shuffle: shuffle, random: random)
    }

    static func pool(from articles: [LibraryArticle], limit: Int, shuffle: Bool,
                     random: () -> Double) -> [LibraryArticle] {
        var all = articles
        if shuffle && all.count > 1 {
            for index in stride(from: all.count - 1, through: 1, by: -1) {
                let swap = min(index, Int(random() * Double(index + 1)))
                all.swapAt(index, swap)
            }
        }
        if limit > 0 && all.count > limit { all = Array(all.prefix(limit)) }
        return all
    }

    static func pick(from pool: [LibraryArticle], after previous: LibraryArticle?) -> LibraryArticle? {
        guard !pool.isEmpty else { return nil }
        guard pool.count > 1, let previous else { return pool[0] }
        let others = pool.filter { $0 != previous }
        guard !others.isEmpty else { return pool[0] }
        return others[Int.random(in: others.indices)]
    }

    static func next(after previous: LibraryArticle?, in pool: [LibraryArticle]) -> LibraryArticle? {
        guard !pool.isEmpty else { return nil }
        guard let previous, let index = pool.firstIndex(of: previous) else { return pool[0] }
        return pool[(index + 1) % pool.count]
    }
}

final class LibraryRotation {
    static let shared = LibraryRotation()

    private struct Reservation: Codable {
        var processID: Int32
        var articlePath: String
        var updatedAt: TimeInterval
    }

    private let storageURL: URL

    init(storageURL: URL? = nil) {
        if let testPath = ProcessInfo.processInfo.environment["WEB_CRAWLER_TEST_ROTATION_FILE"] {
            self.storageURL = URL(fileURLWithPath: testPath)
        } else {
            self.storageURL = storageURL ?? Library.directory.deletingLastPathComponent()
                .appendingPathComponent("active-display-pages.json")
        }
    }

    func pick(for owner: String, from pool: [LibraryArticle], after previous: LibraryArticle?,
              shuffle: Bool) -> LibraryArticle? {
        guard !pool.isEmpty else {
            release(owner)
            return nil
        }

        guard let result = withReservations({ reservations -> LibraryArticle? in
            let now = Date().timeIntervalSince1970
            reservations = reservations.filter {
                isProcessRunning($0.value.processID) && now - $0.value.updatedAt < 600
            }
            let reserved = Set(reservations.compactMap { key, reservation in
                key == owner ? nil : reservation.articlePath
            })
            let unreserved = pool.filter { !reserved.contains($0.url.standardizedFileURL.path) }
            let candidates = unreserved.isEmpty ? pool : unreserved
            let selected: LibraryArticle?
            if shuffle {
                if let previous, candidates.count > 1 {
                    selected = candidates.filter { $0 != previous }.randomElement() ?? candidates.randomElement()
                } else {
                    selected = candidates.randomElement()
                }
            } else {
                let start = previous.flatMap { pool.firstIndex(of: $0) } ?? -1
                selected = (1...pool.count).lazy
                    .map { pool[(start + $0) % pool.count] }
                    .first { candidates.contains($0) && (pool.count == 1 || $0 != previous) }
            }
            guard let selected else {
                reservations.removeValue(forKey: owner)
                return nil
            }
            reservations[owner] = Reservation(processID: getpid(),
                articlePath: selected.url.standardizedFileURL.path, updatedAt: now)
            return selected
        }) else {
            return shuffle ? Library.pick(from: pool, after: previous) : Library.next(after: previous, in: pool)
        }
        return result
    }

    func release(_ owner: String) {
        _ = withReservations { reservations in
            let now = Date().timeIntervalSince1970
            reservations = reservations.filter {
                isProcessRunning($0.value.processID) && now - $0.value.updatedAt < 600
            }
            reservations.removeValue(forKey: owner)
            return true
        }
    }

    private func withReservations<Result>(_ body: (inout [String: Reservation]) -> Result) -> Result? {
        let manager = FileManager.default
        try? manager.createDirectory(at: storageURL.deletingLastPathComponent(), withIntermediateDirectories: true)
        let lockURL = storageURL.appendingPathExtension("lock")
        let descriptor = open(lockURL.path, O_CREAT | O_RDWR, mode_t(S_IRUSR | S_IWUSR))
        guard descriptor >= 0 else { return nil }
        defer { close(descriptor) }
        guard flock(descriptor, LOCK_EX) == 0 else { return nil }
        defer { _ = flock(descriptor, LOCK_UN) }

        var reservations = (try? Data(contentsOf: storageURL))
            .flatMap { try? JSONDecoder().decode([String: Reservation].self, from: $0) } ?? [:]
        let result = body(&reservations)
        if let data = try? JSONEncoder().encode(reservations) {
            try? data.write(to: storageURL, options: .atomic)
        }
        return result
    }

    private func isProcessRunning(_ processID: Int32) -> Bool {
        guard processID > 0 else { return false }
        if kill(processID, 0) == 0 { return true }
        return errno == EPERM
    }
}
