enum VIRadioCategory: Int, CaseIterable, Identifiable {
    case vehicle, radio, onDemand

    var id: Self { self }

    var title: String {
        switch self {
        case .vehicle: "VEHICLE"
        case .radio: "RADIO"
        case .onDemand: "ON DEMAND"
        }
    }

    func neighbor(_ offset: Int) -> Self? { Self(rawValue: rawValue + offset) }
}

struct VIRadioCursor {
    private(set) var position = 0

    init(position: Int = 0) { self.position = position }

    func index(count: Int, offset: Int = 0) -> Int? {
        guard count > 0 else { return nil }
        return (((position + offset) % count) + count) % count
    }

    mutating func move(_ offset: Int) { position += offset }

    func distance(to target: Int, count: Int) -> Int? {
        guard (0..<count).contains(target), let index = index(count: count) else { return nil }
        let distance = target - index
        if distance > count / 2 { return distance - count }
        if distance < -count / 2 { return distance + count }
        return distance
    }
}

struct VIRadioNavigation {
    var category = VIRadioCategory.radio
    private var cursors: [VIRadioCategory: VIRadioCursor] = [:]
    private var visitedOnDemand = false

    subscript(category: VIRadioCategory) -> VIRadioCursor {
        get { cursors[category] ?? VIRadioCursor() }
        set { cursors[category] = newValue }
    }

    mutating func open(radioIndex: Int, onDemandIndex: Int? = nil, preserveOnDemandHighlight: Bool = false) {
        category = .radio
        visitedOnDemand = onDemandIndex != nil || (preserveOnDemandHighlight && visitedOnDemand)
        self[.radio] = VIRadioCursor(position: radioIndex)
        if let onDemandIndex {
            category = .onDemand
            self[.onDemand] = VIRadioCursor(position: onDemandIndex)
        }
    }

    mutating func enterOnDemand(activeIndex: Int?, playableIndices: [Int], stationCount: Int) {
        if let activeIndex {
            self[.onDemand] = VIRadioCursor(position: activeIndex)
        } else if !visitedOnDemand {
            let current = self[.onDemand].index(count: stationCount)
            let choice = playableIndices.filter { $0 != current }.randomElement() ?? playableIndices.randomElement()
            if let choice { self[.onDemand] = VIRadioCursor(position: choice) }
        }
        visitedOnDemand = true
        category = .onDemand
    }
}

struct VIRadioScrollNavigation {
    enum Step: Equatable {
        case category(Int)
        case station(Int)
    }

    private enum Axis { case horizontal, vertical }

    private var axis: Axis?
    private var accumulated = 0.0
    private var lastTime: Double?
    private var changedCategory = false

    mutating func step(horizontal: Double, vertical: Double, precise: Bool,
                       inGesture: Bool, at time: Double) -> Step? {
        guard horizontal != 0 || vertical != 0 else { return nil }

        if !inGesture, let lastTime, time - lastTime > 0.18 {
            self = Self()
        }
        lastTime = time
        let dominantAxis: Axis = abs(horizontal) > abs(vertical) ? .horizontal : .vertical
        if !inGesture, dominantAxis != axis { accumulated = 0 }
        let direction = inGesture ? axis ?? dominantAxis : dominantAxis
        axis = direction

        accumulated += direction == .horizontal ? horizontal : vertical
        guard abs(accumulated) >= (precise ? 35 : 1) else { return nil }
        let offset = accumulated > 0 ? -1 : 1
        accumulated = 0

        if direction == .horizontal { return .station(offset) }
        guard !inGesture || !changedCategory else { return nil }
        changedCategory = true
        return .category(offset)
    }
}
