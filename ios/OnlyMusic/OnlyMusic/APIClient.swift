import Foundation

enum MusicError: LocalizedError {
    case invalidServer, badResponse, message(String)
    var errorDescription: String? {
        switch self {
        case .invalidServer: return "Enter your private HTTPS server address in Settings."
        case .badResponse: return "The music server returned an unexpected response."
        case .message(let message): return message
        }
    }
}

struct APIClient {
    let base: URL
    init(address: String) throws {
        let clean = address.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: clean), let host = url.host, url.user == nil, url.password == nil,
              url.query == nil, url.fragment == nil, url.path.isEmpty || url.path == "/" else {
            throw MusicError.invalidServer
        }
        let local = ["localhost", "127.0.0.1", "::1"].contains(host)
        guard url.scheme == "https" || (local && url.scheme == "http") else { throw MusicError.invalidServer }
        base = url
    }
    private func endpoint(_ route: String) -> URL {
        base.appendingPathComponent("api").appendingPathComponent(route)
    }
    private func checked(_ response: URLResponse, data: Data? = nil) throws {
        guard let http = response as? HTTPURLResponse else { throw MusicError.badResponse }
        guard (200..<300).contains(http.statusCode) else {
            let message = data.flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }?["error"] as? String
            throw MusicError.message(message ?? "Server request failed (\(http.statusCode)).")
        }
    }
    private func request<T: Decodable>(_ route: String, body: [String: Any]? = nil) async throws -> T {
        var req = URLRequest(url: endpoint(route), timeoutInterval: 45)
        if let body {
            req.httpMethod = "POST"
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        let (data, result) = try await URLSession.shared.data(for: req)
        try checked(result, data: data)
        return try JSONDecoder().decode(T.self, from: data)
    }
    func health() async throws -> HealthResponse { try await request("health") }
    func search(_ query: String) async throws -> [Track] {
        let response: SearchResponse = try await request("search", body: ["query": query, "maxResults": 30])
        return response.results
    }
    func stream(_ track: Track) async throws -> URL {
        let response: PlayResponse = try await request("play", body: ["url": track.url, "mode": "browser"])
        guard let path = response.streamUrl, path.hasPrefix("/api/stream?"),
              let url = URL(string: path, relativeTo: base)?.absoluteURL,
              url.host == base.host, url.scheme == base.scheme, url.port == base.port else {
            throw MusicError.badResponse
        }
        return url
    }
    func enqueue(_ track: Track) async throws -> String {
        let response: EnqueueResponse = try await request("download", body: ["url": track.url, "title": track.title, "format": "audio", "confirmRights": true])
        return response.jobId
    }
    func jobs() async throws -> JobsResponse { try await request("jobs") }
    func file(_ job: DownloadJob) async throws -> (URL, String) {
        guard UUID(uuidString: job.id) != nil, job.status == "success" else { throw MusicError.badResponse }
        let (temp, response) = try await URLSession.shared.download(from: endpoint("jobs/\(job.id)/file"))
        try checked(response)
        let ext = URL(fileURLWithPath: response.suggestedFilename ?? job.outputPath ?? "audio.m4a").pathExtension.lowercased()
        guard ["mp3", "m4a", "aac", "flac", "wav"].contains(ext) else {
            throw MusicError.message("This file's audio format is not supported by the iPhone player.")
        }
        return (temp, ext)
    }
}
