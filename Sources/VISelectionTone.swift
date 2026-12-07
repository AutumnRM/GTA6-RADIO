import AVFoundation

enum VISelectionTone {
    static func bundledBuffer() -> AVAudioPCMBuffer? {
        guard let url = Bundle.main.url(forResource: "VI-radio-selection", withExtension: "mov"),
              let buffer = loadBuffer(from: url),
              let channels = buffer.floatChannelData else { return nil }
        let gain: Float = 1.413 // +3 dB on the cue only.
        for channel in 0..<Int(buffer.format.channelCount) {
            for frame in 0..<Int(buffer.frameLength) {
                channels[channel][frame] *= gain
            }
        }
        return buffer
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
