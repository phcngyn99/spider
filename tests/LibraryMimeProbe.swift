import Foundation

@main
enum LibraryMimeProbe {
    static func main() {
        let svg = Data("<?xml version=\"1.0\"?><svg xmlns=\"http://www.w3.org/2000/svg\"></svg>".utf8)
        let css = Data(".vector-icon{mask-image:url(./asset-(2).php)}".utf8)
        let html = Data("<!doctype html><title>not an image</title>".utf8)
        precondition(LibrarySchemeHandler.mimeType(for: URL(fileURLWithPath: "asset.php"), data: svg) == "image/svg+xml",
                     "SVG assets with .php names need image/svg+xml")
        precondition(LibrarySchemeHandler.mimeType(for: URL(fileURLWithPath: "load.php"), data: css) == "text/css",
                     "Saved load.php stylesheets need text/css")
        precondition(LibrarySchemeHandler.mimeType(for: URL(fileURLWithPath: "bad.php"), data: html) == "application/octet-stream",
                     "Unknown binary resources must not be mislabeled as images")
        precondition(LibrarySchemeHandler.mimeType(for: URL(fileURLWithPath: "photo.jpg"), data: Data()) == "image/jpeg",
                     "Known image extensions must keep their MIME type")
        let noScriptPage = Data("<html class=\"client-nojs skin-vector\"><head></head><body></body></html>".utf8)
        let hardenedPage = String(data: LibrarySchemeHandler.harden(noScriptPage), encoding: .utf8)!
        precondition(hardenedPage.contains("<html class=\"client-js skin-vector\">"),
                     "Wikipedia's no-script class hides its Appearance panel in the offline saver")
        print("Wikipedia MIME probe: CSS, SVG, JPEG and unknown .php content verified.")
    }
}
