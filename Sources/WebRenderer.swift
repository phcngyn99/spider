import AppKit
import WebKit

final class WebRenderer: NSObject, WKNavigationDelegate {
    private weak var parent: NSView?
    private let resource: URL
    private let options: [String: NSObject]
    private var view: WKWebView?
    private var generation = 0
    private var attempts = 0
    private var timeout: DispatchWorkItem?
    private let useNativeRenderer: () -> Void

    init(parent: NSView, resource: URL, options: [String: NSObject], fallback: @escaping () -> Void) {
        self.parent = parent
        self.resource = resource
        self.options = options
        useNativeRenderer = fallback
    }

    func start() {
        guard let parent, view == nil else { return }
        attempts += 1
        generation += 1
        let current = generation
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.addUserScript(WKUserScript(source: "window.crawlerNative = true;",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let web = WKWebView(frame: parent.bounds, configuration: config)
        web.underPageBackgroundColor = .black
        web.autoresizingMask = [.width, .height]
        web.navigationDelegate = self
        web.alphaValue = 0
        parent.addSubview(web)
        view = web
        web.loadFileURL(resource.appendingPathComponent("index.html"), allowingReadAccessTo: resource)
        let item = DispatchWorkItem { [weak self] in
            guard let self, self.generation == current else { return }
            self.recover()
        }
        timeout = item
        DispatchQueue.main.asyncAfter(deadline: .now() + 20, execute: item)
    }

    func stop() {
        generation += 1
        timeout?.cancel()
        timeout = nil
        guard let web = view else { return }
        web.evaluateJavaScript("window.crawlerPreview?.stop()")
        web.navigationDelegate = nil
        web.stopLoading()
        web.removeFromSuperview()
        view = nil
    }

    private func recover() {
        stop()
        if attempts < 2 { start() }
        else { useNativeRenderer() }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let expected = resource.appendingPathComponent("index.html").standardizedFileURL
        decisionHandler(action.request.url?.standardizedFileURL == expected ? .allow : .cancel)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard webView === view, let data = try? JSONSerialization.data(withJSONObject: options),
              let json = String(data: data, encoding: .utf8) else { return }
        webView.evaluateJavaScript("window.crawlerPreview.start(" + json + "); true") { [weak self, weak webView] _, error in
            guard let self, let webView, webView === self.view else { return }
            if error != nil { self.recover(); return }
            self.timeout?.cancel()
            self.timeout = nil
            webView.alphaValue = 1
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if webView === view { recover() }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if webView === view { recover() }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if webView === view { recover() }
    }
}
