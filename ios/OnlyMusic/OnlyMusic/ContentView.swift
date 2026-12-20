import SwiftUI
import AVKit

private let navy = Color(red: 0.106, green: 0.129, blue: 0.22)
private let slate = Color(red: 0.22, green: 0.27, blue: 0.37)
private let paper = Color(red: 0.96, green: 0.97, blue: 0.98)
private let accent = Color(red: 0.29, green: 0.42, blue: 0.42)

struct ContentView: View {
    enum Tab: Hashable { case discover, search, library, downloads, settings }
    @AppStorage("onlyMusicBackend") private var server = ""
    @StateObject private var library = LibraryStore()
    @StateObject private var player = PlayerModel()
    @MainActor private final class UIState: ObservableObject {
        @Published var tab: Tab = .discover
        @Published var query: String = ""
        @Published var results: [Track] = []
        @Published var searching: Bool = false
        @Published var searchError: String? = nil
        @Published var connection: String = "Not connected"
        @Published var connected: Bool = false
        @Published var jobs: [DownloadJob] = []
        @Published var downloadError: String? = nil
        @Published var saving: Set<String> = []
        @Published var pendingDownload: Track? = nil
        @Published var showPlayer: Bool = false
        @Published var showNewPlaylist: Bool = false
        @Published var newName: String = ""
        @Published var message: String? = nil
        @Published var searchVersion: UUID = UUID()
    }
    @StateObject private var ui = UIState()
    private var tab: Tab { get { ui.tab } nonmutating set { ui.tab = newValue } }
    private var query: String { get { ui.query } nonmutating set { ui.query = newValue } }
    private var results: [Track] { get { ui.results } nonmutating set { ui.results = newValue } }
    private var searching: Bool { get { ui.searching } nonmutating set { ui.searching = newValue } }
    private var searchError: String? { get { ui.searchError } nonmutating set { ui.searchError = newValue } }
    private var connection: String { get { ui.connection } nonmutating set { ui.connection = newValue } }
    private var connected: Bool { get { ui.connected } nonmutating set { ui.connected = newValue } }
    private var jobs: [DownloadJob] { get { ui.jobs } nonmutating set { ui.jobs = newValue } }
    private var downloadError: String? { get { ui.downloadError } nonmutating set { ui.downloadError = newValue } }
    private var saving: Set<String> { get { ui.saving } nonmutating set { ui.saving = newValue } }
    private var pendingDownload: Track? { get { ui.pendingDownload } nonmutating set { ui.pendingDownload = newValue } }
    private var showPlayer: Bool { get { ui.showPlayer } nonmutating set { ui.showPlayer = newValue } }
    private var showNewPlaylist: Bool { get { ui.showNewPlaylist } nonmutating set { ui.showNewPlaylist = newValue } }
    private var newName: String { get { ui.newName } nonmutating set { ui.newName = newValue } }
    private var message: String? { get { ui.message } nonmutating set { ui.message = newValue } }
    private var searchVersion: UUID { get { ui.searchVersion } nonmutating set { ui.searchVersion = newValue } }


    var body: some View {
        TabView(selection: $ui.tab) {
            page { discover }.tabItem { Label("Discover", systemImage: "waveform") }.tag(Tab.discover)
            page { search }.tabItem { Label("Search", systemImage: "magnifyingglass") }.tag(Tab.search)
            page { libraryPage }.tabItem { Label("Library", systemImage: "music.note.list") }.tag(Tab.library)
            page { downloads }.tabItem { Label("Downloads", systemImage: "arrow.down.circle") }.tag(Tab.downloads)
            page { settings }.tabItem { Label("Settings", systemImage: "gearshape") }.tag(Tab.settings)
        }
        .tint(navy)
        .preferredColorScheme(.light)
        .task {
            player.configure { track in
                library.remember(track)
                if let url = library.localURL(track) { return (url, true) }
                return (try await APIClient(address: server).stream(track), false)
            }
            await checkConnection()
        }
        .task(id: tab) {
            if tab == .downloads {
                while !Task.isCancelled {
                    await refreshJobs()
                    try? await Task.sleep(for: .seconds(3))
                }
            }
        }
        .sheet(isPresented: $ui.showPlayer) { NowPlayingView(player: player, library: library) }
        .confirmationDialog("Download authorised audio?", isPresented: Binding(get: { pendingDownload != nil }, set: { if !$0 { pendingDownload = nil } }), titleVisibility: .visible, presenting: pendingDownload) { track in
            Button("I have permission to download") { pendingDownload = nil; Task { await startDownload(track) } }
            Button("Cancel", role: .cancel) { pendingDownload = nil }
        } message: { _ in Text("Only download music you own or have explicit permission to save.") }
        .alert("New playlist", isPresented: $ui.showNewPlaylist) {
            TextField("Playlist name", text: $ui.newName)
            Button("Create") { library.createPlaylist(newName); newName = "" }
            Button("Cancel", role: .cancel) { newName = "" }
        }
        .alert("Only Music", isPresented: Binding(get: { message != nil }, set: { if !$0 { message = nil } })) {
            Button("OK", role: .cancel) { message = nil }
        } message: { Text(message ?? "") }
    }

    private func page<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        NavigationStack {
            ScrollView {
                content().padding(.horizontal, 20).padding(.top, 8).padding(.bottom, 24)
            }
            .background(paper)
            .safeAreaInset(edge: .bottom, spacing: 0) {
                if let track = player.current {
                    HStack(spacing: 12) {
                        Button { showPlayer = true } label: {
                            HStack(spacing: 10) {
                                Artwork(track: track, size: 44)
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(track.title).font(.subheadline.weight(.semibold)).lineLimit(1)
                                    Text(track.channel).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                                }
                                Spacer(minLength: 0)
                            }.foregroundStyle(navy).frame(maxWidth: .infinity)
                        }.buttonStyle(.plain)
                        Button { player.toggle() } label: {
                            if player.loading { ProgressView().frame(width: 36, height: 36) }
                            else { Image(systemName: player.playing ? "pause.fill" : "play.fill").font(.title3).frame(width: 36, height: 36) }
                        }.buttonStyle(.plain).foregroundStyle(navy).accessibilityLabel(player.playing ? "Pause" : "Play")
                        Button { player.next() } label: { Image(systemName: "forward.end.fill").frame(width: 30, height: 36) }.buttonStyle(.plain).foregroundStyle(navy).accessibilityLabel("Next track")
                    }
                    .padding(9).padding(.horizontal, 6)
                    .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 17))
                    .overlay(RoundedRectangle(cornerRadius: 17).strokeBorder(navy.opacity(0.07)))
                    .padding(.horizontal, 12).padding(.vertical, 5)
                }
            }
            .toolbar(.hidden, for: .navigationBar)
        }
    }

    private var discover: some View {
        VStack(alignment: .leading, spacing: 20) {
            HStack {
                BrandLogo()
                Spacer()
                Button { tab = .settings } label: {
                    HStack(spacing: 5) {
                        Circle().fill(connected ? .green : .orange).frame(width: 7, height: 7)
                        Text(connected ? "Online" : "Connect").font(.caption.weight(.medium))
                    }.padding(.horizontal, 10).padding(.vertical, 8).background(.white, in: Capsule())
                }.buttonStyle(.plain).foregroundStyle(navy)
            }
            VStack(alignment: .leading, spacing: 7) {
                Text("Find your sound.").font(.largeTitle.weight(.bold)).foregroundStyle(navy)
                Text("Music discovery, without the noise.").font(.subheadline).foregroundStyle(.secondary)
            }.padding(.top, 12)
            Button { tab = .search } label: {
                HStack(spacing: 10) { Image(systemName: "magnifyingglass"); Text("Search music, artists or mixes"); Spacer() }
                    .padding(15).background(.white, in: RoundedRectangle(cornerRadius: 15))
                    .foregroundStyle(.secondary)
            }.buttonStyle(.plain)
            if let track = library.recents.first {
                Text("Continue listening").font(.title3.weight(.semibold)).foregroundStyle(navy)
                row(track)
            }
            HStack { Text("Browse genres").font(.title3.weight(.semibold)); Spacer() }.foregroundStyle(navy)
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
                ForEach(Array(Genre.all.enumerated()), id: \.element.id) { index, genre in
                    Button { query = genre.query; tab = .search; Task { await runSearch(genre.query) } } label: {
                        VStack(alignment: .leading, spacing: 12) {
                            Image(systemName: genre.icon).font(.system(size: 26, weight: .medium)).foregroundStyle([Color(red: 0.85, green: 0.78, blue: 0.62), Color(red: 0.65, green: 0.79, blue: 0.75), Color(red: 0.78, green: 0.72, blue: 0.87)][index % 3])
                            Text(genre.title).font(.subheadline.weight(.semibold)).foregroundStyle(.white).fixedSize(horizontal: false, vertical: true)
                        }.frame(maxWidth: .infinity, minHeight: 96, alignment: .leading)
                            .padding(15).background(index.isMultiple(of: 2) ? navy : slate, in: RoundedRectangle(cornerRadius: 17))
                    }.buttonStyle(.plain)
                }
            }
        }
    }

    private var search: some View {
        VStack(alignment: .leading, spacing: 16) {
            heading("Search", subtitle: "Discover tracks, artists and mixes")
            HStack(spacing: 8) {
                Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                TextField("Search music", text: $ui.query).submitLabel(.search).onSubmit { Task { await runSearch(query) } }
                if !query.isEmpty { Button { query = ""; results = []; searchVersion = UUID(); searching = false } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(.secondary) } }
                Button("Go") { Task { await runSearch(query) } }.font(.subheadline.weight(.semibold)).buttonStyle(.borderedProminent)
            }.padding(12).background(.white, in: RoundedRectangle(cornerRadius: 14))
            if searching { HStack { ProgressView(); Text("Searching…").foregroundStyle(.secondary) }.padding() }
            if let searchError { statusCard("Search unavailable", searchError, icon: "exclamationmark.circle") }
            if !results.isEmpty {
                Text("\(results.count) results").font(.caption.weight(.medium)).foregroundStyle(.secondary)
                VStack(spacing: 7) { ForEach(results) { track in row(track, following: results) } }
            } else if !searching && searchError == nil {
                statusCard("What are you listening to?", "Search for music or choose a genre on Discover.", icon: "music.note")
            }
        }
    }

    private var libraryPage: some View {
        VStack(alignment: .leading, spacing: 18) {
            heading("Your library", subtitle: "Your music, your way")
            HStack { Text("Favourites").font(.title3.weight(.semibold)); Spacer(); Text("\(library.favourites.count)").foregroundStyle(.secondary) }.foregroundStyle(navy)
            if library.favourites.isEmpty { Text("Tap the heart beside a track to save it.").font(.subheadline).foregroundStyle(.secondary) }
            ForEach(library.favourites) { row($0, following: library.favourites) }
            HStack {
                Text("Playlists").font(.title3.weight(.semibold)); Spacer()
                Button { showNewPlaylist = true } label: { Label("New", systemImage: "plus").font(.subheadline.weight(.semibold)) }
            }.foregroundStyle(navy)
            ForEach(library.playlists) { playlist in
                DisclosureGroup {
                    if playlist.tracks.isEmpty { Text("Add tracks using their menu.").foregroundStyle(.secondary).font(.subheadline) }
                    ForEach(playlist.tracks) { row($0, following: playlist.tracks) }
                } label: { Label("\(playlist.name) · \(playlist.tracks.count)", systemImage: "music.note.list").foregroundStyle(navy) }
                .padding(14).background(.white, in: RoundedRectangle(cornerRadius: 14))
            }
            Text("Recently played").font(.title3.weight(.semibold)).foregroundStyle(navy)
            if library.recents.isEmpty { Text("Your recent tracks will appear here.").font(.subheadline).foregroundStyle(.secondary) }
            ForEach(library.recents) { row($0, following: library.recents) }
        }
    }

    private var downloads: some View {
        VStack(alignment: .leading, spacing: 16) {
            heading("Downloads", subtitle: "Listen offline to authorised audio")
            Text("On this iPhone").font(.title3.weight(.semibold)).foregroundStyle(navy)
            if library.saved.isEmpty { statusCard("No offline music yet", "Save a completed, authorised download to your iPhone.", icon: "arrow.down.circle") }
            ForEach(library.saved) { item in row(item.track, following: library.saved.map(\.track)) }
            Text("Server download queue").font(.title3.weight(.semibold)).foregroundStyle(navy)
            if let downloadError { Text(downloadError).font(.footnote).foregroundStyle(.secondary) }
            ForEach(jobs) { job in
                VStack(alignment: .leading, spacing: 8) {
                    HStack { Text(job.title ?? "Audio download").font(.subheadline.weight(.semibold)).lineLimit(2); Spacer(); Text(job.status.capitalized).font(.caption.weight(.semibold)).foregroundStyle(job.status == "failed" ? Color.red : accent) }
                    if let error = job.error { Text(error).font(.caption).foregroundStyle(.secondary) }
                    if job.status == "success" && !library.saved.contains(where: { $0.id == job.id }) {
                        Button { Task { await saveDownload(job) } } label: { Label(saving.contains(job.id) ? "Saving…" : "Save to iPhone", systemImage: "arrow.down.to.line") }.disabled(saving.contains(job.id)).font(.subheadline.weight(.semibold))
                    }
                }.padding(14).background(.white, in: RoundedRectangle(cornerRadius: 14))
            }
            if jobs.isEmpty && downloadError == nil { Text("No server downloads.").font(.subheadline).foregroundStyle(.secondary) }
            Text("Only save music you own or have permission to download.").font(.caption).foregroundStyle(.secondary)
        }
    }

    private var settings: some View {
        VStack(alignment: .leading, spacing: 17) {
            heading("Settings", subtitle: "Only Music on your iPhone")
            VStack(alignment: .leading, spacing: 12) {
                Text("Private music server").font(.headline).foregroundStyle(navy)
                TextField("https://your-private-server", text: $server)
                    .keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                    .padding(12).background(paper, in: RoundedRectangle(cornerRadius: 10))
                Text("Enter your Mac's private HTTPS address. In the simulator, http://127.0.0.1:3001 works while the backend is running.").font(.footnote).foregroundStyle(.secondary)
                Button { Task { await checkConnection() } } label: { Label("Test connection", systemImage: "network").frame(maxWidth: .infinity) }.buttonStyle(.borderedProminent)
                Label(connection, systemImage: connected ? "checkmark.circle.fill" : "exclamationmark.circle").font(.subheadline).foregroundStyle(connected ? Color.green : .secondary)
            }.padding(16).background(.white, in: RoundedRectangle(cornerRadius: 18))
            statusCard("Audio-only", "Background playback and system media controls are supported by the native player. Online search requires your Mac backend.", icon: "headphones")
            Text("Only Music • Fungai Inc.").font(.footnote.weight(.medium)).foregroundStyle(.secondary)
        }
    }

    private func heading(_ title: String, subtitle: String) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            BrandLogo().padding(.bottom, 6)
            Text(title).font(.largeTitle.weight(.bold)).foregroundStyle(navy)
            Text(subtitle).font(.subheadline).foregroundStyle(.secondary)
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
    private func statusCard(_ title: String, _ detail: String, icon: String) -> some View {
        HStack(alignment: .top, spacing: 12) {
            Image(systemName: icon).font(.title2).foregroundStyle(accent).frame(width: 30)
            VStack(alignment: .leading, spacing: 6) { Text(title).font(.headline).foregroundStyle(navy); Text(detail).font(.subheadline).foregroundStyle(.secondary) }
            Spacer(minLength: 0)
        }.padding(14).background(.white, in: RoundedRectangle(cornerRadius: 15))
    }
    private func row(_ track: Track, following: [Track] = []) -> some View {
        HStack(spacing: 12) {
            Button { player.play(track, following: following) } label: {
                HStack(spacing: 11) {
                    Artwork(track: track, size: 52)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(track.title).font(.subheadline.weight(.semibold)).lineLimit(2).foregroundStyle(navy)
                        Text(track.channel + (track.duration.isEmpty ? "" : " · " + track.duration)).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                    }
                    Spacer(minLength: 0)
                }.frame(maxWidth: .infinity, alignment: .leading)
            }.buttonStyle(.plain)
            Button { library.toggleFavourite(track) } label: { Image(systemName: library.isFavourite(track) ? "heart.fill" : "heart").foregroundStyle(library.isFavourite(track) ? Color.red : navy) }.buttonStyle(.plain).accessibilityLabel(library.isFavourite(track) ? "Remove favourite" : "Favourite")
            Menu {
                Button { player.enqueue(track) } label: { Label("Add to queue", systemImage: "text.line.first.and.arrowtriangle.forward") }
                ForEach(library.playlists) { playlist in Button { library.add(track, to: playlist.id) } label: { Label("Add to \(playlist.name)", systemImage: "music.note.list") } }
                Button { pendingDownload = track } label: { Label("Download", systemImage: "arrow.down.circle") }
            } label: { Image(systemName: "ellipsis").foregroundStyle(navy).padding(.vertical, 10).accessibilityLabel("More options") }
        }.padding(10).background(.white, in: RoundedRectangle(cornerRadius: 13))
    }
    private func runSearch(_ text: String) async {
        let value = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !value.isEmpty else { return }
        let request = UUID(); searchVersion = request
        searching = true; searchError = nil; results = []
        do {
            let found = try await APIClient(address: server).search(value)
            guard searchVersion == request else { return }
            results = found
            if results.isEmpty { searchError = "No tracks found. Try another search." }
        } catch { if searchVersion == request { searchError = error.localizedDescription } }
        if searchVersion == request { searching = false }
    }
    private func checkConnection() async {
        connected = false; connection = "Checking…"
        do {
            let health = try await APIClient(address: server).health()
            let missing = health.dependencies.filter { $0.required && !$0.installed }.map(\.name)
            connected = missing.isEmpty
            connection = connected ? "Connected to Only Music" : "Missing server tools: \(missing.joined(separator: ", "))"
        } catch { connection = error.localizedDescription }
    }
    private func refreshJobs() async {
        do {
            let response = try await APIClient(address: server).jobs()
            jobs = response.active + response.history; downloadError = nil
        } catch { downloadError = error.localizedDescription }
    }
    private func startDownload(_ track: Track) async {
        do { _ = try await APIClient(address: server).enqueue(track); tab = .downloads; await refreshJobs() }
        catch { message = error.localizedDescription }
    }
    private func saveDownload(_ job: DownloadJob) async {
        saving.insert(job.id); defer { saving.remove(job.id) }
        do {
            let (file, ext) = try await APIClient(address: server).file(job)
            try library.save(job, file: file, ext: ext)
        } catch { message = error.localizedDescription }
    }
}

private struct BrandLogo: View {
    var body: some View {
        HStack(spacing: 0) {
            Text("ONLY").padding(.horizontal, 8).padding(.vertical, 5).foregroundStyle(navy).overlay(Rectangle().stroke(navy, lineWidth: 1))
            Text("MUSIC").padding(.horizontal, 8).padding(.vertical, 5).foregroundStyle(.white).background(navy)
        }.font(.system(size: 14, weight: .heavy)).tracking(1.4).accessibilityElement(children: .combine)
    }
}
private struct Artwork: View {
    let track: Track
    let size: CGFloat
    var body: some View {
        AsyncImage(url: track.thumbnail.flatMap(URL.init(string:))) { phase in
            if let image = phase.image { image.resizable().scaledToFill() }
            else { ZStack { navy.opacity(0.10); Image(systemName: "music.note").font(.system(size: size * 0.36)).foregroundStyle(navy) } }
        }.frame(width: size, height: size).clipShape(RoundedRectangle(cornerRadius: size > 100 ? 22 : 9))
    }
}

private struct NowPlayingView: View {
    @ObservedObject var player: PlayerModel
    @ObservedObject var library: LibraryStore
    @Environment(\.dismiss) private var dismiss
    @MainActor private final class DragState: ObservableObject { @Published var value: Double? }
    @StateObject private var dragState = DragState()
    private var drag: Double? { get { dragState.value } nonmutating set { dragState.value = newValue } }
    var body: some View {
        VStack(spacing: 20) {
            HStack {
                Button { dismiss() } label: { Image(systemName: "chevron.down").font(.title2).padding(8) }
                Spacer(); Text("NOW PLAYING").font(.caption.weight(.semibold)).tracking(2); Spacer()
                RoutePicker().frame(width: 38, height: 38)
            }.foregroundStyle(navy)
            Spacer(minLength: 0)
            if let track = player.current {
                GeometryReader { geo in
                    Artwork(track: track, size: min(geo.size.width, geo.size.height, 330)).frame(maxWidth: .infinity, maxHeight: .infinity)
                }.frame(height: 290)
                VStack(spacing: 6) {
                    Text(track.title).font(.title2.weight(.bold)).multilineTextAlignment(.center).lineLimit(3)
                    Text(track.channel).foregroundStyle(.secondary)
                }.foregroundStyle(navy)
                HStack(spacing: 3) {
                    ForEach(0..<26, id: \.self) { i in
                        let colours: [Color] = [.green, .yellow, .orange]
                        let barColor: Color = player.playing ? colours[i % 3] : navy.opacity(0.2)
                        let barHeight = CGFloat(8 + ((i * 13) % 30))
                        RoundedRectangle(cornerRadius: 2).fill(barColor)
                            .frame(width: 7, height: barHeight)
                    }
                }.padding(10).frame(maxWidth: .infinity).background(navy, in: RoundedRectangle(cornerRadius: 9)).accessibilityHidden(true)
                VStack(spacing: 4) {
                    Slider(value: Binding(get: { min(drag ?? player.position, max(1, player.duration)) }, set: { drag = $0 }), in: 0...max(1, player.duration), onEditingChanged: { editing in
                        if !editing, let drag { player.seek(drag); self.drag = nil }
                    }).tint(navy).disabled(player.duration <= 0)
                    HStack { Text(formatTime(drag ?? player.position)); Spacer(); Text(formatTime(player.duration)) }.font(.caption.monospacedDigit()).foregroundStyle(.secondary)
                }
                if let error = player.error { Text(error).font(.footnote).foregroundStyle(.red).multilineTextAlignment(.center) }
                HStack(spacing: 31) {
                    Button { library.toggleFavourite(track) } label: { Image(systemName: library.isFavourite(track) ? "heart.fill" : "heart").font(.title2) }.accessibilityLabel("Favourite")
                    Button { player.seek(player.position - 15) } label: { Image(systemName: "gobackward.15").font(.title) }.accessibilityLabel("Back 15 seconds")
                    Button { player.toggle() } label: {
                        ZStack { Circle().fill(navy).frame(width: 72, height: 72); if player.loading { ProgressView().tint(.white) } else { Image(systemName: player.playing ? "pause.fill" : "play.fill").font(.title).foregroundStyle(.white) } }
                    }.accessibilityLabel(player.playing ? "Pause" : "Play")
                    Button { player.seek(player.position + 15) } label: { Image(systemName: "goforward.15").font(.title) }.accessibilityLabel("Forward 15 seconds")
                    Button { player.next() } label: { Image(systemName: "forward.end.fill").font(.title2) }.accessibilityLabel("Next track")
                }.buttonStyle(.plain).foregroundStyle(navy)
                if !player.queue.isEmpty {
                    Label("Up next: \(player.queue.first?.title ?? "")", systemImage: "list.bullet").font(.footnote).foregroundStyle(.secondary).lineLimit(1)
                }
            }
            Spacer(minLength: 0)
        }.padding(20).background(paper.ignoresSafeArea())
    }
}

private struct RoutePicker: UIViewRepresentable {
    func makeUIView(context: Context) -> AVRoutePickerView {
        let view = AVRoutePickerView(); view.tintColor = UIColor(navy); view.activeTintColor = UIColor(accent); return view
    }
    func updateUIView(_ uiView: AVRoutePickerView, context: Context) {}
}
