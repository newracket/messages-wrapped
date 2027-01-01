import AppKit
import Contacts
import Foundation
import SQLite3

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let fm = FileManager.default
let root = Bundle.main.bundleURL.deletingLastPathComponent()
enum RecapSource {
    case messages, calls

    var label: String { self == .calls ? "Calls & FaceTime" : "iMessage" }
    var filename: String { self == .calls ? "CallHistory.storedata" : "chat.db" }
    var folderPath: String {
        self == .calls ? "Library/Application Support/CallHistoryDB" : "Library/Messages"
    }
    var liveFolder: URL { fm.homeDirectoryForCurrentUser.appendingPathComponent(folderPath) }
    var dashboard: URL {
        self == .calls ? root.deletingLastPathComponent().appendingPathComponent("calls") : root
    }
    var database: URL {
        let copy = dashboard.appendingPathComponent("import").appendingPathComponent(filename)
        return fm.fileExists(atPath: copy.path) ? copy : liveFolder.appendingPathComponent(filename)
    }
}

let python = ["/Library/Frameworks/Python.framework/Versions/3.12/bin/python3","/opt/homebrew/bin/python3","/usr/local/bin/python3","/usr/bin/python3"].first { fm.isExecutableFile(atPath:$0) }

func ask(_ title:String, _ body:String, _ buttons:[String]) -> Int {
    let alert = NSAlert()
    alert.messageText = title
    alert.informativeText = body
    buttons.forEach { alert.addButton(withTitle:$0) }
    app.activate(ignoringOtherApps:true)
    return alert.runModal().rawValue - NSApplication.ModalResponse.alertFirstButtonReturn.rawValue
}
func readable(_ url:URL) -> Bool {
    guard let file = try? FileHandle(forReadingFrom:url) else {return false}
    try? file.close()
    return true
}
class FolderShortcut:NSButton {
    weak var panel:NSOpenPanel?
    var folder: URL?
    @objc func goHome() { panel?.directoryURL = folder }
}
func choose(_ source: RecapSource) -> URL? {
    let panel = NSOpenPanel()
    panel.message = "Select the folder containing \(source.filename). Press ⇧⌘G and enter ~/\(source.folderPath) to go there."
    panel.directoryURL = source.liveFolder
    panel.canChooseFiles = true
    let shortcut=FolderShortcut(title:"Go to \(source.liveFolder.lastPathComponent) folder",target:nil,action:#selector(FolderShortcut.goHome))
    shortcut.target=shortcut
    shortcut.panel=panel
    shortcut.folder=source.liveFolder
    shortcut.sizeToFit()
    panel.accessoryView=shortcut
    app.activate(ignoringOtherApps:true)
    panel.canChooseDirectories = true
    panel.prompt = "Select"
    guard panel.runModal() == .OK, let dir=panel.url else {return nil}
    if dir.lastPathComponent == source.filename { return dir }
    return dir.appendingPathComponent(source.filename)
}
func contacts(_ store:CNContactStore) throws -> Data {
    let keys:[CNKeyDescriptor] = [CNContactFormatter.descriptorForRequiredKeys(for:.fullName),
        CNContactPhoneNumbersKey as CNKeyDescriptor,CNContactEmailAddressesKey as CNKeyDescriptor]
    var rows:[[String:Any]]=[]
    try store.enumerateContacts(with:CNContactFetchRequest(keysToFetch:keys)) { c, _ in
        guard let name=CNContactFormatter.string(from:c,style:.fullName), !name.isEmpty else {return}
        let handles = c.phoneNumbers.map{$0.value.stringValue} + c.emailAddresses.map{String($0.value)}
        rows.append(["name":name,"handles":handles])
    }
    return try JSONSerialization.data(withJSONObject:rows)
}
func stop(_ note:String) {
    _ = ask("Couldn’t build your recap",note,["Close"])
    app.terminate(nil)
}

func snapshotDatabase(from source: URL, to destination: URL) throws {
    func databaseError(_ db: OpaquePointer?, _ operation: String) -> NSError {
        let details = db.map { String(cString: sqlite3_errmsg($0)) } ?? "SQLite unavailable"
        return NSError(domain: "MessagesImporter", code: Int(SQLITE_ERROR),
                       userInfo: [NSLocalizedDescriptionKey: "\(operation). \(details)"])
    }

    var original: OpaquePointer?
    defer { sqlite3_close(original) }
    guard sqlite3_open_v2(source.path, &original, SQLITE_OPEN_READONLY, nil) == SQLITE_OK else {
        throw databaseError(original, "Couldn’t open the database")
    }
    sqlite3_busy_timeout(original, 5000)
    var snapshot: OpaquePointer?
    defer { sqlite3_close(snapshot) }
    guard sqlite3_open_v2(destination.path, &snapshot, SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE, nil) == SQLITE_OK else {
        throw databaseError(snapshot, "Couldn’t create a temporary snapshot")
    }
    guard let backup = sqlite3_backup_init(snapshot, "main", original, "main") else {
        throw databaseError(snapshot, "Couldn’t start the database snapshot")
    }
    let result = sqlite3_backup_step(backup, -1)
    let finish = sqlite3_backup_finish(backup)
    guard result == SQLITE_DONE, finish == SQLITE_OK else {
        throw databaseError(snapshot, "Couldn’t finish the database snapshot")
    }
}

func run(_ source: RecapSource, _ db:URL, _ data:Data) {
    guard let python=python, let script=Bundle.main.url(forResource:"export",withExtension:"py") else {
        stop("This importer needs Python 3.9 or newer and its bundled export.py.");return
    }
    let progress=NSAlert()
    progress.messageText="Building your \(source.label) recap…"
    progress.informativeText="Reading your history locally. Large imports can take a minute."
    let bar=NSProgressIndicator(frame:NSRect(x:0,y:0,width:270,height:16))
    bar.isIndeterminate=true
    bar.startAnimation(nil)
    progress.accessoryView=bar
    progress.window.center()
    progress.window.makeKeyAndOrderFront(nil)
    DispatchQueue.global(qos:.userInitiated).async {
        let staging = URL(fileURLWithPath: NSTemporaryDirectory(), isDirectory: true)
            .appendingPathComponent("MessagesRecap-\(UUID().uuidString)", isDirectory: true)
        defer { try? fm.removeItem(at: staging) }
        let snapshot = staging.appendingPathComponent(source.filename)
        do {
            try fm.createDirectory(at: staging, withIntermediateDirectories: false,
                                   attributes: [.posixPermissions: 0o700])
            try snapshotDatabase(from: db, to: snapshot)
        } catch {
            DispatchQueue.main.async {
                progress.window.orderOut(nil)
                let option = ask("Couldn’t read \(source.label)", error.localizedDescription +
                    "\n\nTry selecting the entire folder at ~/\(source.folderPath) so the importer can read the database and its companion files. You can also select a Finder copy of the database with its companion files.",
                    ["Choose Folder", "Close"])
                if option == 0 { begin(source, forcePicker: true) }
                else { app.terminate(nil) }
            }
            return
        }
        let process=Process(), input=Pipe(), output=Pipe()
        process.executableURL=URL(fileURLWithPath:python)
        process.arguments=["-I",script.path,snapshot.path,"--output",source.dashboard.appendingPathComponent("private").path,"--contacts-stdin"]
        if source == .calls { process.arguments?.append("--calls") }
        process.standardInput=input
        process.standardOutput=output
        process.standardError=output
        do {
            try process.run()
            try input.fileHandleForWriting.write(contentsOf:data)
            try input.fileHandleForWriting.close()
            let message=String(decoding:output.fileHandleForReading.readDataToEndOfFile(),as:UTF8.self)
            process.waitUntilExit()
            try? fm.removeItem(at: staging)
            DispatchQueue.main.async {
                progress.window.orderOut(nil)
                guard process.terminationStatus==0 else {
                    stop(message);return
                }
                NSWorkspace.shared.open(source.dashboard.appendingPathComponent("index.html"))
                app.terminate(nil)
            }
        } catch {
            DispatchQueue.main.async {progress.window.orderOut(nil);stop(error.localizedDescription)}
        }
    }
}
func begin(_ source: RecapSource, forcePicker: Bool = false){
    let db:URL
    if !forcePicker && readable(source.database) {db=source.database}
    else {
        guard let file=choose(source) else {app.terminate(nil);return}
        db=file
    }
    guard readable(db) else {
        let option = ask("Couldn’t access \(source.filename)",
                         "Select ~/\(source.folderPath), or copy \(source.filename) and its -wal and -shm files, if present, using Finder. Then choose the folder containing that copy.",
                         ["Choose Folder", "Close"])
        if option == 0 { DispatchQueue.main.async { begin(source, forcePicker: true) } }
        else { app.terminate(nil) }
        return
    }
    let option=ask("Build \(source.label) recap?", "Read \(db.path) in read-only mode. This creates an unencrypted recap in the dashboard’s local private folder. If your Desktop syncs to iCloud, move this folder to a local-only location first.\n\nUse Contacts to match names, or continue with masked numbers and emails.",["Use Contacts","Skip Contacts","Cancel"])
    if option==2 {app.terminate(nil);return}
    let empty=Data("[]".utf8)
    if option==1 {run(source, db,empty);return}
    let store=CNContactStore()
    store.requestAccess(for:.contacts) { allowed, _ in
        let data = allowed ? try? contacts(store) : nil
        DispatchQueue.main.async {
            if data==nil && ask("Contacts unavailable","You can continue with masked numbers and emails, or review Contacts access in System Settings and reopen the importer.",["Continue","Cancel"])==1 {app.terminate(nil);return}
            run(source, db,data ?? empty)
        }
    }
}
class LaunchDelegate:NSObject, NSApplicationDelegate {
    private var window: NSWindow?
    private var importButton: NSButton?
    private var status: NSTextField?
    private var source: RecapSource = .messages
    private var picker: NSPopUpButton?

    func applicationDidFinishLaunching(_ notification:Notification) {
        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 480, height: 250),
            styleMask: [.titled, .closable, .miniaturizable],
            backing: .buffered, defer: false
        )
        window.title = "Import Messages"
        window.isReleasedWhenClosed = false
        window.center()

        let heading = NSTextField(labelWithString: "Build your recap")
        heading.font = .systemFont(ofSize: 22, weight: .semibold)
        let status = NSTextField(wrappingLabelWithString:
            "Choose the history you want to import. Your recap is saved on this Mac.")
        let button = NSButton(title: "Continue to Import", target: self, action: #selector(startImport))
        button.bezelStyle = .rounded
        button.keyEquivalent = "\r"
        let picker = NSPopUpButton()
        picker.addItems(withTitles: ["iMessage", "Calls & FaceTime"])
        picker.setAccessibilityLabel("History to import")
        picker.selectItem(at: source == .calls ? 1 : 0)
        let stack = NSStackView(views: [heading, status, picker, button])
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 16
        stack.translatesAutoresizingMaskIntoConstraints = false
        if let content = window.contentView {
            content.addSubview(stack)
            NSLayoutConstraint.activate([
                stack.leadingAnchor.constraint(equalTo: content.leadingAnchor, constant: 24),
                stack.trailingAnchor.constraint(equalTo: content.trailingAnchor, constant: -24),
                stack.centerYAnchor.constraint(equalTo: content.centerYAnchor),
                status.widthAnchor.constraint(equalTo: stack.widthAnchor)
            ])
        }
        self.window = window
        self.importButton = button
        self.status = status
        self.picker = picker
        showWindow()
    }

    private func showWindow() {
        NSApp.activate(ignoringOtherApps: true)
        window?.makeKeyAndOrderFront(nil)
    }

    @objc private func startImport() {
        importButton?.isEnabled = false
        let selected: RecapSource = picker?.indexOfSelectedItem == 1 ? .calls : .messages
        picker?.isEnabled = false
        status?.stringValue = "Opening your \(selected.label) history. Check for a macOS prompt."
        DispatchQueue.main.async { begin(selected) }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        showWindow()
        return false
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return importButton?.isEnabled != false
    }

    func application(_ application:NSApplication, open urls:[URL]) {
        if importButton?.isEnabled != false,
           let url = urls.first, url.scheme == "imessage-wrapped" {
            source = url.host == "calls" ? .calls : .messages
            picker?.selectItem(at: source == .calls ? 1 : 0)
        }
        showWindow()
    }
}
let delegate=LaunchDelegate()
app.delegate=delegate
app.run()
