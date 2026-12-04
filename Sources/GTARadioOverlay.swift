import AppKit
import Carbon
import Combine
import SwiftUI


private final class VIRadioPanel: NSPanel {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { false }
}

private enum VIRadioGuideStep: Int {
    case browse = 1, confirm, close

    var title: String {
        switch self {
        case .browse: "Browse stations"
        case .confirm: "Confirm a station"
        case .close: "Close VI Radio"
        }
    }

    var instruction: String {
        switch self {
        case .browse: "Press ← or →, swipe sideways, or click a highlighted arrow."
        case .confirm: "Press Space or Return, or click the station you want to play."
        case .close: "Click Turn Off. In normal use, this also pauses playback."
        }
    }
}

@MainActor final class VIRadioController: ObservableObject {
    static let shared = VIRadioController()
    @Published private(set) var stations: [Source] = []
    @Published private(set) var navigation = VIRadioNavigation()
    @Published private(set) var hudPosition = 0
    fileprivate static let hudPageKey = UInt16(kVK_ANSI_W)

    func advanceHUD() { hudPosition += 1 }

    func selectHUDPage(_ index: Int) {
        let current = ((hudPosition % 3) + 3) % 3
        let distance = (index - current + 3) % 3
        if distance != 0 { hudPosition += distance == 1 ? 1 : -1 }
    }
    @Published private(set) var hintsVisible = false
    @Published var foregroundVisible = false
    @Published fileprivate private(set) var guideStep: VIRadioGuideStep?
    @Published fileprivate private(set) var awaitingGuideShortcut = false
    private var guideCompletion: (() -> Void)?
    var onTutorialShortcut: (() -> Void)?
    private var isClosing = false
    private var hintTimer: Timer?
    private var capsState = false
    let artwork = CoverFlowArtwork()
    let onDemandArtwork = CoverFlowArtwork()
    let youtube = GTARadioYouTubePlayer()
    let onDemandSelected = PassthroughSubject<Void, Never>()
    lazy var onDemandPlayback: GTARadioPlaybackManager = {
        let playback = GTARadioPlaybackManager(adapters: [.youtube: youtube])
        youtube.onPlaybackChanged = { [weak playback] in playback?.reportPlayback($0) }
        youtube.onPauseRequested = { [weak playback] in playback?.pause() }
        youtube.onResumeRequested = { [weak playback] in playback?.requestResume() }
        youtube.onPlaybackFailed = { [weak playback] in playback?.reportFailure($0) }
        return playback
    }()
    private let onDemandCatalog = GTARadioCatalog.bundled
    private(set) lazy var onDemandStations = onDemandCatalog?.stations ?? []
    private(set) lazy var onDemandLogos = onDemandStations.map { onDemandCatalog?.logoURL(for: $0) }
    private var libraryObserver: AnyCancellable?
    private var edgePlaybackObserver: AnyCancellable?
    @Published var shortcutStatus = ""
    @Published var shortcutUnavailable = false
    @Published private(set) var volumeTapFailure: VIOptionVolumeTap.Failure?
    private let optionVolumeTap = VIOptionVolumeTap()
    weak var dial: DialState?
    private var panel: NSPanel?
    private var cachedPanel: NSPanel?
    private(set) var presentationID = 0
    private(set) var showsWithoutOpeningAnimation = false
    private var monitor: Any?
    private var hotKey: EventHotKeyRef?
    private var handler: EventHandlerRef?
    private var configured: String?
    var programListHovered = false
    private var lastSelectorClose: TimeInterval?
    private var holdSession = false
    private var hotKeyDown = false
    private var heldKeyReleaseTimer: Timer?
    private var scrollNavigation = VIRadioScrollNavigation()
    private var pendingOnDemandSelection: Task<Void, Never>?
    var visible: Bool { panel?.isVisible == true }
    var category: VIRadioCategory { navigation.category }

    var selectedOnDemandStation: GTARadioStation? {
        guard category == .onDemand,
              let index = navigation[.onDemand].index(count: onDemandStations.count) else { return nil }
        return onDemandStations[index]
    }

    var showsYouTubePlayer: Bool {
        guard foregroundVisible, guideStep == nil, let station = selectedOnDemandStation else { return false }
        guard let activeID = onDemandPlayback.activeStationID else { return false }
        return activeID == station.id || pendingOnDemandSelection != nil
    }

    func itemCount(in category: VIRadioCategory) -> Int {
        switch category {
        case .vehicle: 0
        case .radio: stations.count
        case .onDemand: onDemandStations.count
        }
    }

    func configure(_ dial: DialState) {
        if self.dial !== dial {
            self.dial = dial
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { [weak self, weak dial] in
                guard let self, let dial, self.dial === dial, self.panel == nil,
                      self.cachedPanel == nil, let screen = NSScreen.main else { return }
                let window = self.makePanel(for: dial, on: screen)
                window.contentView?.layoutSubtreeIfNeeded()
                self.cachedPanel = window
            }
            edgePlaybackObserver = dial.$playback.sink { [weak youtube] playback in
                youtube?.setLocalRadioAudible(playback == .playing || playback == .connecting)
            }
            libraryObserver = dial.$stations.combineLatest(dial.$source, dial.$art).sink { [weak self] _, _, _ in
                DispatchQueue.main.async { self?.warmArtwork() }
            }
        }
        warmArtwork()
        youtube.setOverlayOpacity(GTARadioYouTubePlayer.defaultOverlayOpacity)
        youtube.setMiniPlayerOpacity(expanded: dial.prefs.viMiniPlayerOpacity ?? GTARadioMiniPlayer.defaultOpacity,
                                     stowed: GTARadioMiniPlayer.defaultStowedOpacity)
        (panel?.contentView as? VIRadioBackdrop)?.update(
            strength: dial.prefs.viBackgroundStrength ?? VIRadioBackdrop.defaultStrength,
            darkness: dial.prefs.viBackgroundDarkness ?? VIRadioBackdrop.defaultDarkness)
        if let panel, panel.acceptsMouseMovedEvents != (dial.prefs.viShowIdleHints == true) {
            panel.acceptsMouseMovedEvents = dial.prefs.viShowIdleHints == true
            if panel.acceptsMouseMovedEvents { activity() } else { clearIdleHints() }
        }
        let shortcut = dial.prefs.viShortcut ?? VIShortcut()
        let enabled = dial.prefs.viEnabled ?? true
        let signature = "\(enabled):\(shortcut.keyCode):\(shortcut.modifiers)"
        guard signature != configured else { return }
        configured = signature
        for menu in NSApp.mainMenu?.items.compactMap(\.submenu) ?? [] {
            for item in menu.items where item.action == NSSelectorFromString("showVIRadio") {
                item.title = "Show GTA Radio Selector — " + shortcut.label
            }
        }
        dismiss(commit: false, animated: false)
        if let hotKey { UnregisterEventHotKey(hotKey); self.hotKey = nil }
        if handler == nil {
            var events = [EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed)),
                          EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyReleased))]
            InstallEventHandler(GetApplicationEventTarget(), { _, event, context in
                guard let event, let context else { return OSStatus(eventNotHandledErr) }
                return MainActor.assumeIsolated {
                    let controller = Unmanaged<VIRadioController>.fromOpaque(context).takeUnretainedValue()
                    if GetEventKind(event) == UInt32(kEventHotKeyPressed) {
                        if !controller.hotKeyDown {
                            controller.hotKeyDown = true
                            #if DEBUG
                            NSLog("VI RADIO shortcut dispatch %.1f ms", max(0, GetCurrentEventTime() - GetEventTime(event)) * 1000)
                            #endif
                            controller.invoke()
                        }
                    } else {
                        controller.hotKeyReleased()
                    }
                    return noErr
                }
            }, 2, &events, Unmanaged.passUnretained(self).toOpaque(), &handler)
        }
        shortcutUnavailable = false
        guard enabled else { shortcutStatus = "Global shortcut is off. Open VI radio from View or Themes."; return }
        let result = RegisterEventHotKey(shortcut.keyCode, shortcut.modifiers, EventHotKeyID(signature: 0x56495244, id: 1), GetApplicationEventTarget(), 0, &hotKey)
        shortcutUnavailable = result != noErr
        shortcutStatus = result == noErr ? "No Accessibility or Input Monitoring permission needed." : "This shortcut is unavailable. Choose another, or open VI radio from View or Themes."
    }

    func suspendShortcut() {
        stopWaitingForHeldKeyRelease()
        optionVolumeTap.stop()
        if let hotKey { UnregisterEventHotKey(hotKey); self.hotKey = nil }
        hotKeyDown = false
        configured = nil
    }
    func restoreShortcut() { if let dial { configure(dial) } }

    func keepOpenForProgramSchedule() {
        holdSession = false
        stopWaitingForHeldKeyRelease()
    }

    private func hotKeyReleased() {
        guard holdSession else {
            hotKeyDown = false
            return
        }

        let shortcut = dial?.prefs.viShortcut ?? VIShortcut()
        guard shortcutStillHeld(shortcut) else {
            hotKeyDown = false
            dismiss(commit: false)
            return
        }

        // Carbon reports release when the chord breaks. Keep the session open
        // while its main key or its required modifiers are still held.
        guard heldKeyReleaseTimer == nil else { return }
        let timer = Timer(timeInterval: 0.02, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated {
                guard let self, !self.shortcutStillHeld(shortcut) else { return }
                self.stopWaitingForHeldKeyRelease()
                self.dismiss(commit: false)
            }
        }
        heldKeyReleaseTimer = timer
        RunLoop.main.add(timer, forMode: .common)
    }

    private func shortcutStillHeld(_ shortcut: VIShortcut) -> Bool {
        if CGEventSource.keyState(.combinedSessionState, key: CGKeyCode(shortcut.keyCode)) { return true }
        let required = CGEventFlags(rawValue: UInt64(shortcut.eventModifiers.rawValue))
        return !required.isEmpty && CGEventSource.flagsState(.combinedSessionState).contains(required)
    }

    private func stopWaitingForHeldKeyRelease() {
        guard let heldKeyReleaseTimer else { return }
        heldKeyReleaseTimer.invalidate()
        self.heldKeyReleaseTimer = nil
        hotKeyDown = false
    }

    private func invoke() {
        if dial?.gettingStartedStep == .viRadio, let onTutorialShortcut {
            onTutorialShortcut()
            return
        }
        if visible && !isClosing { dismiss(commit: false); return }
        #if DEBUG
        NSLog("VI RADIO shortcut received")
        #endif
        show(holding: !(dial?.prefs.viToggleMode ?? false), immediate: true)
    }

    func show(holding: Bool = false, waitForShortcut: Bool = false, immediate: Bool = false, guideCompletion: (() -> Void)? = nil) {
        guard let dial else { return }
        if isClosing, let old = panel { finishClosing(old) }
        if visible { dismiss(commit: false); return }
        let mouse = NSEvent.mouseLocation
        guard let screen = NSScreen.screens.first(where: { $0.frame.contains(mouse) }) ?? NSScreen.main else { return }
        if guideCompletion != nil, youtube.miniPlayerVisible { onDemandPlayback.stop() }
        self.guideCompletion = guideCompletion
        guideStep = guideCompletion == nil ? nil : .browse
        awaitingGuideShortcut = guideCompletion != nil && waitForShortcut
        let stationToReopen = onDemandPlayback.activeStationID
        showsWithoutOpeningAnimation = immediate || stationToReopen != nil
        foregroundVisible = false
        stations = dial.carouselStations
        hudPosition = 0
        let onDemandIndex = guideCompletion == nil
            ? onDemandStations.firstIndex { $0.id == stationToReopen } : nil
        let preserveHighlight = guideCompletion == nil && (lastSelectorClose.map {
            ProcessInfo.processInfo.systemUptime - $0 < 30
        } ?? false)
        navigation.open(radioIndex: stations.firstIndex { $0.id == dial.source?.id } ?? 0,
                        onDemandIndex: onDemandIndex, preserveOnDemandHighlight: preserveHighlight)
        holdSession = holding
        scrollNavigation = VIRadioScrollNavigation()
        presentationID += 1
        let opensImmediately = showsWithoutOpeningAnimation
        if opensImmediately { foregroundVisible = true }
        let window = cachedPanel ?? makePanel(for: dial, on: screen)
        cachedPanel = nil
        if window.frame != screen.frame { window.setFrame(screen.frame, display: false) }
        (window.contentView as? VIRadioBackdrop)?.update(
            strength: dial.prefs.viBackgroundStrength ?? VIRadioBackdrop.defaultStrength,
            darkness: dial.prefs.viBackgroundDarkness ?? VIRadioBackdrop.defaultDarkness)
        window.acceptsMouseMovedEvents = dial.prefs.viShowIdleHints == true
        window.ignoresMouseEvents = false
        window.alphaValue = opensImmediately ? 1 : 0
        panel = window
        capsState = NSEvent.modifierFlags.contains(.capsLock)
        let activityEvents: NSEvent.EventTypeMask = [
            .keyDown, .flagsChanged, .scrollWheel, .mouseMoved,
            .leftMouseDown, .rightMouseDown, .otherMouseDown,
            .leftMouseDragged, .rightMouseDragged, .otherMouseDragged
        ]
        monitor = NSEvent.addLocalMonitorForEvents(matching: activityEvents) { [weak self] event in
            guard let self, self.visible,
                  event.window === self.panel || (event.type == .flagsChanged && self.panel?.isKeyWindow == true) else { return event }
            if self.isClosing { return nil }
            if self.awaitingGuideShortcut {
                if event.type == .keyDown {
                    if event.keyCode == 53 { self.dismiss(commit: false) }
                    let binding = self.dial?.prefs.viShortcut ?? VIShortcut()
                    if self.dial?.prefs.viEnabled != false, self.matches(binding, event: event) {
                        self.beginTutorialPractice()
                    }
                    return nil
                }
                return event
            }
            self.activity()
            if event.type == .flagsChanged {
                if event.keyCode == 57 {
                    let state = event.modifierFlags.contains(.capsLock)
                    if state != self.capsState {
                        self.capsState = state
                        if self.matches(self.dial?.prefs.viPreviousKey ?? .previous, event: event) { self.move(-1) }
                        else if self.matches(self.dial?.prefs.viNextKey ?? .next, event: event) { self.move(1) }
                    }
                }
                return event
            }
            if event.type == .scrollWheel {
                if self.programListHovered || self.youtube.contains(event) { return event }
                guard event.momentumPhase.isEmpty else { return nil }
                if event.phase.contains(.began) { self.scrollNavigation = VIRadioScrollNavigation() }
                if !event.phase.intersection([.ended, .cancelled]).isEmpty {
                    self.scrollNavigation = VIRadioScrollNavigation()
                    return nil
                }
                let step = self.scrollNavigation.step(horizontal: event.scrollingDeltaX,
                    vertical: event.scrollingDeltaY, precise: event.hasPreciseScrollingDeltas,
                    inGesture: !event.phase.isEmpty, at: event.timestamp)
                switch step {
                case .category(let offset): self.switchCategory(offset)
                case .station(let offset): self.move(offset)
                case nil: break
                }
                return nil
            }
            guard event.type == .keyDown else { return event }
            if event.modifierFlags.contains(.command) { return event }
            if event.keyCode != 53, self.youtube.hasKeyboardFocus || event.window?.firstResponder is NSTextView { return event }
            let modifiers = VIShortcut.modifiers(from: event)
            let invocationModifiers = self.holdSession ? (self.dial?.prefs.viShortcut ?? VIShortcut()).modifiers : 0
            if event.keyCode == Self.hudPageKey, event.window?.firstResponder is NSTextView { return event }
            if event.keyCode == Self.hudPageKey, modifiers & ~(invocationModifiers | UInt32(shiftKey)) == 0,
               !VIShortcutRecorder.isRecording {
                if !event.isARepeat { self.advanceHUD() }
                return nil
            }
            switch event.keyCode {
            case 126: self.switchCategory(-1); return nil
            case 125: self.switchCategory(1); return nil
            case 123: self.move(-1); return nil
            case 124: self.move(1); return nil
            default: break
            }
            if self.matches(self.dial?.prefs.viPreviousKey ?? .previous, event: event) { self.move(-1); return nil }
            if self.matches(self.dial?.prefs.viNextKey ?? .next, event: event) { self.move(1); return nil }
            switch event.keyCode {
            case 53: self.dismiss(commit: false)
            case 48 where event.modifierFlags.contains(.shift): self.move(-1)
            case 36, 76, 49: self.confirmSelection()
            default: break
            }
            return nil
        }
        window.orderFrontRegardless()
        window.makeKey()
        #if DEBUG
        NSLog("VI RADIO window ordered")
        #endif
        activity()
        DispatchQueue.main.async { [weak self, weak window] in
            guard let self, let window, self.panel === window, !self.isClosing else { return }
            self.foregroundVisible = true
            if onDemandIndex == nil, self.guideStep == nil { self.youtube.prepareWhenIdle() }
            if opensImmediately {
                self.youtube.view?.updateVisibility()
                self.showsWithoutOpeningAnimation = false
            }
            self.warmArtwork()
            self.warmOnDemandArtwork()
            self.startOptionVolumeTap()
            guard !opensImmediately else { return }
            NSAnimationContext.runAnimationGroup { context in
                context.duration = 0.22
                context.timingFunction = CAMediaTimingFunction(name: .easeOut)
                window.animator().alphaValue = 1
            } completionHandler: { [weak self, weak window] in
                Task { @MainActor in
                    guard let self, let window, self.panel === window, !self.isClosing else { return }
                    self.youtube.view?.updateVisibility()
                }
            }
        }
    }

    private func makePanel(for dial: DialState, on screen: NSScreen) -> NSPanel {
        let window = VIRadioPanel(contentRect: screen.frame, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        window.title = "VI radio"
        window.identifier = NSUserInterfaceItemIdentifier("vi-radio-overlay")
        window.level = .popUpMenu
        window.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
        window.backgroundColor = .clear
        window.isOpaque = false
        window.hasShadow = false
        window.hidesOnDeactivate = false
        window.isReleasedWhenClosed = false
        let hosting = NSHostingView(rootView: VIRadioView(controller: self, dial: dial, artwork: artwork,
            onDemandArtwork: onDemandArtwork, onDemandPlayback: onDemandPlayback, youtube: youtube))
        hosting.focusRingType = .none
        window.contentView = VIRadioBackdrop(foreground: hosting, frame: NSRect(origin: .zero, size: screen.frame.size),
            strength: dial.prefs.viBackgroundStrength ?? VIRadioBackdrop.defaultStrength,
            darkness: dial.prefs.viBackgroundDarkness ?? VIRadioBackdrop.defaultDarkness)
        return window
    }

    private func matches(_ binding: VIShortcut, event: NSEvent) -> Bool {
        guard UInt32(event.keyCode) == binding.keyCode else { return false }
        let modifiers = VIShortcut.modifiers(from: event)
        if modifiers == binding.modifiers { return true }
        // Allow local navigation while the global invocation modifiers remain held.
        let invocation = (dial?.prefs.viShortcut ?? VIShortcut()).modifiers
        return holdSession && (modifiers & ~invocation) == (binding.modifiers & ~invocation)
    }
    func activity() {
        guard dial?.prefs.viShowIdleHints == true, visible, guideStep == nil else { return }
        let idleDelay: TimeInterval = 5
        if hintsVisible { hintsVisible = false }
        if let hintTimer {
            hintTimer.fireDate = Date().addingTimeInterval(idleDelay)
            return
        }
        let timer = Timer(timeInterval: idleDelay, repeats: false) { [weak self] _ in
            MainActor.assumeIsolated {
                guard let self else { return }
                self.hintTimer = nil
                if self.visible, self.dial?.prefs.viShowIdleHints == true { self.hintsVisible = true }
            }
        }
        hintTimer = timer
        RunLoop.main.add(timer, forMode: .common)
    }

    private func clearIdleHints() {
        hintTimer?.invalidate()
        hintTimer = nil
        if hintsVisible { hintsVisible = false }
    }

    func beginTutorialPractice() {
        awaitingGuideShortcut = false
        startOptionVolumeTap()
    }

    private func startOptionVolumeTap() {
        guard visible, foregroundVisible, !isClosing, !awaitingGuideShortcut,
              dial?.prefs.viEnabled != false else { return }
        volumeTapFailure = nil
        optionVolumeTap.start { [weak self] failure in self?.volumeTapFailure = failure }
    }
    var keyHints: String {
        let previous = dial?.prefs.viPreviousKey ?? .previous
        let next = dial?.prefs.viNextKey ?? .next
        let confirm = category == .vehicle ? "" : "SPACE / RETURN  PLAY     •     "
        return "↑ ↓  CATEGORY     •     ← / \(previous.label.uppercased())  PREVIOUS     •     → / \(next.label.uppercased())  NEXT     •     \(confirm)ESC  CLOSE"
    }
    func switchCategory(_ offset: Int) {
        if let next = category.neighbor(offset) { selectCategory(next) }
    }
    func selectCategory(_ category: VIRadioCategory) {
        guard !isClosing, category != self.category else { return }
        cancelPendingOnDemandSelection()
        let returnsFromOnDemand = self.category == .onDemand && category == .radio
            && guideStep == nil && onDemandPlayback.activeStationID != nil
        let highlightedRadio = returnsFromOnDemand
            ? navigation[.radio].index(count: stations.count).map { stations[$0] }
            : nil
        let switchesFromPlayingRadio = self.category == .radio && category == .onDemand
            && dial?.source?.isRadio == true && dial?.playback == .playing && onDemandPlayback.activeStationID == nil
        activity()
        if highlightedRadio == nil, self.category == .onDemand,
           onDemandPlayback.activeStationID != nil, onDemandPlayback.wantsToPlay {
            youtube.showMiniPlayer(on: panel?.screen)
        }
        if category == .onDemand {
            let active = onDemandPlayback.activeStationID.flatMap { id in
                onDemandStations.firstIndex { $0.id == id }
            }
            let playable = onDemandStations.indices.filter { index in
                onDemandStations[index].sources.contains { $0.type == .youtube }
            }
            navigation.enterOnDemand(activeIndex: active, playableIndices: playable, stationCount: onDemandStations.count)
            warmOnDemandArtwork()
        } else {
            navigation.category = category
        }
        if let highlightedRadio {
            play(highlightedRadio)
        } else if switchesFromPlayingRadio, let station = selectedOnDemandStation {
            startOnDemand(station)
        }
    }
    func move(_ amount: Int, deferOnDemand: Bool = true) {
        let category = category
        let count = itemCount(in: category)
        guard let previousIndex = navigation[category].index(count: count) else { return }
        activity()
        navigation[category].move(amount)
        let index = navigation[category].index(count: count) ?? previousIndex
        if category == .radio { warmArtwork() }
        else { warmOnDemandArtwork() }
        if let guideStep {
            if category == .radio, guideStep == .browse, amount != 0 { self.guideStep = .confirm }
            return
        }
        if index != previousIndex {
            if category == .onDemand, deferOnDemand { scheduleOnDemandSelection() }
            if category == .radio, dial?.prefs.viImmediatePlayback ?? true { play(stations[index]) }
            let favorite = category == .radio && dial?.prefs.favorites.contains(where: { $0.id == stations[index].id }) == true
            StationHaptics.selection(favorite: false)
            dial?.audio.playSelectionTone(favorite: favorite)
        }
    }
    private func warmArtwork() {
        guard let dial else { return }
        let items = visible ? stations : dial.carouselStations
        let center = visible ? navigation[.radio].index(count: items.count) ?? 0
            : items.firstIndex { $0.id == dial.source?.id } ?? 0
        artwork.prefetch(priorityArtwork(count: items.count, center: center) { items[$0].stationArtwork })
    }
    private func warmOnDemandArtwork() {
        let count = onDemandLogos.count
        let center = navigation[.onDemand].index(count: count) ?? 0
        onDemandArtwork.prefetch(priorityArtwork(count: count, center: center) { onDemandLogos[$0] })
    }
    private func priorityArtwork(count: Int, center: Int, url: (Int) -> URL?) -> [URL] {
        guard count > 0 else { return [] }
        var urls: [URL] = []
        var seen = Set<URL>()
        for distance in 0...count / 2 {
            for offset in distance == 0 ? [0] : [-distance, distance] {
                let index = (center + offset + count) % count
                if let url = url(index), seen.insert(url).inserted { urls.append(url) }
            }
        }
        return urls
    }
    func click(_ index: Int, in category: VIRadioCategory) {
        guard category == self.category,
              let distance = navigation[category].distance(to: index, count: itemCount(in: category)) else { return }
        let step = guideStep
        move(distance, deferOnDemand: false)
        if category == .radio, step == .browse { return }
        confirmSelection()
    }
    private func confirmSelection() {
        switch category {
        case .vehicle:
            break
        case .radio:
            dismiss(commit: true)
        case .onDemand:
            cancelPendingOnDemandSelection()
            guard let station = selectedOnDemandStation else { return }
            if onDemandPlayback.activeStationID == station.id, !onDemandPlayback.wantsToPlay {
                onDemandSelected.send(())
                youtube.send(.play)
            } else {
                startOnDemand(station)
            }
        }
    }

    private func scheduleOnDemandSelection() {
        cancelPendingOnDemandSelection()
        pendingOnDemandSelection = Task { [weak self] in
            // Delay the playback request itself so intermediate stations never open connections.
            do { try await Task.sleep(for: .milliseconds(140)) } catch { return }
            guard !Task.isCancelled, let self else { return }
            applyPendingOnDemandSelection()
        }
    }

    private func cancelPendingOnDemandSelection() {
        pendingOnDemandSelection?.cancel()
        pendingOnDemandSelection = nil
    }

    private func applyPendingOnDemandSelection() {
        guard pendingOnDemandSelection != nil else { return }
        cancelPendingOnDemandSelection()
        updateOnDemandSelection()
    }

    private func updateOnDemandSelection() {
        guard guideStep == nil else { return }
        if let station = selectedOnDemandStation, station.sources.contains(where: { $0.type == .youtube }) {
            startOnDemand(station)
        } else {
            onDemandPlayback.stop()
        }
    }

    var activeOnDemandStation: GTARadioStation? {
        guard let id = onDemandPlayback.activeStationID else { return nil }
        return onDemandStations.first { $0.id == id }
    }

    func onDemandArtworkURL(for station: GTARadioStation) -> URL? {
        onDemandCatalog?.logoURL(for: station)
    }

    func stepOnDemand(_ offset: Int) {
        let stations = onDemandStations
        guard let id = onDemandPlayback.activeStationID,
              let current = stations.firstIndex(where: { $0.id == id }) else { return }
        var cursor = VIRadioCursor(position: current)
        for _ in stations {
            cursor.move(offset)
            guard let index = cursor.index(count: stations.count), index != current else { return }
            let station = stations[index]
            guard station.sources.contains(where: { $0.type == .youtube }) else { continue }
            navigation[.onDemand] = cursor
            startOnDemand(station)
            return
        }
    }

    func toggleOnDemandPlayback() {
        if onDemandPlayback.wantsToPlay { onDemandPlayback.pause() }
        else { youtube.send(.play) }
    }

    fileprivate func retryOnDemand(_ station: GTARadioStation) {
        guard selectedOnDemandStation?.id == station.id, onDemandPlayback.failure?.stationID == station.id else { return }
        startOnDemand(station)
    }

    private func startOnDemand(_ station: GTARadioStation) {
        guard guideStep == nil else { return }
        cancelPendingOnDemandSelection()
        if station.sources.contains(where: { $0.type == .youtube }) { onDemandSelected.send(()) }
        switch onDemandPlayback.state {
        case .starting(let id) where id == station.id, .playing(let id) where id == station.id:
            return
        default:
            break
        }
        let playbackScreen = panel?.screen ?? NSScreen.main
        onDemandPlayback.requestPlayback(for: station) { [weak self] in
            guard let dial = self?.dial, dial.playback == .playing || dial.playback == .connecting else { return }
            dial.togglePlayback()
        }
        guard onDemandPlayback.activeStationID == station.id else { return }
        dial?.cancelLiveReconnectForOnDemand()
        youtube.selectEdgeStation(station.id, logo: onDemandArtworkURL(for: station))
        if !visible || category != .onDemand {
            youtube.showMiniPlayer(on: playbackScreen)
        }
    }

    func turnOff() {
        cancelPendingOnDemandSelection()
        if guideStep == nil {
            onDemandPlayback.stop()
            if let dial, dial.playback == .playing || dial.playback == .connecting { dial.togglePlayback() }
            dial?.markVehicleRadioTurnedOff()
        }
        dismiss(commit: false)
    }

    func dismiss(commit: Bool, animated: Bool = true) {
        guard !isClosing else {
            if !animated, let window = panel { finishClosing(window) }
            return
        }
        if commit, let guideStep {
            if guideStep == .confirm { self.guideStep = .close }
            return
        }
        // Releasing the shortcut can close the selector before the last step settles.
        if !commit, animated, panel != nil { applyPendingOnDemandSelection() }
        else { cancelPendingOnDemandSelection() }
        stopWaitingForHeldKeyRelease()
        optionVolumeTap.stop()
        let selected = navigation[.radio].index(count: stations.count).map { stations[$0] }
        holdSession = false
        clearIdleHints()
        if !commit, panel != nil, guideStep == nil, onDemandPlayback.wantsToPlay {
            youtube.showMiniPlayer(on: panel?.screen)
        } else if commit {
            onDemandPlayback.stop()
        } else if !youtube.miniPlayerVisible {
            onDemandPlayback.pause()
        }
        foregroundVisible = false
        youtube.cancelPreparation()
        if let window = panel {
            if guideStep == nil { lastSelectorClose = ProcessInfo.processInfo.systemUptime }
            isClosing = true
            // Release mouse input immediately; keyboard events are swallowed only during the fade.
            window.ignoresMouseEvents = true
            if animated {
                let closingPresentation = presentationID
                NSAnimationContext.runAnimationGroup { context in
                    context.duration = 0.22
                    context.timingFunction = CAMediaTimingFunction(name: .easeIn)
                    window.animator().alphaValue = 0
                } completionHandler: { [weak self, weak window] in
                    Task { @MainActor in
                        guard let self, let window, self.panel === window, self.isClosing,
                              self.presentationID == closingPresentation else { return }
                        self.finishClosing(window)
                    }
                }
            } else { finishClosing(window) }
        }
        if commit, let selected { play(selected) }
    }

    private func finishClosing(_ window: NSPanel) {
        guard panel === window else { return }
        stopWaitingForHeldKeyRelease()
        optionVolumeTap.stop()
        if let monitor { NSEvent.removeMonitor(monitor); self.monitor = nil }
        window.orderOut(nil)
        cachedPanel = window
        panel = nil
        isClosing = false
        guideStep = nil
        awaitingGuideShortcut = false
        let onGuideClose = guideCompletion
        guideCompletion = nil
        onGuideClose?()
    }
    private func play(_ selected: Source) {
        guard let dial else { return }
        onDemandPlayback.stop()
        if selected.id != dial.source?.id { dial.tune(selected, tuningEffect: false) }
        else if dial.playback == .paused || dial.playback == .stopped { dial.togglePlayback() }
    }
    func stopOnDemand() {
        cancelPendingOnDemandSelection()
        onDemandPlayback.stop()
    }

    func shutdown() {
        stopOnDemand()
        guideCompletion = nil
        dismiss(commit: false, animated: false)
        cachedPanel?.close()
        cachedPanel = nil
        if let hotKey { UnregisterEventHotKey(hotKey); self.hotKey = nil }
        if let handler { RemoveEventHandler(handler); self.handler = nil }
        configured = nil
        libraryObserver?.cancel()
        libraryObserver = nil
        edgePlaybackObserver?.cancel()
        edgePlaybackObserver = nil
        dial = nil
    }
}

private struct VIRadioView: View {
    @ObservedObject var controller: VIRadioController
    @ObservedObject var dial: DialState
    @ObservedObject var artwork: CoverFlowArtwork
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    private let guideAccent = Color(rgb: 0xF5BD76)
    @ObservedObject var onDemandArtwork: CoverFlowArtwork
    @ObservedObject var onDemandPlayback: GTARadioPlaybackManager
    let youtube: GTARadioYouTubePlayer
    private var categoryAnimation: Animation? { reduceMotion ? nil : .easeInOut(duration: 0.25) }
    private var stationAnimation: Animation? { reduceMotion ? nil : .easeInOut(duration: 0.27) }

    var body: some View {
        GeometryReader { geometry in
            let sideWidth: CGFloat = 180
            let sideSpacing: CGFloat = 13
            let cardSpacing: CGFloat = 15
            let availableCardWidth = geometry.size.width - 2 * (sideWidth + sideSpacing) - 4 * cardSpacing
            let size = min(140, max(42, availableCardWidth / 5))
            let rowHeight = max(32, size * 0.35)
            let topHeight = max(size + 10, rowHeight * 3)
            let topInset = max(38, geometry.size.height * 0.055)
            let carouselWidth = 5 * size + 4 * cardSpacing

            ZStack(alignment: .top) {
                Color.clear.ignoresSafeArea().contentShape(Rectangle())
                    .onTapGesture { controller.dismiss(commit: false) }
                if controller.awaitingGuideShortcut {
                    shortcutPrompt
                        .opacity(controller.foregroundVisible ? 1 : 0)
                } else {
                    VStack(spacing: 18) {
                        VICategoryPages(selection: CGFloat(controller.category.rawValue)) {
                            ForEach(VIRadioCategory.allCases) { category in
                                categoryPage(category, size: size, cardSpacing: cardSpacing,
                                             width: carouselWidth, topHeight: topHeight)
                                    .allowsHitTesting(controller.category == category)
                                    .accessibilityHidden(controller.category != category)
                            }
                        }
                        .clipped()
                        .animation(controller.showsWithoutOpeningAnimation ? nil : categoryAnimation,
                                   value: controller.category)
                        .overlay(alignment: .top) {
                            categoryControls(sideWidth: sideWidth, sideSpacing: sideSpacing,
                                             carouselWidth: carouselWidth, rowHeight: rowHeight)
                                .frame(height: topHeight)
                        }

                        if let guideStep = controller.guideStep {
                            guide(guideStep)
                        } else {
                            Text(controller.keyHints)
                                .font(.custom("BarlowCondensed-SemiBold", size: 14))
                                .foregroundStyle(.white.opacity(0.55))
                                .multilineTextAlignment(.center).padding(.horizontal, 30)
                                .opacity(controller.hintsVisible ? 1 : 0)
                                .accessibilityHidden(!controller.hintsVisible)
                                .animation(reduceMotion ? nil : .easeOut(duration: 0.2), value: controller.hintsVisible)
                        }
                    }
                    .padding(.top, topInset)
                    .frame(maxWidth: .infinity)
                    .opacity(controller.foregroundVisible ? 1 : 0)
                    .scaleEffect(reduceMotion || controller.foregroundVisible ? 1 : 0.985, anchor: .top)
                    .animation(reduceMotion || controller.showsWithoutOpeningAnimation ? nil : .easeOut(duration: 0.22),
                               value: controller.foregroundVisible)
                }
            }
            .overlay(alignment: .bottomLeading) {
                if controller.showsYouTubePlayer {
                    GTARadioYouTubeView(player: youtube, size: youtube.overlayVideoSize)
                        .id(controller.presentationID)
                        .clipShape(.rect(cornerRadius: 26, style: .continuous))
                        .opacity(GTARadioYouTubePlayer.defaultOverlayOpacity)
                        .allowsHitTesting(false)
                        .padding(.leading, geometry.size.width * 0.017)
                        .padding(.bottom, geometry.size.height * 0.027)
                }
            }
            .overlay(alignment: .bottomTrailing) {
                if controller.foregroundVisible, !controller.awaitingGuideShortcut {
                    GTAVehicleHUD(dial: dial, onDemand: onDemandPlayback, position: controller.hudPosition,
                                  advance: controller.advanceHUD, select: controller.selectHUDPage,
                                  width: geometry.size.width * 0.225)
                        .padding(.trailing, geometry.size.width * 0.017)
                        .padding(.bottom, geometry.size.height * 0.027)
                }
            }
            .overlay {
                if controller.foregroundVisible, controller.guideStep == nil,
                   let station = controller.selectedOnDemandStation {
                    OnDemandProgramSidebar(station: station, player: youtube,
                                           width: min(310, geometry.size.width * 0.45),
                                           height: max(0, geometry.size.height - 2 * (topInset + topHeight)),
                                           onOpen: controller.keepOpenForProgramSchedule,
                                           onListHover: { controller.programListHovered = $0 })
                        .id(station.id)
                }
            }
            .foregroundStyle(.white).buttonStyle(VIPlainButtonStyle())
            .focusEffectDisabled()
        }
    }

    private func categoryControls(sideWidth: CGFloat, sideSpacing: CGFloat,
                                  carouselWidth: CGFloat, rowHeight: CGFloat) -> some View {
        HStack(spacing: sideSpacing) {
            HStack(spacing: 12) {
                categoryRail(rowHeight: rowHeight)
                stationArrow(-1)
            }
            .frame(width: sideWidth, alignment: .trailing)

            Color.clear.frame(width: carouselWidth).allowsHitTesting(false)

            HStack(spacing: 12) {
                stationArrow(1)
                turnOffButton
            }
            .frame(width: sideWidth, alignment: .leading)
        }
        .frame(maxWidth: .infinity)
    }

    private func stationArrow(_ direction: Int) -> some View {
        let isPrevious = direction < 0
        return Button { controller.move(direction) } label: {
            Image(systemName: isPrevious ? "chevron.left" : "chevron.right")
                .font(.system(size: 16, weight: .semibold))
                .viOutlined(width: 0.85)
        }
        .focusable(false).focusEffectDisabled()
        .accessibilityLabel(isPrevious ? "Previous station" : "Next station")
        .disabled(controller.itemCount(in: controller.category) == 0)
        .overlay { guideHighlight(.browse) }
    }

    private var turnOffButton: some View {
        Button { controller.turnOff() } label: {
            HStack(spacing: 6) {
                Circle()
                    .fill(.white)
                    .overlay { Circle().strokeBorder(.black, lineWidth: 1.75) }
                    .overlay {
                        Image(systemName: "xmark")
                            .font(.system(size: 11, weight: .black))
                            .foregroundStyle(.black)
                    }
                    .frame(width: 25, height: 25)
                    .accessibilityHidden(true)
                Text("TURN OFF").viOutlined()
            }.fixedSize()
        }
        .font(.custom("BarlowCondensed-SemiBold", size: 19))
        .focusable(false).focusEffectDisabled()
        .overlay { guideHighlight(.close) }
    }

    private func categoryPage(_ category: VIRadioCategory, size: CGFloat, cardSpacing: CGFloat,
                              width: CGFloat, topHeight: CGFloat) -> some View {
        let cursor = controller.navigation[category]
        let count = controller.itemCount(in: category)
        return VStack(spacing: 18) {
            carousel(category, cursor: cursor, count: count, size: size, spacing: cardSpacing)
                .frame(width: width, height: size + 10)
                .clipped()
                .contentShape(Rectangle())
                .frame(height: topHeight)

            if let index = cursor.index(count: count) {
                stationPosition(index: index, count: count)
                if category == .radio {
                    radioStationDetails(controller.stations[index])
                } else {
                    let station = controller.onDemandStations[index]
                    VIRadioOnDemandDetails(station: station, failure: onDemandPlayback.failure,
                        starting: onDemandPlayback.state == .starting(stationID: station.id) && onDemandPlayback.wantsToPlay,
                        active: onDemandPlayback.activeStationID == station.id,
                        youtube: youtube, retry: { controller.retryOnDemand(station) })
                }
            } else {
                Text(emptyMessage(in: category))
                    .font(.custom("BarlowCondensed-SemiBold", size: 26))
                    .viOutlined()
            }
        }
        .frame(maxWidth: .infinity)
    }

    private func emptyMessage(in category: VIRadioCategory) -> String {
        switch category {
        case .vehicle: "NO VEHICLE ITEMS"
        case .radio: "ADD A STATION TO GET STARTED"
        case .onDemand: "STATION CATALOG UNAVAILABLE"
        }
    }

    private func carousel(_ category: VIRadioCategory, cursor: VIRadioCursor,
                      count: Int, size: CGFloat, spacing: CGFloat) -> some View {
        let step = size + spacing
        return VIRadioStationStrip(position: CGFloat(cursor.position), count: count, step: step) { index, position in
            let card = stationCard(in: category, at: index)
            let selected = position == cursor.position
            VILogo(id: card.id, title: card.title, image: card.image, usesLiveStyle: category == .radio)
                .frame(width: size, height: size)
                .overlay {
                    Rectangle().stroke(.white.opacity(selected ? 1 : 0.12), lineWidth: selected ? 3 : 1)
                }
                .overlay {
                    if selected, category == .radio, controller.guideStep == .confirm {
                        Rectangle().strokeBorder(guideAccent, lineWidth: 4).allowsHitTesting(false)
                    }
                }
                .scaleEffect(selected ? 1.055 : 0.97)
                .onTapGesture { controller.click(index, in: category) }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(card.title)
                .accessibilityAddTraits(selected ? [.isButton, .isSelected] : .isButton)
                .accessibilityAction { controller.click(index, in: category) }
        }
        .animation(stationAnimation, value: cursor.position)
    }

    private func stationCard(in category: VIRadioCategory, at index: Int) ->
        (id: String, title: String, image: CGImage?) {
        if category == .radio {
            let station = controller.stations[index]
            let logo = station.isSelfRadio ? Source.selfRadio.stationArtwork : station.stationArtwork
            return (station.id, station.title, artwork.image(for: logo))
        }
        let station = controller.onDemandStations[index]
        return (station.id, station.name, onDemandArtwork.image(for: controller.onDemandLogos[index]))
    }

    private func stationPosition(index: Int, count: Int) -> some View {
        HStack(spacing: 8) {
            keycap(dial.prefs.viPreviousKey ?? .previous)
                .frame(maxWidth: .infinity, alignment: .trailing)
            GeometryReader { bar in
                Rectangle().fill(.white.opacity(0.24))
                Rectangle().fill(.white).frame(width: 12)
                    .overlay { Rectangle().stroke(.black, lineWidth: 0.9) }
                    .offset(x: (bar.size.width - 12) * CGFloat(index) / CGFloat(max(1, count - 1)))
                    .animation(stationAnimation, value: index)
            }
            .frame(width: 220, height: 4)
            keycap(dial.prefs.viNextKey ?? .next)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityLabel("Station \(index + 1) of \(count)")
    }

    private func stationTitle(_ title: String) -> some View {
        Text(title).font(.custom("BarlowCondensed-SemiBold", size: 30).weight(.bold))
            .viOutlined(width: 1.8)
    }

    private func radioStationDetails(_ selected: Source) -> some View {
        VStack(spacing: 3) {
            stationTitle(selected.title.uppercased())
                .overlay(alignment: .leading) {
                    if dial.prefs.favorites.contains(where: { $0.id == selected.id }) {
                        Image(systemName: "star.fill")
                            .font(.system(size: 18, weight: .semibold))
                            .foregroundStyle(Color(rgb: 0xF7C76A))
                            .frame(width: 18)
                            .offset(x: -28)
                            .accessibilityLabel("Favorite station")
                    }
                }
                .overlay(alignment: .trailing) {
                    if selected.id == dial.source?.id, dial.playback == .connecting {
                        VIStationLoadingIndicator()
                    }
                }
            let detail = selected.isSelfRadio ? dial.selfRadio.displayDetail
                : selected.id == dial.source?.id ? dial.track : ""
            if !detail.isEmpty {
                let song = TrackDisplayInfo.parse(detail,
                    matchedTitle: selected.isSelfRadio ? dial.selfRadio.track?.title : dial.matchedSong?.title,
                    matchedArtist: selected.isSelfRadio ? dial.selfRadio.track?.artist : dial.matchedSong?.artist)
                trackDetails(title: song.title, artist: song.artist)
            } else if !selected.isSelfRadio {
                Text("LIVE RADIO")
                    .font(.custom("BarlowCondensed-SemiBold", size: 21))
                    .viOutlined(foreground: .white.opacity(0.85))
            }
            if selected.isSelfRadio, !dial.selfRadio.active || dial.selfRadio.muted || detail.isEmpty {
                let status = dial.selfRadio.active ? dial.selfRadio.displayStatus : "Not Playing"
                Text(status.uppercased())
                    .font(.custom("BarlowCondensed-SemiBold", size: detail.isEmpty ? 21 : 14))
                    .viOutlined(foreground: .white.opacity(0.85))
            }
        }.lineLimit(2).multilineTextAlignment(.center).frame(maxWidth: 650)
    }

    private func categoryRail(rowHeight: CGFloat) -> some View {
        let markerWidth: CGFloat = 36
        let borderWidth: CGFloat = 2.25
        let endpoint = Circle()
            .fill(.white)
            .overlay { Circle().strokeBorder(.black.opacity(0.55), lineWidth: borderWidth) }
            .frame(width: 18, height: 18)
        let arrow = Image(systemName: "triangle.fill")
            .font(.system(size: 6, weight: .semibold))

        return VStack(alignment: .trailing, spacing: 0) {
            ForEach(VIRadioCategory.allCases) { category in
                Button { controller.selectCategory(category) } label: {
                    Text(category.title)
                        .font(.custom("BarlowCondensed-SemiBold", size: 25))
                        .viOutlined(width: viTitleOutlineWidth)
                        .frame(height: rowHeight)
                        .contentShape(Rectangle())
                }
                .accessibilityAddTraits(controller.category == category ? .isSelected : [])
            }
        }
        .padding(.trailing, markerWidth + 10)
        .background(alignment: .trailing) {
            ZStack {
                Capsule()
                    .fill(.white.opacity(0.65))
                    .frame(width: 4, height: rowHeight * 2)
                VStack(spacing: 0) {
                    ForEach(VIRadioCategory.allCases) { _ in
                        endpoint.frame(height: rowHeight)
                    }
                }
                Circle()
                    .fill(.white)
                    .overlay { Circle().strokeBorder(.black, lineWidth: borderWidth) }
                    .overlay {
                        VStack(spacing: -2.5) {
                            arrow
                            Text("R").font(.system(size: 17, weight: .heavy))
                            arrow.rotationEffect(.degrees(180))
                        }
                        .foregroundStyle(.black)
                    }
                    .frame(width: markerWidth, height: markerWidth)
                    .offset(y: CGFloat(controller.category.rawValue - VIRadioCategory.radio.rawValue) * rowHeight)
                    .animation(categoryAnimation, value: controller.category)
            }
            .frame(width: markerWidth)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
        .fixedSize()
    }

    private var shortcutPrompt: some View {
        let binding = dial.prefs.viShortcut ?? VIShortcut()
        let hasShortcut = dial.prefs.viEnabled != false
        let key = binding.sameKey(as: VIShortcut()) ? "⌥ Q" : binding.label
        return VStack(spacing: 14) {
            Text(hasShortcut ? key : "VI Radio")
                .font(.system(size: 78, weight: .semibold, design: .rounded))
                .accessibilityLabel(hasShortcut && binding.sameKey(as: VIShortcut()) ? "Option Q" : key)
            Text(hasShortcut ? "Press to open VI Radio" : "Open VI Radio to continue")
                .font(.system(size: 23, weight: .medium))
            HStack(spacing: 18) {
                Button("Skip practice") { controller.dismiss(commit: false) }
                    .foregroundStyle(.white.opacity(0.72))
                Button("Open VI Radio") { controller.beginTutorialPractice() }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 7)
                    .background(.white.opacity(0.14), in: Capsule())
            }
            .padding(.top, 8)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(.black.opacity(0.64))
    }

    @ViewBuilder private func guideHighlight(_ step: VIRadioGuideStep) -> some View {
        if controller.guideStep == step {
            Capsule().strokeBorder(guideAccent, lineWidth: 1.5)
                .padding(-6)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
    }

    private func guide(_ step: VIRadioGuideStep) -> some View {
        VStack(spacing: 6) {
            Text("3/4 · VI Radio · Practice \(step.rawValue)/3")
                .font(.caption.weight(.semibold))
                .foregroundStyle(guideAccent)
            Text(step.title)
                .font(.headline)
                .accessibilityAddTraits(.isHeader)
            Text(step.instruction)
                .font(.subheadline)
                .foregroundStyle(.white.opacity(0.84))
                .multilineTextAlignment(.center)
            if step == .browse {
                let shortcut = (dial.prefs.viShortcut ?? VIShortcut()).label
                Text(dial.prefs.viEnabled == false
                     ? "Open it again from the View menu."
                     : "\(dial.prefs.viToggleMode == true ? "Press" : "Hold") \(shortcut) to open VI Radio anytime.")
                    .font(.caption)
                    .foregroundStyle(.white.opacity(0.76))
            }
            Button("Exit Practice") { controller.dismiss(commit: false) }
                .font(.caption)
                .padding(.horizontal, 9)
                .padding(.vertical, 5)
                .background(.white.opacity(0.12), in: Capsule())
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 12)
        .background(.black.opacity(0.88), in: .rect(cornerRadius: 12))
        .overlay { RoundedRectangle(cornerRadius: 12).strokeBorder(guideAccent.opacity(0.55)) }
    }

    private func keycap(_ shortcut: VIShortcut) -> some View {
        Group {
            if shortcut.sameKey(as: .next) {
                Path { path in
                    path.move(to: CGPoint(x: 1, y: 5))
                    path.addLine(to: CGPoint(x: 11, y: 5))
                    path.move(to: CGPoint(x: 7, y: 1))
                    path.addLine(to: CGPoint(x: 11, y: 5))
                    path.addLine(to: CGPoint(x: 7, y: 9))
                    path.move(to: CGPoint(x: 12, y: 1))
                    path.addLine(to: CGPoint(x: 12, y: 9))
                }
                .stroke(.black, style: StrokeStyle(lineWidth: 1.55, lineCap: .round, lineJoin: .round))
                .frame(width: 13, height: 10)
            } else {
                Text(shortcut.label)
                    .font(.system(size: 10, weight: .bold))
            }
        }
            .foregroundStyle(.black)
            .padding(.horizontal, 6)
            .frame(minWidth: 22, minHeight: 16)
            .background(.white, in: Capsule())
            .overlay { Capsule().strokeBorder(.black, lineWidth: 1.5) }
            .accessibilityHidden(true)
    }
}

// Keep all three pages mounted so a rapid reversal can continue from the current offset.
private struct VICategoryPages: Layout {
    var selection: CGFloat

    var animatableData: CGFloat {
        get { selection }
        set { selection = newValue }
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let pageProposal = ProposedViewSize(width: proposal.width, height: nil)
        let sizes = subviews.map { $0.sizeThatFits(pageProposal) }
        return CGSize(width: proposal.width ?? sizes.map(\.width).max() ?? 0,
                      height: sizes.map(\.height).max() ?? 0)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let pageProposal = ProposedViewSize(width: bounds.width, height: nil)
        for (index, subview) in subviews.enumerated() {
            let offset = (CGFloat(index) - selection) * bounds.height
            subview.place(at: CGPoint(x: bounds.minX, y: bounds.minY + offset), anchor: .topLeading,
                          proposal: pageProposal)
        }
    }
}

private let viTitleOutlineWidth: CGFloat = 1.25

extension View {
    func viOutlined(width: CGFloat = 1.55, foreground: Color = .white) -> some View {
        self.foregroundStyle(foreground)
            .background {
                ZStack {
                    ForEach(0..<8) { direction in
                        let angle = CGFloat(direction) * .pi / 4
                        self.foregroundStyle(.black)
                            .offset(x: width * cos(angle), y: width * sin(angle))
                    }
                }
                .accessibilityHidden(true)
                .allowsHitTesting(false)
            }
    }
}

private struct VIRadioStationStrip<Card: View>: View, Animatable {
    var position: CGFloat
    let count: Int
    let step: CGFloat
    @ViewBuilder let card: (Int, Int) -> Card

    var animatableData: CGFloat {
        get { position }
        set { position = newValue }
    }

    var body: some View {
        let center = Int(position.rounded())
        let cursor = VIRadioCursor(position: center)
        ZStack {
            ForEach((center - 4)...(center + 4), id: \.self) { slot in
                if let index = cursor.index(count: count, offset: slot - center) {
                    card(index, slot)
                        .offset(x: (CGFloat(slot) - position) * step)
                        .transition(.identity)
                }
            }
        }
    }
}

private struct VILogo: View {
    let id: String
    let title: String
    let image: CGImage?
    let usesLiveStyle: Bool
    private var placeholderColor: Color {
        let hash = id.utf8.reduce(UInt64(5381)) { ($0 &* 33) &+ UInt64($1) }
        return Color(hue: Double(hash % 360) / 360, saturation: 0.28, brightness: 0.23)
    }
    var body: some View {
        ZStack {
            if let image {
                if usesLiveStyle {
                    StationArtworkBacking(edges: StationArtworkEdgeColors.forLandscapeImage(image))
                }
                Image(decorative: image, scale: 1)
                    .allowedDynamicRange(.standard)
                    .resizable()
                    .scaledToFit()
            } else {
                placeholderColor
                Text(usesLiveStyle ? title.uppercased() : title)
                    .font(.custom("BarlowCondensed-SemiBold", size: 23))
                    .multilineTextAlignment(.center)
                    .minimumScaleFactor(usesLiveStyle ? 1 : 0.55)
                    .padding(10)
            }
        }
        .clipped()
    }
}

struct VIShortcutRecorder: NSViewRepresentable {
    @Binding var shortcut: VIShortcut
    var navigation = false
    var applicationShortcut = false
    @MainActor static var isRecording = false
    func makeNSView(context: Context) -> Recorder {
        let view = Recorder(); view.navigation = navigation; view.applicationShortcut = applicationShortcut; view.value = shortcut
        view.change = { shortcut = $0 }; return view
    }
    func updateNSView(_ view: Recorder, context: Context) {
        view.value = shortcut
        if !view.recording { view.title = shortcut.label }
        view.navigation = navigation
        view.applicationShortcut = applicationShortcut
        view.change = { shortcut = $0 }
    }
    final class Recorder: NSButton {
        var change: ((VIShortcut) -> Void)?
        var navigation = false
        var applicationShortcut = false
        var value = VIShortcut()
        var recording = false
        private var capsState = false
        override var acceptsFirstResponder: Bool { true }
        override init(frame: NSRect) { super.init(frame: frame); bezelStyle = .rounded; target = self; action = #selector(begin) }
        required init?(coder: NSCoder) { fatalError() }
        @objc private func begin() {
            VIRadioController.shared.suspendShortcut()
            recording = true; VIShortcutRecorder.isRecording = true
            capsState = NSEvent.modifierFlags.contains(.capsLock)
            title = navigation ? "Press a key…" : "Press a shortcut…"; window?.makeFirstResponder(self)
        }
        private func finish(_ key: VIShortcut? = nil) {
            recording = false; VIShortcutRecorder.isRecording = false
            if let key { change?(key) }
            title = (key ?? value).label
            VIRadioController.shared.restoreShortcut()
        }
        override func resignFirstResponder() -> Bool {
            if recording { finish() }
            return super.resignFirstResponder()
        }
        override func flagsChanged(with event: NSEvent) {
            guard recording, navigation, event.keyCode == 57 else { super.flagsChanged(with: event); return }
            let state = event.modifierFlags.contains(.capsLock)
            if state != capsState { finish(.capsLock) }
        }
        override func keyDown(with event: NSEvent) {
            guard recording else { super.keyDown(with: event); return }
            if event.keyCode == 53 { finish(); return }
            let flags = event.modifierFlags.intersection([.command, .option, .control, .shift])
            let modifiers = VIShortcut.modifiers(from: event)
            let chars = event.charactersIgnoringModifiers ?? ""
            let isCharacter = chars.count == 1 && chars.unicodeScalars.allSatisfy { CharacterSet.alphanumerics.contains($0) }
            if applicationShortcut {
                guard isCharacter || [36, 48, 49, 50, 47, 123, 124, 125, 126].contains(event.keyCode) else { NSSound.beep(); return }
            } else if navigation {
                // Fixed confirmation, cancellation and arrow keys remain available.
                guard isCharacter || [48, 50].contains(event.keyCode),
                      ![36, 49, 76].contains(event.keyCode) else { NSSound.beep(); return }
            } else {
                guard !flags.intersection([.command, .option, .control]).isEmpty, isCharacter,
                      !(flags.contains(.command) && flags.intersection([.option, .control]).isEmpty) else { NSSound.beep(); return }
            }
            let names: [UInt16: String] = [36: "Return", 48: "Tab", 49: "Space", 50: "`", 47: ".", 123: "←", 124: "→", 125: "↓", 126: "↑"]
            let key = names[event.keyCode] ?? chars.uppercased()
            let label = (flags.contains(.control) ? "⌃" : "") + (flags.contains(.option) ? "⌥" : "") + (flags.contains(.shift) ? "⇧" : "") + (flags.contains(.command) ? "⌘" : "") + key
            finish(VIShortcut(keyCode: UInt32(event.keyCode), modifiers: modifiers, label: label))
        }
        override func performKeyEquivalent(with event: NSEvent) -> Bool {
            if recording { keyDown(with: event); return true }
            return super.performKeyEquivalent(with: event)
        }
    }
}

struct VIRadioSettings: View {
    @ObservedObject var dial: DialState
    @ObservedObject private var controller = VIRadioController.shared
    @State private var keyError = ""
    private func percentageSlider(_ title: String, value: Binding<Double>, range: ClosedRange<Double> = 0...1,
                                  step: Double? = nil) -> some View {
        RadioDialSettingsRow(title) {
            HStack(spacing: 10) {
                Group {
                    if let step {
                        Slider(value: value, in: range, step: step)
                    } else {
                        Slider(value: value, in: range)
                    }
                }
                .frame(maxWidth: 190)
                .accessibilityLabel(title)
                Text(value.wrappedValue.formatted(.percent.precision(.fractionLength(0))))
                    .monospacedDigit()
                    .foregroundStyle(.secondary)
                    .frame(width: 38, alignment: .trailing)
            }
        }
    }

    private func saveNavigation(_ key: VIShortcut, previous: Bool) {
        if key.keyCode == UInt32(VIRadioController.hudPageKey), key.modifiers & ~UInt32(shiftKey) == 0 {
            keyError = "W is reserved for Vehicle HUD pages."
            return
        }
        let other = previous ? (dial.prefs.viNextKey ?? .next) : (dial.prefs.viPreviousKey ?? .previous)
        guard !key.sameKey(as: other), !key.sameKey(as: dial.prefs.viShortcut ?? VIShortcut()),
              !(key.keyCode == 48 && key.modifiers == UInt32(shiftKey)) else {
            keyError = "That key is already in use. Choose another key."
            return
        }
        keyError = ""
        if previous { dial.prefs.viPreviousKey = key } else { dial.prefs.viNextKey = key }
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            RadioDialSettingsGroup("Behavior and Playback") {
                RadioDialSettingsToggle("Enable global shortcut", isOn: Binding(get: { dial.prefs.viEnabled ?? true }, set: { dial.prefs.viEnabled = $0 }))
                RadioDialSettingsRow("Shortcut") {
                    HStack {
                        VIShortcutRecorder(shortcut: Binding(get: { dial.prefs.viShortcut ?? VIShortcut() }, set: { key in
                            if key.keyCode == UInt32(VIRadioController.hudPageKey) {
                                keyError = "Choose an opening shortcut that does not use W."
                            } else if key.sameKey(as: dial.prefs.viPreviousKey ?? .previous) || key.sameKey(as: dial.prefs.viNextKey ?? .next) || AppShortcutAction.allCases.contains(where: { key.sameKey(as: $0.binding(in: dial.prefs.shortcuts)) }) {
                                keyError = "That key is already assigned to navigation."
                            } else { keyError = ""; dial.prefs.viShortcut = key }
                        })).frame(width: 145, height: 28)
                        Button("Reset") { dial.prefs.viShortcut = nil; keyError = "" }
                            .accessibilityLabel("Reset opening shortcut")
                    }
                }
                RadioDialSettingsPicker("Open the selector", selection: Binding(get: { dial.prefs.viToggleMode ?? false }, set: { dial.prefs.viToggleMode = $0 })) {
                    Text("While holding the shortcut").tag(false)
                    Text("Toggle with the shortcut").tag(true)
                }
                RadioDialSettingsPicker("Station switching", selection: Binding(get: { dial.prefs.viImmediatePlayback ?? true }, set: { dial.prefs.viImmediatePlayback = $0 })) {
                    Text("Play immediately").tag(true)
                    Text("Wait for confirmation").tag(false)
                }
                RadioDialSettingsToggle("Shortcut hints", detail: "Show after 5 seconds of inactivity.",
                       isOn: Binding(get: { dial.prefs.viShowIdleHints ?? false }, set: { dial.prefs.viShowIdleHints = $0 }))
                RadioDialSettingsToggle("Show progress in Now Playing", detail: "Includes the current time and duration for On Demand.",
                       isOn: Binding(get: { dial.prefs.viOnDemandShowsSystemProgress ?? false },
                                     set: { dial.prefs.viOnDemandShowsSystemProgress = $0 }))
            }
            RadioDialSettingsGroup("Video Mini Player") {
                percentageSlider("Expanded opacity",
                    value: Binding(get: { dial.prefs.viMiniPlayerOpacity ?? GTARadioMiniPlayer.defaultOpacity },
                                   set: { dial.prefs.viMiniPlayerOpacity = $0 }), step: 0.01)
            }
            RadioDialSettingsGroup("Station Navigation") {
                RadioDialSettingsRow("Previous station") {
                    HStack {
                        VIShortcutRecorder(shortcut: Binding(get: { dial.prefs.viPreviousKey ?? .previous }, set: { saveNavigation($0, previous: true) }), navigation: true).frame(width: 145, height: 28)
                        Button("Reset") { dial.prefs.viPreviousKey = nil; keyError = "" }
                            .accessibilityLabel("Reset previous station key")
                    }
                }
                RadioDialSettingsRow("Next station") {
                    HStack {
                        VIShortcutRecorder(shortcut: Binding(get: { dial.prefs.viNextKey ?? .next }, set: { saveNavigation($0, previous: false) }), navigation: true).frame(width: 145, height: 28)
                        Button("Reset") { dial.prefs.viNextKey = nil; keyError = "" }
                            .accessibilityLabel("Reset next station key")
                    }
                }
                if !keyError.isEmpty { Text(keyError).font(.caption).foregroundStyle(.orange) }
            }
            RadioDialSettingsGroup("Background") {
                percentageSlider("Blur strength",
                    value: Binding(get: { dial.prefs.viBackgroundStrength ?? VIRadioBackdrop.defaultStrength },
                                   set: { dial.prefs.viBackgroundStrength = $0 }))
                percentageSlider("Darkness",
                    value: Binding(get: { dial.prefs.viBackgroundDarkness ?? VIRadioBackdrop.defaultDarkness },
                                   set: { dial.prefs.viBackgroundDarkness = $0 }), range: 0...0.8)
                VIRadioBackdropPreview(strength: dial.prefs.viBackgroundStrength ?? VIRadioBackdrop.defaultStrength,
                                       darkness: dial.prefs.viBackgroundDarkness ?? VIRadioBackdrop.defaultDarkness)
                    .frame(height: 80).clipShape(RoundedRectangle(cornerRadius: 8))
                    .accessibilityLabel("Live background preview")
                Button("Reset background") {
                    dial.prefs.viBackgroundStrength = nil
                    dial.prefs.viBackgroundDarkness = nil
                }
            }
            RadioDialSettingsGroup("Help") {
                Text("Click a shortcut to change it.\nUp / Down or vertical swipe: category · Left / Right or sideways swipe: stations\nSpace / Return: play · Escape: close · Turn Off: pause and close")
                    .font(.caption).foregroundStyle(.secondary)
                if (dial.prefs.viPreviousKey ?? .previous).keyCode == 57 || (dial.prefs.viNextKey ?? .next).keyCode == 57 {
                    Text("Caps Lock retains its macOS keyboard behavior.").font(.caption).foregroundStyle(.secondary)
                }
                if controller.shortcutUnavailable {
                    Text("Shortcut unavailable. Choose another combination.").font(.caption).foregroundStyle(.orange)
                }
                if dial.prefs.viEnabled != false, let failure = controller.volumeTapFailure {
                    Text(failure.message).font(.caption).foregroundStyle(.secondary)
                }
                Button("Open VI radio") {
                    controller.show()
                }
            }
        }
    }
}


private func trackDetails(title: String, artist: String) -> some View {
    VStack(spacing: 0) {
        Text(title.uppercased())
            .font(.custom("BarlowCondensed-SemiBold", size: 21))
            .viOutlined()
        if !artist.isEmpty {
            Text(artist.uppercased())
                .font(.custom("BarlowCondensed-SemiBold", size: 21))
                .viOutlined()
        }
    }
}


private struct VIRadioOnDemandDetails: View {
    let station: GTARadioStation
    let failure: GTARadioPlaybackManager.Failure?
    let starting: Bool
    let active: Bool
    @ObservedObject var youtube: GTARadioYouTubePlayer
    let retry: () -> Void

    var body: some View {
        VStack(spacing: 3) {
            Text(station.name)
                .font(.custom("BarlowCondensed-SemiBold", size: 30).weight(.bold))
                .viOutlined(width: 1.8)
                .overlay(alignment: .trailing) {
                    if starting || (active && youtube.isBuffering) { VIStationLoadingIndicator() }
                }
            if let detail = stationFailure?.message {
                Text(detail)
                    .font(.custom("BarlowCondensed-SemiBold", size: 21))
                    .viOutlined(foreground: .white.opacity(0.85))
            } else if active, let track = youtube.currentTrack {
                trackDetails(title: track.title, artist: track.artist)
            } else if let detail = station.description {
                Text(detail)
                    .font(.custom("BarlowCondensed-SemiBold", size: 21))
                    .viOutlined(foreground: .white.opacity(0.85))
            }
            if stationFailure != nil, let url = station.sources.first(where: { $0.type == .youtube })?.url {
                HStack(spacing: 16) {
                    Button(action: retry) {
                        Text("Retry")
                            .viOutlined()
                            .padding(.horizontal, 6)
                            .padding(.vertical, 4)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(VIPlainButtonStyle())
                    Link(destination: url) { Text("Open on YouTube").viOutlined() }
                }
                .font(.custom("BarlowCondensed-SemiBold", size: 18))
            }
        }
        .lineLimit(2)
        .multilineTextAlignment(.center)
        .frame(maxWidth: 650)
    }

    private var stationFailure: GTARadioPlaybackManager.Failure? {
        failure?.stationID == station.id ? failure : nil
    }
}

private struct VIStationLoadingIndicator: View {
    var body: some View {
        VIRadioLoadingRing()
            .frame(width: 18, height: 18)
            .offset(x: 28)
            .accessibilityLabel("Loading station")
    }
}

private struct VIPlainButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .opacity(configuration.isPressed ? 0.65 : 1)
            .focusable(false)
            .focusEffectDisabled()
    }
}
