import SwiftUI

enum VehicleRadioStatus: String {
    case playing = "PLAYING", tuning = "TUNING", buffering = "BUFFERING"
    case paused = "PAUSED", off = "OFF", noSignal = "NO SIGNAL"

    var color: Color {
        switch self {
        case .playing: Color(rgb: 0x8CFAE2)
        case .tuning, .buffering: Color(rgb: 0xF3D36B)
        case .paused: Color(rgb: 0xEEEEEE)
        case .off: Color(rgb: 0xBBBBBB)
        case .noSignal: Color(rgb: 0xF16B6B)
        }
    }

    var symbol: String {
        switch self {
        case .playing: "antenna.radiowaves.left.and.right"
        case .tuning, .buffering: "radio"
        case .paused: "pause.fill"
        case .off: "power"
        case .noSignal: "antenna.radiowaves.left.and.right.slash"
        }
    }
}

enum VIRadioPanelColor {
    static let header = Color(rgb: 0x4B4B60).opacity(0.90)
    static let subtitle = Color(rgb: 0xCCCCD2)
}

struct VIRadioPanelGlass: View {
    var body: some View {
        HUDGlass()
            .overlay(Color(rgb: 0x827F77).opacity(0.28))
            .accessibilityHidden(true)
    }
}

private struct HUDGlass: NSViewRepresentable {
    func makeNSView(context: Context) -> NSVisualEffectView {
        let view = NSVisualEffectView()
        view.material = .hudWindow
        view.blendingMode = .behindWindow
        view.state = .active
        return view
    }

    func updateNSView(_ view: NSVisualEffectView, context: Context) {}
}

struct GTAVehicleHUD: View {
    @ObservedObject var dial: DialState
    @ObservedObject var onDemand: GTARadioPlaybackManager
    @ObservedObject var vehicleControls: VehicleControlManager
    let position: Int
    let advance: () -> Void
    let select: (Int) -> Void
    let width: CGFloat
    var outputRoutingChanged: () -> Void = {}
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var monitor = VehicleHUDMonitor()
    @State private var didWarmDiagnostics = false
    @State private var fuel = VehicleHUDMonitor.Fuel.unavailable
    @State private var cpu: Double?
    @State private var memory: Double?
    @State private var outputObserver = VehicleHUDOutputObserver()
    @State private var output = VehicleHUDMonitor.Output()
    @State private var clock = ProcessInfo.processInfo.systemUptime

    @State private var tripTime = ProcessInfo.processInfo.systemUptime

    private var scale: CGFloat { width / 390 }
    private var page: Int { ((position % 3) + 3) % 3 }
    private var caffeineActive: Bool { vehicleControls.states[.caffeine] == .on }
    private var informationBodyHeight: CGFloat { caffeineActive ? 105 : 77 }
    private var panelHeight: CGFloat { [64 + informationBodyHeight, 209, 173][page] * scale }
    private let labels = ["Vehicle Information", "Vehicle Condition", "Sound System"]
    private let white = Color(rgb: 0xEEEEEE)
    private let red = Color(rgb: 0xF16B6B)
    private let mint = Color(rgb: 0x8CFAE2)
    private var animation: Animation? { reduceMotion ? nil : .easeInOut(duration: 0.30) }

    var body: some View {
        VStack(alignment: .trailing, spacing: 6 * scale) {
            HStack(spacing: 5 * scale) {
                ForEach(0..<3) { index in
                    Button { select(index) } label: {
                        Circle().fill(.white)
                            .overlay { Circle().strokeBorder(.black.opacity(0.75), lineWidth: scale) }
                            .frame(width: 13 * scale, height: 13 * scale)
                            .scaleEffect(page == index ? 1 : 0.70)
                            .frame(width: 14 * scale, height: 25 * scale)
                            .contentShape(Rectangle())
                    }
                    .accessibilityLabel(labels[index])
                    .accessibilityAddTraits(page == index ? .isSelected : [])
                }
                Button(action: advance) {
                    VStack(spacing: 0) {
                        Image(systemName: "triangle.fill")
                            .font(.system(size: 6 * scale, weight: .bold))
                            .rotationEffect(.degrees(180))
                            .viOutlined(width: scale)
                        Text("W").font(.system(size: 13 * scale, weight: .black))
                            .foregroundStyle(.black)
                            .frame(width: 27 * scale, height: 20 * scale)
                            .background { HUDKeyShape().fill(.white) }
                            .overlay { HUDKeyShape().stroke(.black, lineWidth: 1.3 * scale) }
                    }
                }
                .padding(.leading, 5 * scale)
                .accessibilityLabel("Next vehicle HUD page")
            }
            HUDPageLayout(position: CGFloat(position), height: panelHeight) {
                information.accessibilityHidden(page != 0)
                diagnostics.accessibilityHidden(page != 1)
                sound.accessibilityHidden(page != 2)
            }
            .frame(width: width)
            .clipped()
            .allowsHitTesting(false)
        }
        .animation(animation, value: position)
        .animation(animation, value: caffeineActive)
        .onChange(of: caffeineActive) { _, active in
            if active { select(0) }
        }
        .task(id: page) {
            guard page == 0 else { return }
            while !Task.isCancelled {
                tripTime = ProcessInfo.processInfo.systemUptime
                do { try await Task.sleep(for: .seconds(60 - tripTime.truncatingRemainder(dividingBy: 60))) }
                catch { return }
            }
        }
        .onReceive(NSWorkspace.shared.notificationCenter.publisher(for: NSWorkspace.didWakeNotification)) { _ in
            tripTime = ProcessInfo.processInfo.systemUptime
        }
        .task {
            for await update in outputObserver.updates() {
                output = update.output
                if update.volumeChanged { select(2) }
                if update.routingChanged { outputRoutingChanged() }
            }
        }
        .onDisappear { outputObserver.stop() }
        .task(id: page) {
            if !didWarmDiagnostics {
                monitor.resetCPUBaseline()
                _ = monitor.cpu()
                memory = monitor.memory()
                fuel = VehicleHUDMonitor.fuel()
                do { try await Task.sleep(for: .milliseconds(250)) } catch { return }
                cpu = monitor.cpu()
                didWarmDiagnostics = true
            }
            if page == 1 {
                // Keep displaying the cached reading while opening a fresh sampling interval.
                monitor.resetCPUBaseline()
                _ = monitor.cpu()
                do { try await Task.sleep(for: .seconds(1)) } catch { return }
            }
            while !Task.isCancelled {
                if page == 1 {
                    fuel = VehicleHUDMonitor.fuel()
                    cpu = monitor.cpu()
                    memory = monitor.memory()
                } else if page == 2 {
                    clock = ProcessInfo.processInfo.systemUptime
                } else { return }
                try? await Task.sleep(for: .seconds(1))
            }
        }
    }

    private func font(_ size: CGFloat) -> Font { .custom("BarlowCondensed-SemiBold", size: size * scale) }

    private func panel(_ subtitle: String, _ title: String, icon: String, height: CGFloat,
                       @ViewBuilder rows: () -> some View) -> some View {
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                Text(subtitle.uppercased()).font(font(20)).foregroundStyle(VIRadioPanelColor.subtitle)
                Text(title.uppercased()).font(font(27).weight(.bold)).foregroundStyle(.white)
            }
            .lineLimit(1)
            .minimumScaleFactor(0.65)
            .padding(.leading, 12 * scale)
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(height: 64 * scale)
            .background(VIRadioPanelColor.header)
            .overlay {
                Image(systemName: icon)
                    .font(.system(size: 45 * scale, weight: .medium))
                    .foregroundStyle(Color(rgb: 0x858596).opacity(0.36))
                    .scaleEffect(2)
                    .padding(.trailing, 28 * scale)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .trailing)
                    .clipped()
                    .accessibilityHidden(true)
            }
            rows()
                .padding(.horizontal, 12 * scale)
                .frame(height: height * scale)
                .background {
                    VIRadioPanelGlass()
                        .environment(\.colorScheme, .dark)
                }
        }
        .frame(width: width)
    }

    private var information: some View {
        panel("Apple", VehicleHUDMonitor.macName, icon: "apple.logo", height: informationBodyHeight) {
            VStack(spacing: 3 * scale) {
                row("Ownership", "REGISTERED", icon: "car.fill", iconColor: mint)
                row("Trip Time", Self.tripTimeText(tripTime))
                if caffeineActive {
                    row("Caffeine", "ACTIVE", color: mint, icon: "cup.and.saucer.fill", iconColor: mint)
                        .transition(.opacity)
                }
            }
        }
    }

    private static func tripTimeText(_ uptime: TimeInterval) -> String {
        let minutes = Int(uptime / 60)
        if minutes >= 1440 { return "\(minutes / 1440)d \(minutes / 60 % 24)h \(minutes % 60)min" }
        if minutes >= 60 { return "\(minutes / 60)h \(minutes % 60)min" }
        return "\(minutes)min"
    }

    private var diagnostics: some View {
        panel("Diagnostics", "Vehicle Condition", icon: "gauge.with.dots.needle.50percent", height: 145) {
            VStack(spacing: 7 * scale) {
                switch fuel {
                case .battery(let value, let isCharging):
                    meter("Fuel Level", value, color: isCharging ? mint : white)
                case .acPower: meter("Fuel Level", 100, color: white, override: "AC POWER")
                case .unavailable: meter("Fuel Level", nil, color: white)
                }
                meter("Engine Load", cpu, color: loadColor(cpu))
                meter("ECU Memory", memory, color: loadColor(memory))
            }
        }
    }

    private var sound: some View {
        panel("Infotainment", "Sound System", icon: "hifispeaker.fill", height: 109) {
            VStack(spacing: 1 * scale) {
                row("Output", output.name ?? "N/A")
                row("Volume", percentage(output.muted == true ? 0 : output.volume))
                row("Sample Rate", output.rate.map { $0.formatted(.number.locale(Locale(identifier: "en_US")).precision(.fractionLength(0))) + " Hz" } ?? "N/A")
                let status = radioStatus
                row("Radio Status", status.rawValue, color: status.color, icon: status.symbol, iconColor: status.color)
                    .animation(animation, value: status)
            }
        }
    }

    private var radioStatus: VehicleRadioStatus {
        switch onDemand.state {
        case .playing: return .playing
        case .starting: return .tuning
        case .paused: return .paused
        case .idle: break
        }
        if dial.waitingForExternalAudio { return .tuning }
        if dial.source?.isSelfRadio == true { return dial.selfRadio.active ? .playing : .off }
        if dial.vehicleRadioTurnedOff, dial.playback != .playing, dial.playback != .connecting { return .off }
        switch dial.playback {
        case .playing:
            if let last = dial.audio.lastAudioOutput, clock - last > 1.5 { return .buffering }
            return .playing
        case .connecting: return dial.status.hasPrefix("Stream interrupted.") ? .buffering : .tuning
        case .paused: return .paused
        case .stopped: return dial.playbackFailed ? .noSignal : .off
        }
    }

    private func percentage(_ value: Double?) -> String {
        value.map { "\(Int($0.rounded()))%" } ?? "N/A"
    }

    private func loadColor(_ value: Double?) -> Color {
        guard let value else { return white }
        return value < 60 ? Color(rgb: 0x8CE3A3) : value < 85 ? Color(rgb: 0xF3D36B) : red
    }

    private func row(_ label: String, _ value: String, color: Color = .white,
                     icon: String? = nil, iconColor: Color = .white) -> some View {
        HStack(spacing: 5 * scale) {
            Text(label.uppercased()).viOutlined(width: scale).fixedSize()
            Spacer(minLength: 8 * scale)
            Text(value.uppercased()).monospacedDigit().lineLimit(1).truncationMode(.tail)
                .viOutlined(width: scale, foreground: color)
            if let icon {
                Image(systemName: icon).font(.system(size: 15 * scale, weight: .bold))
                    .viOutlined(width: scale, foreground: iconColor).accessibilityHidden(true)
            }
        }
        .font(font(21).weight(.bold))
    }

    private func meter(_ label: String, _ value: Double?, color: Color, override: String? = nil) -> some View {
        VStack(spacing: 2 * scale) {
            row(label, override ?? percentage(value), color: color)
            GeometryReader { geo in
                Rectangle().fill(Color(rgb: 0x56544E))
                Rectangle().fill(color).frame(width: geo.size.width * (value ?? 0) / 100)
            }
            .frame(height: 6 * scale)
            .animation(animation, value: value)
            .animation(animation, value: color)
        }
        .animation(animation, value: color)
    }
}

private struct HUDKeyShape: Shape {
    func path(in rect: CGRect) -> Path {
        let points: [(CGFloat, CGFloat)] = [(0.12,0), (0.88,0), (1,0.14), (0.94,0.32), (0.83,0.34),
                                           (0.80,1), (0.20,1), (0.17,0.34), (0.06,0.32), (0,0.14)]
        var path = Path()
        path.addLines(points.map { CGPoint(x: rect.minX + $0.0 * rect.width, y: rect.minY + $0.1 * rect.height) })
        path.closeSubpath()
        return path
    }
}

// Each page stays mounted. The wrap occurs outside the visible aperture.
private struct HUDPageLayout: Layout {
    var position: CGFloat
    var height: CGFloat

    var animatableData: AnimatablePair<CGFloat, CGFloat> {
        get { AnimatablePair(position, height) }
        set {
            position = newValue.first
            height = newValue.second
        }
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        CGSize(width: proposal.replacingUnspecifiedDimensions().width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for (index, subview) in subviews.enumerated() {
            let raw = CGFloat(index) - position
            let offset = raw - 3 * floor((raw + 1.5) / 3)
            subview.place(at: CGPoint(x: bounds.midX + offset * bounds.width, y: bounds.maxY),
                          anchor: .bottom, proposal: ProposedViewSize(width: bounds.width, height: nil))
        }
    }
}
