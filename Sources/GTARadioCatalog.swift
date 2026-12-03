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
}

struct GTARadioTrack: Decodable, Equatable {
    let start: Int
    let title: String
    let artist: String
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

    func track(at time: TimeInterval) -> GTARadioTrack? {
        guard time.isFinite, time >= 0 else { return nil }
        guard let track = tracks.last(where: { Double($0.start) <= time }) else { return nil }
        if track.artist.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
           track.title.trimmingCharacters(in: .whitespacesAndNewlines)
            .range(of: #"(?i)^track\s+[0-9]+$"#, options: .regularExpression) != nil {
            return nil
        }
        return track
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
