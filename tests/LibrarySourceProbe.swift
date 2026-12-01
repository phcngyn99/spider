import Foundation

@main
enum LibrarySourceProbe {
    static func main() throws {
        if CommandLine.arguments.count == 2, CommandLine.arguments[1] == "--rotation-child" {
            let sample = [
                LibraryArticle(title: "A", url: URL(fileURLWithPath: "/A.html")),
                LibraryArticle(title: "B", url: URL(fileURLWithPath: "/B.html"))
            ]
            guard let article = LibraryRotation.shared.pick(for: UUID().uuidString, from: sample,
                                                             after: nil, shuffle: false) else {
                fatalError("Child process could not reserve a page.")
            }
            print(article.title)
            Thread.sleep(forTimeInterval: 1)
            return
        }
        let root = FileManager.default.temporaryDirectory
            .appendingPathComponent("web-crawler-library-source-\(UUID().uuidString)", isDirectory: true)
        defer { try? FileManager.default.removeItem(at: root) }

        let bundled = root.appendingPathComponent("bundle", isDirectory: true)
        let user = root.appendingPathComponent("user", isDirectory: true)
        try FileManager.default.createDirectory(at: bundled, withIntermediateDirectories: true)
        try FileManager.default.createDirectory(at: user, withIntermediateDirectories: true)
        try Data("<!-- saved from https://en.wikipedia.org/wiki/Bundled --><html><head><title>Bundled - Wikipedia</title></head></html>".utf8)
            .write(to: bundled.appendingPathComponent("Bundled.html"))
        try Data("<!-- saved from https://en.wikipedia.org/wiki/User --><html><head><title>User - Wikipedia</title></head></html>".utf8)
            .write(to: user.appendingPathComponent("User.html"))
        try Data("<html><head><title>Tiny - Wikipedia</title></head><body>not a saved Wikipedia page</body></html>".utf8)
            .write(to: bundled.appendingPathComponent("Tiny.html"))

        let sample = [
            LibraryArticle(title: "A", url: URL(fileURLWithPath: "/A.html")),
            LibraryArticle(title: "B", url: URL(fileURLWithPath: "/B.html")),
            LibraryArticle(title: "C", url: URL(fileURLWithPath: "/C.html")),
            LibraryArticle(title: "D", url: URL(fileURLWithPath: "/D.html"))
        ]
        let shuffledAll = Library.pool(from: sample, limit: 0, shuffle: true, random: { 0.5 })
        guard shuffledAll.count == sample.count, shuffledAll != sample else {
            fatalError("Shuffle must randomize the full library when article limit is All.")
        }
        let sharedRotationURL = root.appendingPathComponent("active-pages.json")
        var workers: [(Process, Pipe)] = []
        for _ in 0..<2 {
            let process = Process()
            let output = Pipe()
            process.executableURL = URL(fileURLWithPath: CommandLine.arguments[0])
            process.arguments = ["--rotation-child"]
            var environment = ProcessInfo.processInfo.environment
            environment["WEB_CRAWLER_TEST_ROTATION_FILE"] = sharedRotationURL.path
            process.environment = environment
            process.standardOutput = output
            try process.run()
            workers.append((process, output))
        }
        let childPages = workers.map { process, output -> String in
            process.waitUntilExit()
            guard process.terminationStatus == 0,
                  let value = String(data: output.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) else {
                fatalError("Page reservation subprocess failed.")
            }
            return value.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        guard Set(childPages).count == 2 else {
            fatalError("Separate screensaver processes must reserve different active pages.")
        }
        let rotation = LibraryRotation(storageURL: root.appendingPathComponent("rotation-local.json"))
        guard let first = rotation.pick(for: "display-1", from: shuffledAll, after: nil, shuffle: true),
              let second = rotation.pick(for: "display-2", from: shuffledAll, after: nil, shuffle: true),
              first != second,
              let next = rotation.pick(for: "display-1", from: shuffledAll, after: first, shuffle: true),
              next != second else {
            fatalError("Active displays must start on and remain on different articles.")
        }
        rotation.release("display-2")
        let sequential = LibraryRotation(storageURL: root.appendingPathComponent("rotation-sequential.json"))
        guard let firstSequential = sequential.pick(for: "display-1", from: sample, after: nil, shuffle: false),
              let secondSequential = sequential.pick(for: "display-2", from: sample, after: nil, shuffle: false),
              firstSequential != secondSequential,
              sequential.pick(for: "display-1", from: sample, after: firstSequential, shuffle: false) != secondSequential else {
            fatalError("Sequential screens must also keep different active pages.")
        }

        guard let packaged = Library.source(bundledAt: bundled),
              packaged.kind == "bundle", packaged.root == bundled,
              packaged.articles.map(\.title) == ["Bundled"] else {
            fatalError("Bundled pages must win when both sources exist.")
        }

        try FileManager.default.removeItem(at: bundled.appendingPathComponent("Bundled.html"))
        guard Library.source(bundledAt: bundled) == nil else {
            fatalError("Missing bundled pages must not select a different user's page set.")
        }

        print("Library source probe: saved Wikipedia pages only; generated lookalikes and user-library differences excluded.")
    }
}
