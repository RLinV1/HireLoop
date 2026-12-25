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
            DatePostedChips(selected: model.postedWithin, filterCount: model.filters.count, openFilters: { showFilters = true }) {
                model.setPostedWithin($0)
            }
            .padding(.vertical, 8)
            ZStack {
                if state.cards.isEmpty {
                    if state.loading {
                        ProgressView()
                    } else {
                        EmptyDeck(
                            exhausted: state.exhausted,
                            filtered: model.postedWithin != nil || model.filters.count > 0,
                            loadError: state.loadError
                        ) { model.reloadDeck() }
                    }
                } else {
                    if state.cards.count > 1 {
                        JobCardView(card: state.cards[1], isTop: false, logos: model.logos)
                            .scaleEffect(0.95)
                            .offset(y: 14)
                            .allowsHitTesting(false)
                            .accessibilityHidden(true)
                    }
                    SwipeableCard(card: state.cards[0], logos: model.logos, fling: $fling) { direction in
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

/// The Jobs page's filters for the deck: Location, Role, Workplace, Job
/// Type, Experience, Salary, Start Date and Visa. Location, Role and Start
/// Date list what the user's server lists (`AppModel.loadFilterLists`).
struct FiltersSheet: View {
    let model: AppModel
    let start: DeckFilters
    let apply: (DeckFilters) -> Void
    @State private var draft = DeckFilters()
    @State private var payUnit = DeckFilters.hour
    @State private var allPlaces = false
    @State private var allRoles = false
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form {
                listed("Location", model.filterLists?.places, \.places, showAll: $allPlaces)
                listed("Role", model.filterLists?.roles, \.roles, showAll: $allRoles)
                group("Workplace", DeckFilters.workplace, \.workStyles)
                jobTypes
                group("Experience", DeckFilters.experience, \.levels)
                salary
                startDate
                Section("Visa") {
                    Toggle(DeckFilters.sponsorsVisasLabel, isOn: $draft.sponsorsVisas)
                        .accessibilityIdentifier("filter:\(DeckFilters.sponsorsVisasLabel)")
                }
            }
            .navigationTitle("Filters")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Clear") { draft = DeckFilters() }
                        .disabled(draft.count == 0)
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
            payUnit = start.pay?.per ?? DeckFilters.payUnits(start.jobTypes)[0]
            model.loadFilterLists()
        }
        .presentationDetents([.medium, .large])
    }

    private func toggle(_ label: String, _ value: String, _ key: WritableKeyPath<DeckFilters, Set<String>>) -> some View {
        Toggle(label, isOn: Binding(
            get: { draft[keyPath: key].contains(value) },
            set: { on in
                if on { draft[keyPath: key].insert(value) } else { draft[keyPath: key].remove(value) }
            }
        ))
        .accessibilityIdentifier("filter:\(label)")
    }

    private func group(_ title: String, _ options: [DeckFilters.Option], _ key: WritableKeyPath<DeckFilters, Set<String>>) -> some View {
        Section(title) {
            ForEach(options) { option in toggle(option.label, option.value, key) }
        }
    }

    /// Job Type drops a minimum pay the new types aren't paid in, as the Jobs page greys it out.
    private var jobTypes: some View {
        Section("Job Type") {
            ForEach(DeckFilters.jobType) { option in
                Toggle(option.label, isOn: Binding(
                    get: { draft.jobTypes.contains(option.value) },
                    set: { on in
                        var types = draft.jobTypes
                        if on { types.insert(option.value) } else { types.remove(option.value) }
                        draft = draft.withJobTypes(types)
                        let units = DeckFilters.payUnits(types)
                        if !units.contains(payUnit) { payUnit = units[0] }
                    }
                ))
                .accessibilityIdentifier("filter:\(option.label)")
            }
        }
    }

    /// Location or Role: the busiest first, then Show all; a note while it loads or after a failure.
    @ViewBuilder
    private func listed(
        _ title: String, _ options: [FilterChoice]?, _ key: WritableKeyPath<DeckFilters, Set<String>>, showAll: Binding<Bool>
    ) -> some View {
        Section(title) {
            if let options {
                let limit = showAll.wrappedValue ? nil : FilterChoices.shortList
                ForEach(FilterChoices.shown(options, picked: draft[keyPath: key], limit: limit)) { choice in
                    toggle(choice.label, choice.value, key)
                }
                if !showAll.wrappedValue && options.count > FilterChoices.shortList {
                    Button("Show all \(options.count)") { showAll.wrappedValue = true }
                        .accessibilityIdentifier("show-all:\(title)")
                }
            } else {
                loadingRow
            }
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

    /// Hourly or Yearly (only the units the picked job types are paid in), then the Jobs page's presets.
    private var salary: some View {
        Section("Salary") {
            let units = DeckFilters.payUnits(draft.jobTypes)
            if units.count > 1 {
                Picker("Pay by", selection: $payUnit) {
                    ForEach(units, id: \.self) { unit in Text(DeckFilters.payUnitLabels[unit] ?? unit).tag(unit) }
                }
                .pickerStyle(.segmented)
                .accessibilityIdentifier("pay-unit")
            }
            let unit = units.contains(payUnit) ? payUnit : units[0]
            ForEach(DeckFilters.payOptions[unit] ?? [], id: \.self) { min in
                if let pay = Pay.valid(min: min, per: unit) {
                    Toggle(pay.label, isOn: Binding(
                        get: { draft.pay == pay },
                        set: { on in draft.pay = on ? pay : (draft.pay == pay ? nil : draft.pay) }
                    ))
                    .accessibilityIdentifier("filter:\(pay.label)")
                }
            }
        }
    }

    private var startDate: some View {
        Section("Start Date") {
            if let seasons = model.filterLists?.seasons {
                if seasons.isEmpty && draft.startTerms.isEmpty {
                    Text("No start dates in the feed yet.").foregroundStyle(Brand.muted)
                }
                ForEach(FilterChoices.shown(seasons, picked: draft.startTerms, limit: nil)) { choice in
                    toggle(choice.label, choice.value, \.startTerms)
                }
            } else {
                loadingRow
            }
        }
    }
}

/// The Jobs page's Date Posted: none picked is the whole two weeks the server lists.
struct DatePostedChips: View {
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
                ForEach(DatePosted.options) { option in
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
    let logos: LogoCache?
    @Binding var fling: Swipe?
    let onSwiped: (Swipe) -> Void
    @State private var offset: CGSize = .zero
    @State private var gone = false

    var body: some View {
        GeometryReader { geo in
            let width = geo.size.width
            let threshold = width * 0.3
            let lean = max(-1, min(1, offset.width / threshold))
            JobCardView(card: card, isTop: true, logos: logos)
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
                        .onChanged { if !gone { offset = $0.translation } }
                        .onEnded { value in
                            if value.translation.width > threshold {
                                flyOut(.right, width)
                            } else if value.translation.width < -threshold {
                                flyOut(.left, width)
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

    private func flyOut(_ direction: Swipe, _ width: CGFloat) {
        guard !gone else { return }
        gone = true
        withAnimation(.easeIn(duration: 0.22)) {
            offset = CGSize(width: direction == .right ? width * 1.5 : -width * 1.5, height: offset.height)
        } completion: {
            onSwiped(direction)
        }
    }
}

struct JobCardView: View {
    let card: JobCard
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
                        ForEach(JobFormat.facts(card), id: \.self) { fact in
                            Text(fact).foregroundStyle(Brand.muted)
                        }
                    }
                    .padding(.top, 8)
                    if !card.highlights.isEmpty {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("Why it matches").font(.subheadline.weight(.semibold))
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
