// macOS window around the editor. It starts the bundled server.js and shows it in a web view, and adds what a
// browser normally provides: file dialogs, downloads, alert and prompt boxes, and the Edit menu. Build: ./build-app.sh
// shortcut: runs server.js with the Node your login shell finds, so the app needs Node installed; move the OpenRouter call into Swift if it must run without Node.
import Cocoa
import WebKit

let port = "8791" // fixed: the autosave belongs to the address, so a new port on each launch would lose it
let home = URL(string: "http://127.0.0.1:\(port)/")!

final class App: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate {
  var window: NSWindow!
  var web: WKWebView!
  let server = Process()
  var log = "", shown = false

  func applicationDidFinishLaunching(_ note: Notification) {
    web = WKWebView(frame: .zero, configuration: WKWebViewConfiguration())
    web.uiDelegate = self
    web.navigationDelegate = self
    window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 820), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
    window.title = "Pixel Sprite Forge"
    window.contentView = web
    window.center()
    window.setFrameAutosaveName("main")
    window.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)

    // a login shell finds Node and OPENROUTER_API_KEY the same way Terminal does; an app opened from Finder sees neither
    let out = Pipe()
    server.executableURL = URL(fileURLWithPath: "/bin/zsh")
    server.arguments = ["-ilc", "exec node \"$0\"", Bundle.main.path(forResource: "server", ofType: "js")!]
    server.environment = ProcessInfo.processInfo.environment.merging(["PORT": port]) { $1 }
    server.standardOutput = out
    server.standardError = out
    out.fileHandleForReading.readabilityHandler = { handle in
      let text = String(decoding: handle.availableData, as: UTF8.self)
      DispatchQueue.main.async { self.log += text; if self.log.contains(home.absoluteString.dropLast()) { self.show() } }
    }
    // if it stops early the port may be held by another copy of this app, and that copy's server works just as well
    server.terminationHandler = { _ in DispatchQueue.main.async { self.show() } }
    do { try server.run() } catch { log = error.localizedDescription; show() }
  }
  func show() { if !shown { shown = true; web.load(URLRequest(url: home)) } }
  func applicationWillTerminate(_ note: Notification) { if server.isRunning { server.terminate() } }
  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
    let safe = log.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;")
    web.loadHTMLString("<body style='font:14px system-ui;padding:40px;background:#17181d;color:#e7e9ef'><h2>Pixel Sprite Forge could not start</h2><p>It needs Node.js. Install it from nodejs.org, then open the app again.</p><pre>\(safe)</pre>", baseURL: nil)
  }

  // ---- what the page asks the browser for ----
  func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
    let box = NSAlert()
    box.messageText = message
    box.beginSheetModal(for: window) { _ in completionHandler() }
  }
  func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
    let box = NSAlert(), field = NSTextField(frame: NSRect(x: 0, y: 0, width: 260, height: 24))
    box.messageText = prompt
    box.addButton(withTitle: "OK")
    box.addButton(withTitle: "Cancel")
    field.stringValue = defaultText ?? ""
    box.accessoryView = field
    box.window.initialFirstResponder = field
    box.beginSheetModal(for: window) { answer in completionHandler(answer == .alertFirstButtonReturn ? field.stringValue : nil) }
  }
  func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
    let panel = NSOpenPanel()
    panel.allowsMultipleSelection = parameters.allowsMultipleSelection
    panel.beginSheetModal(for: window) { answer in completionHandler(answer == .OK ? panel.urls : nil) }
  }
  // Save and Export are downloads to the page: ask where each one goes
  func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    decisionHandler(action.shouldPerformDownload ? .download : .allow)
  }
  func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
  func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
    let panel = NSSavePanel()
    panel.nameFieldStringValue = suggestedFilename
    panel.beginSheetModal(for: window) { answer in
      guard answer == .OK, let url = panel.url else { return completionHandler(nil) }
      try? FileManager.default.removeItem(at: url) // the panel already asked about replacing, and a download refuses to overwrite
      completionHandler(url)
    }
  }
  func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
    let box = NSAlert(error: error)
    box.beginSheetModal(for: window)
  }
}

// The page handles its own shortcuts first; what it leaves alone (typing in a text box) falls through to these menus.
let menus: [(String, [(String, Selector, String)])] = [
  ("Pixel Sprite Forge", [("Hide Pixel Sprite Forge", #selector(NSApplication.hide(_:)), "h"), ("Quit Pixel Sprite Forge", #selector(NSApplication.terminate(_:)), "q")]),
  ("Edit", [("Undo", Selector(("undo:")), "z"), ("Redo", Selector(("redo:")), "Z"), ("Cut", #selector(NSText.cut(_:)), "x"), ("Copy", #selector(NSText.copy(_:)), "c"), ("Paste", #selector(NSText.paste(_:)), "v"), ("Select All", #selector(NSText.selectAll(_:)), "a")]),
  ("Window", [("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"), ("Close", #selector(NSWindow.performClose(_:)), "w")]),
]
let bar = NSMenu()
for (title, items) in menus {
  let top = NSMenuItem(), sub = NSMenu(title: title)
  for (name, action, key) in items { sub.addItem(NSMenuItem(title: name, action: action, keyEquivalent: key)) }
  top.submenu = sub
  bar.addItem(top)
}
let app = NSApplication.shared, delegate = App()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.mainMenu = bar
app.run()
