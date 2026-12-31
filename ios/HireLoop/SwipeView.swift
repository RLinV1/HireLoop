import HireLoopCore
import SwiftUI

struct SwipeView: View {
    @Bindable var model: AppModel
    /// A button press flings the top card the same way a drag does.
    @State private var fling: Swipe?
    @State private var showFilters = false
    /// Counts swipes, for the tap the phone gives on each.
    @State private var swiped = 0

    var body: some View {
        let state = model.deckState
        let filterCount = model.filters.count(model.contract)
        VStack(spacing: 0) {
            HStack {
                Text("Your matches").font(.title2.bold())
                Spacer()
                if state.queuedCount > 0 {
                    Text("\(state.queuedCount) queued")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Brand.indigo)
                        .accessibilityIdentifier("queued-count")
                }
            }
            .padding(.horizontal)
            .padding(.top, 12)
            DatePostedChips(
                options: model.contract.datePosted, selected: model.postedWithin, filterCount: filterCount,
                openFilters: { showFilters = true }
            ) {
                model.setPostedWithin($0)
            }
            .padding(.vertical, 8)
            ZStack {
                if state.cards.isEmpty {
                    // Swipes still on their way refill the deck when they land.
                    if state.loading || state.writing > 0 {
                        ProgressView()
                    } else {
                        EmptyDeck(
                            exhausted: state.exhausted,
                            filtered: model.postedWithin != nil || filterCount > 0,
                            loadError: state.loadError
                        ) { model.reloadDeck() }
                    }
                } else {
                    if state.cards.count > 1 {
                        JobCardView(card: state.cards[1], contract: model.contract, isTop: false, logos: model.logos)
                            .scaleEffect(0.95)
                            .offset(y: 14)
                            .allowsHitTesting(false)
                            .accessibilityHidden(true)
                    }
                    SwipeableCard(card: state.cards[0], contract: model.contract, logos: model.logos, fling: $fling) { direction in
                        fling = nil
                        model.swipe(direction)
                        swiped += 1
                    }
                    .id(state.cards[0].id)
                }
            }
            .padding(.horizontal)
            .frame(maxHeight: .infinity)
            HStack(spacing: 32) {
                let enabled = !state.cards.isEmpty && fling == nil
                Button { fling = .left } label: {
                    Image(systemName: "xmark").font(.title.bold()).frame(width: 64, height: 64)
                        // The circle is a fixed size, so the symbol stops growing before it overflows it.
                        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
                }
                .foregroundStyle(Brand.skip)
                .background(Brand.panel, in: Circle())
                .overlay(Circle().stroke(Brand.line))
                .disabled(!enabled)
                .accessibilityLabel("Skip this job")
                .accessibilityIdentifier("skip-button")

                Button("Undo") { model.undo() }
                    .disabled(state.undo == nil)
                    .accessibilityIdentifier("undo-button")

                Button { fling = .right } label: {
                    Image(systemName: "checkmark").font(.title.bold()).frame(width: 64, height: 64)
                        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
                }
                .foregroundStyle(.white)
                .background(Brand.mint, in: Circle())
                .disabled(!enabled)
                .accessibilityLabel("Add to the auto-apply queue")
                .accessibilityIdentifier("queue-button")
            }
            .padding(.vertical, 16)
        }
        .background(Brand.well)
        .overlay(alignment: .bottom) {
            if let message = state.message {
                Toast(text: message)
                    .padding(.bottom, 110)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .task(id: message) {
                        try? await Task.sleep(for: .seconds(4))
                        model.clearDeckMessage()
                    }
                    .onTapGesture { model.clearDeckMessage() }
            }
        }
        .animation(.default, value: state.message)
        // VoiceOver says the sentence the toast shows (a card put back, a job already queued).
        .onChange(of: state.message) { _, message in
            if let message { AccessibilityNotification.Announcement(message).post() }
        }
        .sensoryFeedback(.impact(weight: .light), trigger: swiped)
        .sensoryFeedback(.warning, trigger: state.message) { _, new in new == Unreachable.message }
        .sheet(isPresented: $showFilters) {
            FiltersSheet(model: model, start: model.filters) { model.setFilters($0) }
        }
    }
}

/// The Jobs page's All Filters, for the deck: every filter the shared list
/// has (docs/app-parity.md), in its order. Location, Role and Start Date list
/// what the user's server lists (`AppModel.loadFilterLists`).
struct FiltersSheet: View {
    let model: AppModel
    let start: DeckFilters
    let apply: (DeckFilters) -> Void
    @State private var draft = DeckFilters()
    @State private var payUnit = ""
    @State private var mostPay = ""
    @State private var typed: [String: String] = [:]
    @State private var showAll: Set<String> = []
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form {
                ForEach(model.contract.deckFilters) { filter in
                    Section(filter.title) { fields(filter) }
                }
            }
            .navigationTitle("Filters")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Clear") {
                        draft = DeckFilters()
                        mostPay = ""
                    }
                    .disabled(draft.count(model.contract) == 0)
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Show matches") {
                        apply(draft)
                        dismiss()
                    }
                    .accessibilityIdentifier("filters-apply")
                }
            }
        }
        .onAppear {
            draft = start
            let pay = model.contract.deckFilters.first { $0.kind == JobFilter.pay }.flatMap { start.pay($0) }
            payUnit = pay?.per ?? ""
            mostPay = pay?.max.map(String.init) ?? ""
            model.loadFilterLists()
        }
        .presentationDetents([.medium, .large])
    }

    @ViewBuilder
    private func fields(_ filter: JobFilter) -> some View {
        if filter.kind == JobFilter.pay {
            salary(filter)
        } else if filter.kind == JobFilter.typed {
            typedFields(filter)
        } else {
            choices(filter)
        }
    }

    private func change(_ next: DeckFilters) {
        draft = next.kept(model.contract)
    }

    private func toggle(_ filter: JobFilter, _ choice: FilterChoice) -> some View {
        Toggle(choice.label, isOn: Binding(
            get: { draft[filter.param].contains(choice.value) },
            set: { on in
                let others = draft[filter.param].filter { $0 != choice.value }
                let kept = on && filter.kind == JobFilter.one ? [] : others
                change(draft.with(filter.param, on ? kept + [choice.value] : kept))
            }
        ))
        .accessibilityIdentifier("filter:\(choice.label)")
    }

    /// The first choices, then Show all; a note while it loads or after a failure.
    @ViewBuilder
    private func choices(_ filter: JobFilter) -> some View {
        if let options = filter.optionsFrom == nil ? filter.options : filter.optionsFrom.flatMap({ model.filterLists?[$0] }) {
            let picked = filter.kept(draft[filter.param])
            let all = showAll.contains(filter.id)
            if filter.optionsFrom == JobFilter.seasons && options.isEmpty && picked.isEmpty {
                Text("No start dates in the feed yet.").foregroundStyle(Brand.muted)
            }
            ForEach(FilterChoices.shown(options, picked: picked, limit: all ? nil : FilterChoices.shortList)) {
                toggle(filter, $0)
            }
            if !all && options.count > FilterChoices.shortList {
                Button("Show all \(options.count)") { showAll.insert(filter.id) }
                    .accessibilityIdentifier("show-all:\(filter.title)")
            }
        } else {
            loadingRow
        }
    }

    @ViewBuilder
    private var loadingRow: some View {
        if let error = model.filterListsError {
            Text(error).foregroundStyle(Brand.muted)
            Button("Try again") { model.loadFilterLists() }
        } else {
            HStack(spacing: 8) {
                ProgressView()
                Text("Loading…").foregroundStyle(Brand.muted)
            }
        }
    }

    @ViewBuilder
    private func typedFields(_ filter: JobFilter) -> some View {
        let picked = draft[filter.param]
        let next = filter.kept(picked + [typed[filter.id] ?? ""])
        let add: () -> Void = {
            guard next.count > picked.count else { return }
            change(draft.with(filter.param, next))
            typed[filter.id] = ""
        }
        ForEach(picked, id: \.self) { toggle(filter, FilterChoice(value: $0, label: $0)) }
        if picked.count < filter.max {
            HStack {
                TextField("Type a role", text: Binding(
                    get: { typed[filter.id] ?? "" },
                    set: { typed[filter.id] = String($0.prefix(filter.maxLength)) }
                ))
                .onSubmit(add)
                .accessibilityIdentifier("typed:\(filter.title)")
                Button("Add", action: add)
                    .disabled(next.count <= picked.count)
                    .accessibilityIdentifier("add:\(filter.title)")
            }
        }
    }

    /// The units the picked job types are paid in, one of the Jobs page's minimum presets, and a maximum to type.
    @ViewBuilder
    private func salary(_ filter: JobFilter) -> some View {
        let units = filter.units(for: draft)
        if let unit = units.first(where: { $0.value == payUnit }) ?? units.first {
            let pay = draft.pay(filter).flatMap { $0.per == unit.value ? $0 : nil }
            let presets = unit.options.compactMap { Int($0.value) }
            let shown = presets + [pay?.min].compactMap { $0 }.filter { !presets.contains($0) }
            if units.count > 1 {
                Picker("Pay by", selection: Binding(get: { unit.value }, set: {
                    payUnit = $0
                    mostPay = ""
                })) {
                    ForEach(units) { Text($0.label).tag($0.value) }
                }
                .pickerStyle(.segmented)
                .accessibilityIdentifier("pay-unit")
            }
            ForEach(shown, id: \.self) { min in
                let label = Pay(min: min, per: unit.value).label
                Toggle(label, isOn: Binding(
                    get: { pay?.min == min },
                    set: { setPay(filter, min: $0 ? min : nil, max: pay?.max, per: unit.value) }
                ))
                .accessibilityIdentifier("filter:\(label)")
            }
            if filter.maxParam != nil {
                TextField("Most, in dollars (\(unit.label.lowercased()))", text: Binding(
                    get: { mostPay },
                    set: { text in
                        mostPay = String(text.filter { ("0"..."9").contains($0) }.prefix(8))
                        let max = Int(mostPay).flatMap { (1...filter.maxAmount).contains($0) ? $0 : nil }
                        setPay(filter, min: pay?.min, max: max, per: unit.value)
                    }
                ))
                .keyboardType(.numberPad)
                .accessibilityIdentifier("most-pay")
            }
        }
    }

    private func setPay(_ filter: JobFilter, min: Int?, max: Int?, per: String) {
        change(draft.withPay(filter, min == nil && max == nil ? nil : Pay(min: min, max: max, per: per)))
    }
}

/// The Jobs page's Date Posted: none picked is the whole two weeks the server lists.
struct DatePostedChips: View {
    let options: [DatePosted]
    let selected: Int?
    var filterCount = 0
    var openFilters: () -> Void = {}
    let pick: (Int?) -> Void

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                Button { openFilters() } label: {
                    Label(filterCount > 0 ? "Filters (\(filterCount))" : "Filters", systemImage: "line.3.horizontal.decrease")
                }
                .font(.subheadline.weight(filterCount > 0 ? .semibold : .regular))
                .padding(.horizontal, 12)
                .padding(.vertical, 6)
                .foregroundStyle(filterCount > 0 ? Brand.indigoDark : Brand.ink)
                .background(filterCount > 0 ? Brand.tint : Brand.panel, in: Capsule())
                .overlay(Capsule().stroke(filterCount > 0 ? Brand.indigo : Brand.line))
                .accessibilityIdentifier("filters-chip")
                ForEach(options) { option in
                    let on = selected == option.days
                    Button(option.label) { pick(on ? nil : option.days) }
                        .font(.subheadline.weight(on ? .semibold : .regular))
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .foregroundStyle(on ? Brand.indigoDark : Brand.ink)
                        .background(on ? Brand.tint : Brand.panel, in: Capsule())
                        .overlay(Capsule().stroke(on ? Brand.indigo : Brand.line))
                        .accessibilityIdentifier("chip:\(option.label)")
                        .accessibilityAddTraits(on ? .isSelected : [])
                }
            }
            .padding(.horizontal)
        }
    }
}

struct SwipeableCard: View {
    let card: JobCard
    let contract: AppContract
    let logos: LogoCache?
    @Binding var fling: Swipe?
    let onSwiped: (Swipe) -> Void
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var offset: CGSize = .zero
    @State private var gone = false
    @State private var path: [DragPoint] = []

    var body: some View {
        GeometryReader { geo in
            let width = geo.size.width
            let threshold = width * 0.3
            let lean = max(-1, min(1, offset.width / threshold))
            JobCardView(card: card, contract: contract, isTop: true, logos: logos)
                .overlay(alignment: lean > 0 ? .topLeading : .topTrailing) {
                    if abs(lean) > 0.05 {
                        let right = lean > 0
                        Text(right ? "QUEUE" : "SKIP")
                            .font(.title.weight(.black))
                            .foregroundStyle(right ? Brand.mint : Brand.skip)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 4)
                            .overlay(RoundedRectangle(cornerRadius: 8).stroke(right ? Brand.mint : Brand.skip, lineWidth: 3))
                            .rotationEffect(.degrees(right ? -12 : 12))
                            .opacity(abs(lean))
                            .padding(24)
                    }
                }
                .offset(offset)
                .rotationEffect(.degrees(Double(offset.width / max(width, 1)) * 12))
                .gesture(
                    DragGesture()
                        .onChanged { value in
                            guard !gone else { return }
                            offset = value.translation
                            path = Array(path.suffix(19)) + [DragPoint(x: value.translation.width, at: milliseconds(value.time))]
                        }
                        .onEnded { value in
                            let speed = SwipeGesture.speed(path, now: milliseconds(value.time))
                            path = []
                            if let way = SwipeGesture.way(value.translation.width, threshold: threshold, speed: speed) {
                                flyOut(way, width)
                            } else {
                                withAnimation(.spring()) { offset = .zero }
                            }
                        }
                )
                .onChange(of: fling) { _, direction in
                    if let direction { flyOut(direction, width) }
                }
                .accessibilityElement(children: .contain)
                .accessibilityIdentifier("swipe-card")
                .accessibilityAction(named: "Add to the auto-apply queue") { flyOut(.right, width) }
                .accessibilityAction(named: "Skip this job") { flyOut(.left, width) }
        }
    }

    private func milliseconds(_ time: Date) -> Double {
        time.timeIntervalSinceReferenceDate * 1000
    }

    private func flyOut(_ direction: Swipe, _ width: CGFloat) {
        guard !gone else { return }
        gone = true
        if reduceMotion {
            onSwiped(direction)
            return
        }
        withAnimation(.easeIn(duration: 0.22)) {
            offset = CGSize(width: direction == .right ? width * 1.5 : -width * 1.5, height: offset.height)
        } completion: {
            onSwiped(direction)
        }
    }
}

struct JobCardView: View {
    let card: JobCard
    let contract: AppContract
    /// The card being swiped; the one under it is only drawn.
    var isTop = true
    /// The session's logos; nil shows the company's letter.
    var logos: LogoCache?
    @Environment(\.openURL) private var openURL

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 12) {
                CompanyTile(card: card, logos: logos)
                Text(card.company)
                    .font(.headline)
                    .lineLimit(1)
                Spacer(minLength: 4)
                if let match = card.match {
                    Text("\(match)% match")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Brand.indigoDark)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 4)
                        .background(Brand.tint, in: Capsule())
                }
            }
            // The title and facts scroll with the highlights: with large text they
            // would otherwise push past the card's bottom and be cut off.
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    Text(card.title)
                        .font(.title2.bold())
                        .foregroundStyle(Brand.ink)
                        .accessibilityIdentifier(isTop ? "card-title" : "next-card-title")
                    VStack(alignment: .leading, spacing: 2) {
                        ForEach(JobFormat.facts(card, contract: contract), id: \.self) { fact in
                            Text(fact).foregroundStyle(Brand.muted)
                        }
                    }
                    .padding(.top, 8)
                    if !card.highlights.isEmpty {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("Why It Fits").font(.subheadline.weight(.semibold))
                            ForEach(Array(card.highlights.enumerated()), id: \.offset) { _, h in
                                HStack(alignment: .firstTextBaseline, spacing: 8) {
                                    Text(h.met ? "✓" : "✗").bold().foregroundStyle(h.met ? Brand.mint : Brand.muted)
                                    Text(h.text).foregroundStyle(h.met ? Brand.ink : Brand.muted)
                                }
                                // VoiceOver would read the symbols as "check mark" and "multiplication x".
                                .accessibilityElement(children: .ignore)
                                .accessibilityLabel(JobFormat.highlightLabel(h))
                            }
                        }
                        .padding(.top, 16)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.top, 16)
            if let url = JobFormat.webURL(card.applyUrl) {
                Button("View posting") { openURL(url) }
                    .buttonStyle(.bordered)
                    .frame(maxWidth: .infinity)
                    .padding(.top, 8)
            }
        }
        .padding(20)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(Brand.panel, in: RoundedRectangle(cornerRadius: 20))
        .overlay(RoundedRectangle(cornerRadius: 20).stroke(Brand.line))
    }
}

struct EmptyDeck: View {
    let exhausted: Bool
    let filtered: Bool
    /// Why the last load failed; it stays here after the toast has gone.
    var loadError: String?
    let reload: () -> Void

    var body: some View {
        VStack(spacing: 12) {
            Text(loadError != nil ? "Couldn't load your matches."
                 : filtered && exhausted ? "No more matches with these filters."
                 : exhausted ? "You've seen every match for now." : "No matches loaded.")
                .font(.headline)
                .multilineTextAlignment(.center)
                .accessibilityIdentifier("empty-deck")
            Text(loadError ?? "New postings come in as your server scrapes company job boards.")
                .foregroundStyle(Brand.muted)
                .multilineTextAlignment(.center)
                .accessibilityIdentifier("empty-deck-reason")
            Button(action: reload) { Label("Check again", systemImage: "arrow.clockwise") }
                .buttonStyle(.borderedProminent)
                .tint(Brand.indigoFill)
                .accessibilityIdentifier("check-again-button")
        }
        .padding(24)
    }
}

struct Toast: View {
    let text: String
    var body: some View {
        Text(text)
            .font(.subheadline)
            .foregroundStyle(Brand.onInverse)
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .background(Brand.inverse.opacity(0.94), in: RoundedRectangle(cornerRadius: 10))
            .padding(.horizontal)
            .accessibilityIdentifier("toast")
    }
}
