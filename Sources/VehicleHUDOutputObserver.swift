import AudioToolbox
import CoreAudio
import Foundation

@MainActor
final class VehicleHUDOutputObserver {
    struct Update {
        let output: VehicleHUDMonitor.Output
        let volumeChanged: Bool
    }

    private struct Listener {
        let object: AudioObjectID
        var address: AudioObjectPropertyAddress
        let block: AudioObjectPropertyListenerBlock

        func remove() {
            var address = address
            AudioObjectRemovePropertyListenerBlock(object, &address, .main, block)
        }
    }

    private var continuation: AsyncStream<Update>.Continuation?
    private var systemListener: Listener?
    private var deviceListeners: [Listener] = []
    private var device = AudioDeviceID(kAudioObjectUnknown)
    private var baseline: VehicleHUDMonitor.Output?
    private var generation = 0

    func updates() -> AsyncStream<Update> {
        stop()
        let generation = generation
        let (stream, continuation) = AsyncStream.makeStream(of: Update.self)
        self.continuation = continuation
        continuation.onTermination = { [weak self] _ in
            Task { @MainActor in
                guard let self, self.generation == generation else { return }
                self.stop()
            }
        }
        systemListener = listen(AudioObjectID(kAudioObjectSystemObject),
                                kAudioHardwarePropertyDefaultOutputDevice,
                                scope: kAudioObjectPropertyScopeGlobal) { [weak self] in
            self?.bindDevice()
        }
        bindDevice()
        return stream
    }

    func stop() {
        generation += 1
        continuation?.finish()
        continuation = nil
        systemListener?.remove()
        systemListener = nil
        deviceListeners.forEach { $0.remove() }
        deviceListeners.removeAll()
        device = kAudioObjectUnknown
        baseline = nil
    }

    private func bindDevice() {
        let next = VehicleHUDMonitor.defaultOutputDevice()
        guard baseline == nil || next != device else { return }
        deviceListeners.forEach { $0.remove() }
        device = next
        baseline = nil
        deviceListeners = [
            listen(next, kAudioHardwareServiceDeviceProperty_VirtualMainVolume, scope: kAudioDevicePropertyScopeOutput),
            listen(next, kAudioDevicePropertyVolumeScalar, scope: kAudioDevicePropertyScopeOutput),
            listen(next, kAudioDevicePropertyVolumeScalar, scope: kAudioDevicePropertyScopeOutput, element: 1),
            listen(next, kAudioDevicePropertyVolumeScalar, scope: kAudioDevicePropertyScopeOutput, element: 2),
            listen(next, kAudioDevicePropertyMute, scope: kAudioDevicePropertyScopeOutput),
            listen(next, kAudioDevicePropertyNominalSampleRate, scope: kAudioObjectPropertyScopeGlobal)
        ].compactMap { $0 }
        publish()
    }

    private func publish() {
        guard device == VehicleHUDMonitor.defaultOutputDevice() else {
            bindDevice()
            return
        }
        let output = VehicleHUDMonitor.output(device: device)
        let changed = baseline.map { $0.volume != output.volume || $0.muted != output.muted } ?? false
        baseline = output
        continuation?.yield(Update(output: output, volumeChanged: changed))
    }

    private func listen(_ object: AudioObjectID, _ selector: AudioObjectPropertySelector,
                        scope: AudioObjectPropertyScope, element: AudioObjectPropertyElement = kAudioObjectPropertyElementMain,
                        action: (@MainActor () -> Void)? = nil) -> Listener? {
        guard object != kAudioObjectUnknown else { return nil }
        var address = AudioObjectPropertyAddress(mSelector: selector, mScope: scope, mElement: element)
        guard AudioObjectHasProperty(object, &address) else { return nil }
        let generation = generation
        let block: AudioObjectPropertyListenerBlock = { [weak self] _, _ in
            MainActor.assumeIsolated {
                guard let self, self.generation == generation else { return }
                if let action { action() }
                else if object == self.device { self.publish() }
            }
        }
        guard AudioObjectAddPropertyListenerBlock(object, &address, .main, block) == noErr else { return nil }
        return Listener(object: object, address: address, block: block)
    }
}
