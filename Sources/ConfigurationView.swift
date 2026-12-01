import AppKit

final class ConfigurationView: NSObject {
    let window: NSWindow
    private var inputs: [String: NSPopUpButton] = [:]
    private let onSave: () -> Void

    init(onSave: @escaping () -> Void) {
        self.onSave = onSave
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 450, height: 520),
                          styleMask: [.titled], backing: .buffered, defer: false)
        super.init()
        window.title = "Web Crawler Options"
        window.isReleasedWhenClosed = false

        let values = Preferences.load()
        var rows = Preferences.options.map { option -> [NSView] in
            let label = NSTextField(labelWithString: option.title)
            let input = NSPopUpButton()
            input.setAccessibilityLabel(option.title)
            input.addItems(withTitles: option.labels)
            input.selectItem(at: option.values.firstIndex(of: values[option.key] ?? option.values[option.initial]) ?? option.initial)
            inputs[option.key] = input
            return [label, input]
        }
        let libraryPath = NSTextField(wrappingLabelWithString: Library.directory.path)
        libraryPath.isEditable = false
        libraryPath.isSelectable = true
        libraryPath.font = NSFont.systemFont(ofSize: NSFont.smallSystemFontSize)
        libraryPath.lineBreakMode = .byTruncatingMiddle
        let openFolder = NSButton(title: "Open Library Folder", target: self, action: #selector(openLibrary))
        let refresh = NSButton(title: "Refresh Library", target: self, action: #selector(refreshLibrary))
        let libraryButtons = NSStackView(views: [openFolder, refresh])
        libraryButtons.spacing = 8
        rows.append([NSTextField(labelWithString: "Wikipedia library"), NSStackView(views: [libraryPath, libraryButtons])])
        let grid = NSGridView(views: rows)
        grid.rowSpacing = 7
        grid.columnSpacing = 14
        grid.column(at: 0).xPlacement = .trailing
        grid.column(at: 1).xPlacement = .fill

        let defaults = NSButton(title: "Restore Defaults", target: self, action: #selector(restore))
        let cancel = NSButton(title: "Cancel", target: self, action: #selector(cancel))
        let save = NSButton(title: "OK", target: self, action: #selector(save))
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
        window.contentView = stack
        buttons.widthAnchor.constraint(equalTo: grid.widthAnchor).isActive = true
        window.setContentSize(stack.fittingSize)
    }

    @objc private func openLibrary() {
        NSWorkspace.shared.open(Library.directory)
    }

    @objc private func refreshLibrary() {
        _ = Library.articles()
        onSave()
    }

    @objc private func restore() {
        for option in Preferences.options { inputs[option.key]?.selectItem(at: option.initial) }
    }

    @objc private func cancel() { dismiss(.cancel) }

    @objc private func save() {
        let selection = Dictionary(uniqueKeysWithValues: Preferences.options.map { option in
            let index = inputs[option.key]?.indexOfSelectedItem ?? option.initial
            return (option.key, option.values[option.values.indices.contains(index) ? index : option.initial])
        })
        Preferences.save(selection)
        dismiss(.OK)
        onSave()
    }

    private func dismiss(_ response: NSApplication.ModalResponse) {
        if let parent = window.sheetParent {
            parent.endSheet(window, returnCode: response)
        } else {
            window.orderOut(nil)
        }
    }
}
