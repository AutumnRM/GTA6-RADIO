import AppKit
import SwiftUI

struct OnDemandProgramSidebar: View {
    let station: GTARadioStation
    let isActiveStation: Bool
    let player: GTARadioYouTubePlayer
    let width: CGFloat
    let height: CGFloat
    let onOpen: () -> Void
    let onListHover: (Bool) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var expanded = false

    private var panelAnimation: Animation {
        if reduceMotion { return .easeInOut(duration: 0.15) }
        return expanded
            ? .timingCurve(0.18, 0.82, 0.28, 1, duration: 0.34)
            : .easeIn(duration: 0.24)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            if expanded {
                OnDemandProgramList(station: station, isActiveStation: isActiveStation, player: player)
                    .id(station.id)
                    .frame(width: width, height: height)
                    .onHover(perform: onListHover)
                    .onDisappear { onListHover(false) }
                    .transition(reduceMotion ? .opacity : .modifier(
                        active: ProgramGuideSlide(offset: height),
                        identity: ProgramGuideSlide(offset: 0)
                    ))
            }

            Button {
                expanded.toggle()
                if expanded { onOpen() }
            } label: {
                Text("PROGRAM GUIDE")
                    .font(.custom("BarlowCondensed-SemiBold", size: 15))
                    .viOutlined(width: 0.9, foreground: expanded ? VehicleRadioStatus.playing.color : .white)
                    .padding(.horizontal, 11)
                    .frame(height: 30)
                    .background(VIRadioPanelColor.header, in: Rectangle())
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .onHover { hovering in
                guard hovering, !expanded else { return }
                expanded = true
                onOpen()
            }
            .help(expanded ? "Hide program guide" : "Show program guide")
            .accessibilityLabel(expanded ? "Hide program guide" : "Show program guide")
            .accessibilityIdentifier("on-demand-program-button")
        }
        .onExitCommand { expanded = false }
        .animation(panelAnimation, value: expanded)
    }
}

private struct ProgramGuideSlide: ViewModifier, Animatable {
    var offset: CGFloat

    var animatableData: CGFloat {
        get { offset }
        set { offset = newValue }
    }

    func body(content: Content) -> some View {
        content
            .offset(y: offset)
            .clipped()
    }
}

private struct OnDemandProgramList: View {
    let station: GTARadioStation
    let isActiveStation: Bool
    @ObservedObject var player: GTARadioYouTubePlayer
    @State private var currentStart: Int?
    @State private var canSeek = false
    @State private var didCenterOnPlayback = false
    @State private var query = ""
    @State private var requestedStart: Int?
    @FocusState private var searchFocused: Bool

    private let rowHeight: CGFloat = 48
    private let activeColor = Color(rgb: 0x8CFAE2)

    private var tracks: [GTARadioTrack] {
        let source = station.sources.first { $0.type == .youtube }
        return player.trackList(named: source?.trackList)?.tracks ?? []
    }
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
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 3) {
                Text(station.name)
                    .font(.custom("BarlowCondensed-SemiBold", size: 14))
                    .foregroundStyle(VIRadioPanelColor.subtitle)
                    .lineLimit(1)
                Text("PROGRAM SCHEDULE")
                    .font(.custom("BarlowCondensed-SemiBold", size: 21).weight(.bold))
            }
            .padding(.horizontal, 15)
            .padding(.vertical, 12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(VIRadioPanelColor.header)

            VStack(spacing: 10) {
                if tracks.isEmpty {
                    Text("No program schedule available")
                        .foregroundStyle(.white)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else {
                    searchField
                    programScrollView
                }
            }
            .padding(.vertical, 10)
            .background(VIRadioPanelColor.body)
        }
        .font(.custom("BarlowCondensed-SemiBold", size: 14))
        .foregroundStyle(.white)
        .environment(\.colorScheme, .dark)
        .padding(.vertical, 12)
        .accessibilityIdentifier("on-demand-program-schedule")
        .onAppear { updatePlayback() }
        .onChange(of: isActiveStation) { _, _ in updatePlayback() }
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
        .padding(.horizontal, 9)
        .padding(.vertical, 7)
        .background(VIRadioPanelColor.header, in: Rectangle())
        .padding(.horizontal, 15)
    }

    @ViewBuilder
    private var programScrollView: some View {
        let results = visibleTracks
        ScrollViewReader { scroll in
            Group {
                if results.isEmpty {
                    Text("No matching tracks")
                        .font(.custom("BarlowCondensed-SemiBold", size: 14))
                        .foregroundStyle(.white.opacity(0.65))
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else {
                    ScrollView(showsIndicators: false) {
                        LazyVStack(spacing: 0) {
                            ForEach(results, id: \.start) { track in
                                programRow(track) { seek(to: track) }
                                    .id(track.start)
                            }
                        }
                        .padding(.horizontal, 8)
                        .background(ProgramScrollBounds().allowsHitTesting(false))
                    }
                }
            }
            .task(id: currentStart) {
                guard !didCenterOnPlayback, searchText.isEmpty, let currentStart else { return }
                scroll.scrollTo(currentStart, anchor: .center)
                didCenterOnPlayback = true
            }
            .onChange(of: searchText) { _, term in
                guard !term.isEmpty || requestedStart == nil else { return }
                if let start = term.isEmpty ? currentStart ?? results.first?.start : results.first?.start {
                    scroll.scrollTo(start, anchor: term.isEmpty && currentStart != nil ? .center : .top)
                }
            }
            .onChange(of: currentStart) { _, start in
                guard let start, start == requestedStart else { return }
                scroll.scrollTo(start, anchor: .center)
                requestedStart = nil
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
        let tone: Color = past ? .white.opacity(0.78) : .white

        return Button(action: seek) {
            HStack(spacing: 8) {
                Image(systemName: "play.fill")
                    .font(.system(size: 8))
                    .foregroundStyle(activeColor)
                    .opacity(current ? 1 : 0)
                    .accessibilityHidden(true)
                Text(timestamp(track.start))
                    .font(.custom("BarlowCondensed-SemiBold", size: 13).monospacedDigit())
                    .foregroundStyle(current ? .white.opacity(0.84) : tone)
                    .frame(width: 46, alignment: .trailing)
                VStack(alignment: .leading, spacing: 3) {
                    if current {
                        Text(track.title).foregroundStyle(activeColor)
                    } else {
                        Text(track.title).foregroundStyle(tone)
                    }
                    if !track.artist.isEmpty {
                        Text(track.artist)
                            .font(.custom("BarlowCondensed-SemiBold", size: 13))
                            .foregroundStyle(tone.opacity(0.75))
                    }
                }
                .font(.custom("BarlowCondensed-SemiBold", size: 16).weight(current ? .bold : .semibold))
                .lineLimit(1)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 7)
            .frame(height: rowHeight)
            .background(VIRadioPanelColor.header.opacity(current ? 1 : 0), in: Rectangle())
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(!canSeek)
        .help(track.artist.isEmpty ? track.title : "\(track.title) — \(track.artist)")
        .accessibilityValue(current ? "Current program" : past ? "Earlier program" : "Upcoming program")
    }

    private func updatePlayback() {
        let start = isActiveStation ? player.programStart : nil
        if currentStart != start { currentStart = start }
        let available = isActiveStation && player.timeline != nil
        if canSeek != available { canSeek = available }
    }

    private func timestamp(_ seconds: Int) -> String {
        if seconds >= 3600 { return String(format: "%d:%02d:%02d", seconds / 3600, seconds / 60 % 60, seconds % 60) }
        return String(format: "%02d:%02d", seconds / 60, seconds % 60)
    }
}

private struct ProgramScrollBounds: NSViewRepresentable {
    func makeNSView(context: Context) -> BoundsView { BoundsView() }
    func updateNSView(_ view: BoundsView, context: Context) {}

    final class BoundsView: NSView {
        override func viewDidMoveToSuperview() {
            super.viewDidMoveToSuperview()
            enclosingScrollView?.verticalScrollElasticity = .none
        }

        override func viewDidMoveToWindow() {
            super.viewDidMoveToWindow()
            enclosingScrollView?.verticalScrollElasticity = .none
        }
    }
}
