import AppKit
import SwiftUI

struct OnDemandProgramSidebar: View {
    let station: GTARadioStation
    let player: GTARadioYouTubePlayer
    let width: CGFloat

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var hovered = false
    @State private var pinned = false
    @State private var hideTask: Task<Void, Never>?

    private var expanded: Bool { hovered || pinned }
    private var animation: Animation? { reduceMotion ? nil : .easeInOut(duration: 0.18) }

    var body: some View {
        ZStack(alignment: .trailing) {
            if expanded {
                OnDemandProgramList(station: station, player: player)
                    .frame(width: width)
                    .padding(.trailing, 12)
                    .transition(.opacity.combined(with: .offset(x: reduceMotion ? 0 : 10)))
            }
            Button {
                pinned.toggle()
            } label: {
                Color.clear.frame(width: 12)
                    .frame(maxHeight: .infinity)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(pinned ? "Unpin program schedule" : "Show program schedule")
            .accessibilityIdentifier("on-demand-program-edge")
        }
        .frame(maxHeight: .infinity)
        .background {
            OnDemandProgramHoverRegion(onHover: updateHover)
        }
        .onExitCommand {
            hideTask?.cancel()
            pinned = false
            hovered = false
        }
        .onDisappear { hideTask?.cancel() }
        .animation(animation, value: expanded)
    }

    private func updateHover(_ inside: Bool) {
        hideTask?.cancel()
        if inside {
            hovered = true
        } else {
            hideTask = Task { @MainActor in
                do { try await Task.sleep(for: .milliseconds(240)) } catch { return }
                hovered = false
            }
        }
    }
}

private struct OnDemandProgramHoverRegion: NSViewRepresentable {
    let onHover: (Bool) -> Void

    func makeNSView(context: Context) -> HoverView { HoverView() }

    func updateNSView(_ view: HoverView, context: Context) {
        view.onHover = onHover
    }

    final class HoverView: NSView {
        var onHover: ((Bool) -> Void)?
        private var tracking: NSTrackingArea?

        override func hitTest(_ point: NSPoint) -> NSView? { nil }

        override func updateTrackingAreas() {
            super.updateTrackingAreas()
            guard tracking == nil else { return }
            let area = NSTrackingArea(rect: .zero,
                                      options: [.mouseEnteredAndExited, .activeInActiveApp, .inVisibleRect],
                                      owner: self)
            addTrackingArea(area)
            tracking = area
        }

        override func mouseEntered(with event: NSEvent) { onHover?(true) }
        override func mouseExited(with event: NSEvent) { onHover?(false) }
    }
}

private struct OnDemandProgramList: View {
    let station: GTARadioStation
    @ObservedObject var player: GTARadioYouTubePlayer
    @State private var currentStart: Int?
    @State private var canSeek = false
    @State private var didCenterOnPlayback = false
    @State private var query = ""
    @State private var requestedStart: Int?
    @FocusState private var searchFocused: Bool

    private let rowHeight: CGFloat = 48
    private let activeGradient = LinearGradient(
        colors: [Color(red: 1, green: 0.61, blue: 0.81), Color(red: 0.78, green: 0.64, blue: 1)],
        startPoint: .leading, endPoint: .trailing
    )

    private var tracks: [GTARadioTrack] { player.tracks?.tracks ?? [] }
    private var searchText: String { query.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var visibleTracks: [GTARadioTrack] {
        let term = searchText
        guard !term.isEmpty else { return tracks }
        let compactTerm = term.filter { !$0.isWhitespace }
        func matches(_ field: String) -> Bool {
            field.localizedStandardContains(term) ||
                field.filter { !$0.isWhitespace }.localizedStandardContains(compactTerm)
        }
        return tracks.filter { matches($0.title) || matches($0.artist) }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            VStack(alignment: .leading, spacing: 3) {
                Text(station.name)
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(.white.opacity(0.65))
                    .lineLimit(1)
                Text("Program Schedule")
                    .font(.system(size: 17, weight: .semibold))
            }
            .padding(.horizontal, 15)
            .padding(.top, 14)

            if tracks.isEmpty {
                Text("No program schedule available")
                    .font(.callout)
                    .foregroundStyle(.white.opacity(0.65))
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                searchField
                programScrollView
            }
        }
        .foregroundStyle(.white)
        .padding(.bottom, 10)
        .background {
            RoundedRectangle(cornerRadius: 14)
                .fill(.regularMaterial)
                .environment(\.colorScheme, .dark)
            RoundedRectangle(cornerRadius: 14)
                .fill(Color(red: 0.12, green: 0.055, blue: 0.16).opacity(0.90))
        }
        .overlay {
            RoundedRectangle(cornerRadius: 14)
                .strokeBorder(.white.opacity(0.15))
                .allowsHitTesting(false)
        }
        .padding(.vertical, 12)
        .accessibilityIdentifier("on-demand-program-schedule")
        .onAppear { updatePlayback() }
        .onReceive(player.timelineChanged) { updatePlayback() }
    }

    private var searchField: some View {
        HStack(spacing: 7) {
            Image(systemName: "magnifyingglass")
                .foregroundStyle(.white.opacity(0.58))
                .accessibilityHidden(true)
            TextField("Find a track", text: $query)
                .textFieldStyle(.plain)
                .autocorrectionDisabled()
                .focused($searchFocused)
                .accessibilityIdentifier("on-demand-program-search")

            if !query.isEmpty {
                Button {
                    query = ""
                } label: {
                    Image(systemName: "xmark.circle.fill")
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Clear track search")
            }
        }
        .font(.system(size: 12))
        .padding(.horizontal, 9)
        .padding(.vertical, 7)
        .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 6))
        .padding(.horizontal, 15)
    }

    private var programScrollView: some View {
        GeometryReader { geometry in
            let results = visibleTracks
            if results.isEmpty {
                Text("No matching tracks")
                    .font(.callout)
                    .foregroundStyle(.white.opacity(0.65))
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                ScrollViewReader { scroll in
                    ScrollView {
                        LazyVStack(spacing: 0) {
                            ForEach(results, id: \.start) { track in
                                programRow(track) { seek(to: track) }
                                    .id(track.start)
                            }
                        }
                        .padding(.horizontal, 8)
                        .padding(.vertical, searchText.isEmpty ? max(0, (geometry.size.height - rowHeight) / 2) : 0)
                    }
                    .task(id: currentStart) {
                        guard !didCenterOnPlayback, searchText.isEmpty, let currentStart else { return }
                        scroll.scrollTo(currentStart, anchor: .center)
                        didCenterOnPlayback = true
                    }
                    .onChange(of: searchText) { _, term in
                        guard !term.isEmpty || requestedStart == nil else { return }
                        if let start = term.isEmpty ? currentStart : results.first?.start {
                            scroll.scrollTo(start, anchor: term.isEmpty ? .center : .top)
                        }
                    }
                    .onChange(of: currentStart) { _, start in
                        guard let start, start == requestedStart else { return }
                        scroll.scrollTo(start, anchor: .center)
                        requestedStart = nil
                    }
                }
            }
        }
    }

    private func seek(to track: GTARadioTrack) {
        requestedStart = track.start == currentStart ? nil : track.start
        player.send(.seek, position: Double(track.start))
        query = ""
        searchFocused = false
    }

    private func programRow(_ track: GTARadioTrack, seek: @escaping () -> Void) -> some View {
        let current = currentStart == track.start
        let past = currentStart.map { track.start < $0 } ?? false
        let tone: Color = past ? .white.opacity(0.52) : .white

        return Button(action: seek) {
            HStack(spacing: 8) {
                Image(systemName: "play.fill")
                    .font(.system(size: 8))
                    .foregroundStyle(activeGradient)
                    .opacity(current ? 1 : 0)
                    .accessibilityHidden(true)
                Text(timestamp(track.start))
                    .font(.system(size: 10, weight: .medium, design: .monospaced))
                    .foregroundStyle(current ? .white.opacity(0.84) : tone)
                    .frame(width: 46, alignment: .trailing)
                VStack(alignment: .leading, spacing: 3) {
                    if current {
                        Text(track.title).foregroundStyle(activeGradient)
                    } else {
                        Text(track.title).foregroundStyle(tone)
                    }
                    if !track.artist.isEmpty {
                        Text(track.artist)
                            .font(.system(size: 10))
                            .foregroundStyle(tone.opacity(0.75))
                    }
                }
                .font(.system(size: 12, weight: current ? .semibold : .regular))
                .lineLimit(1)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 7)
            .frame(height: rowHeight)
            .background(.white.opacity(current ? 0.09 : 0), in: RoundedRectangle(cornerRadius: 7))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(!canSeek)
        .help(track.artist.isEmpty ? track.title : "\(track.title) — \(track.artist)")
        .accessibilityValue(current ? "Current program" : past ? "Earlier program" : "Upcoming program")
    }

    private func updatePlayback() {
        if currentStart != player.programStart { currentStart = player.programStart }
        let available = player.timeline != nil
        if canSeek != available { canSeek = available }
    }

    private func timestamp(_ seconds: Int) -> String {
        if seconds >= 3600 { return String(format: "%d:%02d:%02d", seconds / 3600, seconds / 60 % 60, seconds % 60) }
        return String(format: "%02d:%02d", seconds / 60, seconds % 60)
    }
}
