// Generated within the signed widget extension. Preferences are shared with Expo's host-side publisher.
private struct BlessingWidgetCatalog: Decodable {
  let native: [String: [String: String]]
  let titles: [String: [String: String]]

  static let shared: Self = {
    let data = Data(base64Encoded: "__BLESSING_WIDGET_COPY__")!
    return try! JSONDecoder().decode(Self.self, from: data)
  }()

  func localization(for preference: String, tags: [String]) -> (language: String, formatTag: String) {
    if native[preference] != nil { return (preference, preference) }
    for tag in tags {
      guard tag.range(of: "^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$", options: .regularExpression) != nil else { continue }
      let parts = tag.lowercased().split(separator: "-").map(String.init)
      guard let language = parts.first else { continue }
      if language == "zh" {
        if parts.contains("hant") { return ("zh-Hant", tag) }
        if parts.contains("hans") { return ("zh-Hans", tag) }
        return (parts.contains(where: { ["tw", "hk", "mo"].contains($0) }) ? "zh-Hant" : "zh-Hans", tag)
      }
      if native[language] != nil { return (language, tag) }
    }
    return ("en", "en")
  }

  func text(_ key: String, _ locale: String) -> String {
    native[locale]?[key] ?? native["en"]?[key] ?? ""
  }
}

private struct BlessingWidgetEntry: TimelineEntry {
  let date: Date
  var fields: [String: String] = [:]

  static func read(_ rows: [Any]) -> [Self] {
    let keys = ["sceneId", "day", "deepLink", "previewSmall", "previewMedium", "previewLarge", "localePreference"]
    return rows.compactMap { row -> Self? in
      guard let row = row as? [String: Any], let timestamp = row["timestamp"] as? NSNumber,
        timestamp.doubleValue.isFinite, let props = row["props"] as? [String: Any] else { return nil }
      var fields: [String: String] = [:]
      for key in keys { fields[key] = props[key] as? String }
      return Self(date: Date(timeIntervalSince1970: timestamp.doubleValue / 1000), fields: fields)
    }.sorted { $0.date < $1.date }
  }

  var scene: String? {
    guard let id = fields["sceneId"], BlessingWidgetCatalog.shared.titles["en"]?[id] != nil else { return nil }
    if let link = fields["deepLink"], let linked = URLComponents(string: link)?.queryItems?.first(where: { $0.name == "scene" })?.value,
      linked != id { return nil }
    return id
  }

  var deepLink: URL? {
    var components = URLComponents(string: "cyber-bless://widget/today?v=1")
    if let id = scene, let day = fields["day"], day.range(of: "^[0-9]{4}-[0-9]{2}-[0-9]{2}$", options: .regularExpression) != nil {
      components?.queryItems = [URLQueryItem(name: "v", value: "1"), URLQueryItem(name: "day", value: day), URLQueryItem(name: "scene", value: id)]
    }
    return components?.url
  }
}

private struct BlessingWidgetProvider: TimelineProvider {
  private func entries(at now: Date) -> [BlessingWidgetEntry] {
    guard let group = Bundle.main.object(forInfoDictionaryKey: "ExpoWidgetsAppGroupIdentifier") as? String else { return [] }
    let rows = UserDefaults(suiteName: group)?.array(forKey: "__expo_widgets_BlessingToday_timeline") ?? []
    let saved = BlessingWidgetEntry.read(rows)
    // Snapshot past entries once. WidgetKit needs a displayable entry now, including before the app first runs.
    return [saved.last(where: { $0.date <= now }) ?? BlessingWidgetEntry(date: now)] + saved.filter { $0.date > now }
  }

  func placeholder(in context: Context) -> BlessingWidgetEntry { BlessingWidgetEntry(date: Date()) }

  func getSnapshot(in context: Context, completion: @escaping @Sendable (BlessingWidgetEntry) -> Void) {
    let now = Date()
    completion(entries(at: now).first ?? BlessingWidgetEntry(date: now))
  }

  func getTimeline(in context: Context, completion: @escaping @Sendable (Timeline<BlessingWidgetEntry>) -> Void) {
    let now = Date()
    var current = entries(at: now)
    if current.isEmpty { current = [BlessingWidgetEntry(date: now)] }
    let policy: TimelineReloadPolicy = current.count == 1 ? .after(now.addingTimeInterval(3600)) : .atEnd
    completion(Timeline(entries: current, policy: policy))
  }
}

private enum BlessingWidgetArt {
  static let bundled = Bundle.main.url(forResource: "BlessingWidgetCovers", withExtension: "bundle")

  // Persisted entries can contain the App Group's former installation UUID.
  // Reconstruct only recognized cover paths against the currently entitled container.
  static func sharedURL(_ value: String?, scene: String, size: String, group: URL) -> URL? {
    guard let value, !value.isEmpty else { return nil }
    let components: [String]
    if let url = URL(string: value), url.isFileURL {
      let path = url.pathComponents
      guard let pivot = path.lastIndex(of: "ExpoWidgets") else { return nil }
      components = Array(path.dropFirst(pivot + 1))
    } else {
      var path = value.split(separator: "/", omittingEmptySubsequences: false).map(String.init)
      if path.first == "ExpoWidgets" { path.removeFirst() }
      components = path
    }
    guard components.count == 2 else { return nil }
    let folder = components[0], filename = components[1], suffix = scene + "-" + size + ".png"
    let legacy = folder.range(of: "^covers-[a-f0-9]{64}$", options: .regularExpression) != nil
    if legacy {
      guard filename == suffix else { return nil }
    } else {
      guard folder == "covers", filename.hasSuffix("-" + suffix),
        String(filename.dropLast(suffix.count + 1)).range(of: "^[a-f0-9]{64}$", options: .regularExpression) != nil else { return nil }
    }
    let base = group.appendingPathComponent("ExpoWidgets", isDirectory: true).standardizedFileURL.resolvingSymlinksInPath()
    let url = base.appendingPathComponent(folder).appendingPathComponent(filename).standardizedFileURL.resolvingSymlinksInPath()
    return url.path.hasPrefix(base.path + "/") ? url : nil
  }

  static func thumbnail(_ url: URL, maxPixel: Int) -> CGImage? {
    guard let source = CGImageSourceCreateWithURL(url as CFURL, [kCGImageSourceShouldCache: false] as CFDictionary) else { return nil }
    return resize(source, maxPixel: maxPixel)
  }

  static func resize(_ source: CGImageSource, maxPixel: Int) -> CGImage? {
    CGImageSourceCreateThumbnailAtIndex(source, 0, [
      kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: maxPixel, kCGImageSourceShouldCacheImmediately: true,
    ] as CFDictionary)
  }

  static func cover(entry: BlessingWidgetEntry, family: WidgetFamily, target: CGSize, scale: CGFloat) -> CGImage? {
    let edge = max(target.width, target.height) * scale
    guard edge.isFinite, edge > 0 else { return nil }
    let maxPixel = max(1, Int(min(1024, ceil(edge))))
    let size = family == .systemLarge ? "large" : family == .systemMedium ? "medium" : "small"
    if let scene = entry.scene {
      if let url = bundled?.appendingPathComponent(scene + "-" + size + ".png"),
        let image = thumbnail(url, maxPixel: maxPixel) { return image }
      if let id = Bundle.main.object(forInfoDictionaryKey: "ExpoWidgetsAppGroupIdentifier") as? String,
        let group = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: id) {
        let sizes = size == "large" && entry.fields["previewLarge"] == nil ? ["small"] : [size]
        for candidate in sizes {
          let key = "preview" + candidate.capitalized
          if let url = sharedURL(entry.fields[key], scene: scene, size: candidate, group: group),
            let image = thumbnail(url, maxPixel: maxPixel) { return image }
        }
      }
    }
    guard let url = bundled?.appendingPathComponent("generic-" + size + ".png") else { return nil }
    return thumbnail(url, maxPixel: maxPixel)
  }
}

private struct BlessingWidgetCard: View {
  let entry: BlessingWidgetEntry
  @Environment(\.widgetFamily) private var family
  @Environment(\.displayScale) private var displayScale
  @Environment(\.locale) private var locale

  @ViewBuilder private func artwork(_ raster: CGImage) -> some View {
    let image = Image(decorative: raster, scale: displayScale, orientation: .up).resizable()
    if #available(iOS 18.0, *) { image.widgetAccentedRenderingMode(.fullColor) } else { image }
  }

  private var label: (title: String, accessibility: String) {
    let catalog = BlessingWidgetCatalog.shared
    let preference = entry.fields["localePreference"] ?? "system"
    let tags = Locale.preferredLanguages + [locale.identifier.replacingOccurrences(of: "_", with: "-")]
    let selection = catalog.localization(for: preference, tags: tags)
    let language = selection.language
    let title = entry.scene.flatMap { catalog.titles[language]?[$0] } ?? catalog.text("native.widget.name", language)
    guard let day = entry.fields["day"], !day.isEmpty else { return (title, title) }
    let parser = DateFormatter()
    parser.locale = Locale(identifier: "en_US_POSIX")
    parser.dateFormat = "yyyy-MM-dd"
    parser.isLenient = false
    guard let date = parser.date(from: day) else { return (title, title) }
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: selection.formatTag)
    formatter.setLocalizedDateFormatFromTemplate("yMMMd")
    let text = catalog.text("native.widget.accessibility", language)
      .replacingOccurrences(of: "{date}", with: formatter.string(from: date)).replacingOccurrences(of: "{title}", with: title)
    return (title, text)
  }

  var body: some View {
    let copy = label
    let color = Color(red: 0.09, green: 0.24, blue: 0.20)
    let content = GeometryReader { bounds in
      ZStack(alignment: .bottomLeading) {
        color
        if let image = BlessingWidgetArt.cover(entry: entry, family: family, target: bounds.size, scale: displayScale) {
          artwork(image).aspectRatio(contentMode: .fill).frame(width: bounds.size.width, height: bounds.size.height).clipped()
        }
        LinearGradient(colors: [.clear, .black.opacity(0.06), .black.opacity(0.80)], startPoint: .top, endPoint: .bottom)
        Text(verbatim: copy.title)
          .font((family == .systemLarge ? Font.title3 : family == .systemSmall ? Font.subheadline : Font.headline).weight(.semibold))
          .foregroundStyle(.white).lineLimit(2).minimumScaleFactor(0.75)
          .padding(family == .systemLarge ? 18 : family == .systemSmall ? 10 : 14)
      }
      .frame(width: bounds.size.width, height: bounds.size.height).clipped()
    }
    .accessibilityElement(children: .ignore).accessibilityLabel(Text(verbatim: copy.accessibility))
    .widgetURL(entry.deepLink)
    if #available(iOS 17.0, *) {
      content.containerBackground(for: .widget) { color }
    } else { content.background(color) }
  }
}
