import Foundation

struct GTARadioStation: Identifiable, Codable {
    let id: String
    let name: String
    let logoFilename: String?
    let description: String?
    let sources: [GTARadioSource]
}

struct GTARadioSource: Codable {
    enum Kind: String, Codable {
        case youtube, bilibili, directStream, localAudio
    }

    let type: Kind
    let url: URL
    var trackList: String? = nil
    var requiresAgeVerification: Bool? = nil
}

struct GTARadioTrack: Decodable, Equatable {
    let start: Int
    let title: String
    let artist: String

    var appleMusicURL: URL? {
        GTARadioMusicLinks.links[GTARadioMusicLinks.Key(title: title, artist: artist)]
    }

    var appleMusicSearchURL: URL? {
        guard !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
              !artist.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return nil }
        var url = URLComponents()
        url.scheme = "https"
        url.host = "music.apple.com"
        url.path = "/search"
        url.queryItems = [URLQueryItem(name: "term", value: "\(artist) \(title)")]
        return url.url
    }

    var displayTrack: Self? {
        if artist.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
           title.trimmingCharacters(in: .whitespacesAndNewlines)
            .range(of: #"(?i)^track\s+[0-9]+$"#, options: .regularExpression) != nil {
            return nil
        }
        return self
    }
}

private enum GTARadioMusicLinks {
    struct Key: Hashable {
        let title: String
        let artist: String
    }

    private struct Entry: Decodable {
        let title: String
        let artist: String
        let url: URL
    }

    static let links: [Key: URL] = {
        guard let resource = Bundle.main.url(forResource: "apple-music-links", withExtension: "json",
                                             subdirectory: "GTARadio"),
              let data = try? Data(contentsOf: resource),
              let entries = try? JSONDecoder().decode([Entry].self, from: data) else { return [:] }
        return entries.reduce(into: [:]) { links, entry in
            guard entry.url.scheme == "https", entry.url.host == "music.apple.com",
                  entry.url.path.contains("/song/") || entry.url.path.contains("/album/") else { return }
            links[Key(title: entry.title, artist: entry.artist)] = entry.url
        }
    }()
}

struct GTARadioTrackList {
    let tracks: [GTARadioTrack]

    init(url: URL) throws {
        tracks = try JSONDecoder().decode([GTARadioTrack].self, from: Data(contentsOf: url))
        guard let first = tracks.first, first.start >= 0,
              zip(tracks, tracks.dropFirst()).allSatisfy({ $0.start < $1.start }) else {
            throw CocoaError(.fileReadCorruptFile)
        }
    }

    func program(at time: TimeInterval) -> GTARadioTrack? {
        guard time.isFinite, time >= 0 else { return nil }
        return tracks.last { Double($0.start) <= time }
    }

    func track(at time: TimeInterval) -> GTARadioTrack? {
        program(at: time)?.displayTrack
    }
}

struct GTARadioCatalog {
    let stations: [GTARadioStation]
    private let directory: URL

    static let bundled: Self? = {
        guard let url = Bundle.main.url(forResource: "stations", withExtension: "json", subdirectory: "GTARadio") else {
            return nil
        }
        return try? Self(directory: url.deletingLastPathComponent())
    }()

    init(directory: URL) throws {
        self.directory = directory
        stations = try JSONDecoder().decode([GTARadioStation].self,
            from: Data(contentsOf: directory.appendingPathComponent("stations.json")))
    }

    func logoURL(for station: GTARadioStation) -> URL? {
        guard let name = station.logoFilename, !name.isEmpty, name != ".", name != "..",
              !name.contains("/") else { return nil }
        let url = directory.appendingPathComponent("Logos", isDirectory: true).appendingPathComponent(name)
        return FileManager.default.fileExists(atPath: url.path) ? url : nil
    }
}
