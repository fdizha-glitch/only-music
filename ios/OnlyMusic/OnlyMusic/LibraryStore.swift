import Foundation
import SwiftUI

@MainActor final class LibraryStore: ObservableObject {
    @Published private(set) var recents: [Track] = []
    @Published private(set) var favourites: [Track] = []
    @Published private(set) var playlists: [Playlist] = []
    @Published private(set) var saved: [SavedAudio] = []
    private let directory: URL
    private var manifest: URL { directory.appendingPathComponent("library.json") }
    private struct Snapshot: Codable {
        let recents: [Track]
        let favourites: [Track]
        let playlists: [Playlist]
        let saved: [SavedAudio]
    }
    init() {
        directory = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("OnlyMusic", isDirectory: true)
        try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        if let data = try? Data(contentsOf: manifest), let snapshot = try? JSONDecoder().decode(Snapshot.self, from: data) {
            recents = snapshot.recents; favourites = snapshot.favourites; playlists = snapshot.playlists; saved = snapshot.saved
        }
    }
    private func persist() {
        if let data = try? JSONEncoder().encode(Snapshot(recents: recents, favourites: favourites, playlists: playlists, saved: saved)) {
            try? data.write(to: manifest, options: .atomic)
        }
    }
    func remember(_ track: Track) {
        recents.removeAll { $0.url == track.url }; recents.insert(track, at: 0)
        recents = Array(recents.prefix(100)); persist()
    }
    func isFavourite(_ track: Track) -> Bool { favourites.contains { $0.url == track.url } }
    func toggleFavourite(_ track: Track) {
        if isFavourite(track) { favourites.removeAll { $0.url == track.url } } else { favourites.insert(track, at: 0) }
        persist()
    }
    func createPlaylist(_ name: String) {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        playlists.append(Playlist(name: trimmed)); persist()
    }
    func add(_ track: Track, to id: UUID) {
        guard let index = playlists.firstIndex(where: { $0.id == id }), !playlists[index].tracks.contains(where: { $0.url == track.url }) else { return }
        playlists[index].tracks.append(track); persist()
    }
    func localURL(_ track: Track) -> URL? {
        guard let item = saved.first(where: { $0.track.url == track.url }) else { return nil }
        let url = directory.appendingPathComponent(item.filename)
        return FileManager.default.fileExists(atPath: url.path) ? url : nil
    }
    func save(_ job: DownloadJob, file: URL, ext: String) throws {
        guard UUID(uuidString: job.id) != nil else { throw MusicError.badResponse }
        let filename = "\(job.id).\(ext)"
        let target = directory.appendingPathComponent(filename)
        if !FileManager.default.fileExists(atPath: target.path) {
            try FileManager.default.moveItem(at: file, to: target)
        }
        saved.removeAll { $0.id == job.id }
        saved.insert(SavedAudio(id: job.id, track: job.track, filename: filename), at: 0)
        persist()
    }
}
