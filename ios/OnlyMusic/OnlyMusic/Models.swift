import Foundation

struct Track: Codable, Identifiable, Hashable {
    var id: String
    var title: String
    var url: String
    var channel: String
    var duration: String
    var thumbnail: String?

    var seconds: Double {
        let pieces = duration.split(separator: ":").compactMap { Double($0) }
        guard !pieces.isEmpty else { return 0 }
        return pieces.reduce(0) { $0 * 60 + $1 }
    }
}

struct Playlist: Codable, Identifiable, Hashable {
    var id = UUID()
    var name: String
    var tracks: [Track] = []
}

struct DownloadJob: Codable, Identifiable, Hashable {
    let id: String
    let url: String
    let title: String?
    let status: String
    let createdAt: String
    let outputPath: String?
    let error: String?
    var track: Track { Track(id: id, title: title ?? "Downloaded audio", url: url, channel: "Offline", duration: "", thumbnail: nil) }
}

struct SavedAudio: Codable, Identifiable, Hashable {
    let id: String
    let track: Track
    let filename: String
}

struct HealthResponse: Codable {
    struct Dependency: Codable { let name: String; let installed: Bool; let required: Bool }
    let status: String
    let dependencies: [Dependency]
}

struct SearchResponse: Codable { let results: [Track] }
struct PlayResponse: Codable { let streamUrl: String? }
struct JobsResponse: Codable { let active: [DownloadJob]; let history: [DownloadJob] }
struct EnqueueResponse: Codable { let jobId: String }

struct Genre: Identifiable {
    let id: String
    let title: String
    let query: String
    let icon: String
    static let all: [Genre] = [
        .init(id:"zim", title:"Zim Trending", query:"zimbabwe trending music zimdancehall hits audio", icon:"flame.fill"),
        .init(id:"sa", title:"SA House & 3-Step", query:"south africa house 3 step amapiano mix audio", icon:"waveform"),
        .init(id:"country", title:"Country", query:"country music mix audio", icon:"guitars.fill"),
        .init(id:"pop", title:"Top 40 & Pop", query:"top 40 pop hits audio", icon:"star.fill"),
        .init(id:"indie", title:"Indie Music", query:"indie music playlist audio", icon:"radio.fill"),
        .init(id:"classic", title:"Classical", query:"classical music piano orchestra audio", icon:"pianokeys"),
        .init(id:"soul", title:"Soul", query:"soul r&b classic music audio", icon:"heart.fill"),
        .init(id:"eighties", title:"80s", query:"1980s music hits audio", icon:"hifispeaker.fill"),
        .init(id:"adult", title:"Adult Hits", query:"adult contemporary music audio", icon:"music.note"),
        .init(id:"hits", title:"Classic Hits", query:"classic hits music audio", icon:"record.circle.fill"),
        .init(id:"easy", title:"Easy Listening", query:"easy listening music audio", icon:"moon.stars.fill"),
        .init(id:"world", title:"World Music", query:"world music audio", icon:"globe.europe.africa.fill"),
        .init(id:"dance", title:"Dance & Electronic", query:"dance electronic music audio", icon:"waveform.path")
    ]
}

func formatTime(_ seconds: Double) -> String {
    guard seconds.isFinite, seconds >= 0 else { return "0:00" }
    let total = Int(seconds)
    return "\(total / 60):\(String(format: "%02d", total % 60))"
}
