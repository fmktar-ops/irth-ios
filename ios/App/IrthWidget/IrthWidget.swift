// IRTH home-screen widget: «عبارة اليوم», a new Emirati phrase and its reply every day.
// The phrase follows the same daily order as the app (local day number modulo the list size).
import WidgetKit
import SwiftUI

struct Phrase: Codable { let s: String; let r: String; let se: String; let re: String }

private let ink = Color(red: 15 / 255, green: 61 / 255, blue: 62 / 255)
private let green = Color(red: 11 / 255, green: 110 / 255, blue: 79 / 255)
private let gold = Color(red: 185 / 255, green: 130 / 255, blue: 46 / 255)
private let cream = Color(red: 244 / 255, green: 238 / 255, blue: 225 / 255)

private func loadPhrases() -> [Phrase] {
    guard let url = Bundle.main.url(forResource: "phrases", withExtension: "json"),
          let data = try? Data(contentsOf: url),
          let list = try? JSONDecoder().decode([Phrase].self, from: data) else { return [] }
    return list
}

private func dayNumber(_ date: Date) -> Int {
    let secs = date.timeIntervalSince1970 + Double(TimeZone.current.secondsFromGMT(for: date))
    return Int(floor(secs / 86400))
}

struct PhraseEntry: TimelineEntry { let date: Date; let phrase: Phrase }

private let sample = Phrase(s: "مرحبا", r: "المرحب باجي", se: "Welcome", re: "Welcome to the one who came")

struct Provider: TimelineProvider {
    func entry(for date: Date) -> PhraseEntry {
        let list = loadPhrases()
        guard !list.isEmpty else { return PhraseEntry(date: date, phrase: sample) }
        let i = ((dayNumber(date) % list.count) + list.count) % list.count
        return PhraseEntry(date: date, phrase: list[i])
    }
    func placeholder(in context: Context) -> PhraseEntry { PhraseEntry(date: Date(), phrase: sample) }
    func getSnapshot(in context: Context, completion: @escaping (PhraseEntry) -> Void) { completion(entry(for: Date())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<PhraseEntry>) -> Void) {
        let now = Date()
        let cal = Calendar.current
        let next = cal.startOfDay(for: cal.date(byAdding: .day, value: 1, to: now) ?? now.addingTimeInterval(86400))
        completion(Timeline(entries: [entry(for: now), entry(for: next)], policy: .after(next)))
    }
}

struct IrthWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: PhraseEntry

    var body: some View {
        VStack(alignment: .leading, spacing: family == .systemSmall ? 4 : 6) {
            HStack(spacing: 6) {
                Text("عبارة اليوم").font(.caption).fontWeight(.bold).foregroundColor(gold)
                Spacer(minLength: 0)
                Text("إرث").font(.caption2).fontWeight(.bold).foregroundColor(ink.opacity(0.7))
            }
            Text(entry.phrase.s)
                .font(.system(size: family == .systemSmall ? 19 : 23, weight: .bold))
                .foregroundColor(ink)
                .lineLimit(family == .systemSmall ? 3 : 2)
                .minimumScaleFactor(0.6)
            Text("الرد: " + entry.phrase.r)
                .font(.system(size: family == .systemSmall ? 12 : 14, weight: .medium))
                .foregroundColor(green)
                .lineLimit(2)
                .minimumScaleFactor(0.7)
            if family != .systemSmall && !entry.phrase.se.isEmpty {
                Text(entry.phrase.se)
                    .font(.system(size: 12))
                    .foregroundColor(ink.opacity(0.65))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .environment(\.layoutDirection, .leftToRight)
                    .frame(maxWidth: .infinity, alignment: .trailing)
            }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .environment(\.layoutDirection, .rightToLeft)
        .irthBackground(cream)
    }
}

extension View {
    @ViewBuilder func irthBackground(_ color: Color) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            self.containerBackground(color, for: .widget)
        } else {
            self.padding(14).background(color)
        }
    }
}

@main
struct IrthWidget: Widget {
    let kind = "IrthWidget"
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Provider()) { entry in
            IrthWidgetView(entry: entry)
        }
        .configurationDisplayName("عبارة اليوم")
        .description("عبارة إماراتية جديدة كل يوم مع ردّها، من تطبيق إرث.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
