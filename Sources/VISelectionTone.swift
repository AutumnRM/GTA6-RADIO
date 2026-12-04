import AVFoundation

enum VISelectionTone {
    static func bundledBuffer() -> AVAudioPCMBuffer? {
        guard let url = Bundle.main.url(forResource: "VI-radio-selection", withExtension: "mov") else { return nil }
        return loadBuffer(from: url)
    }

    static func loadBuffer(from url: URL) -> AVAudioPCMBuffer? {
        guard let file = try? AVAudioFile(forReading: url),
              file.processingFormat.sampleRate == 44_100,
              file.processingFormat.channelCount == 2,
              (1...44_100).contains(file.length),
              let buffer = AVAudioPCMBuffer(pcmFormat: file.processingFormat,
                                            frameCapacity: AVAudioFrameCount(file.length)) else { return nil }
        do {
            try file.read(into: buffer)
            return buffer.frameLength > 0 ? buffer : nil
        } catch {
            return nil
        }
    }
}
