import HireLoopCore
import SwiftUI

struct SwipeView: View {
    @Bindable var model: AppModel
    /// A button press flings the top card the same way a drag does.
    @State private var fling: Swipe?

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
            DatePostedChips(selected: model.postedWithin) { model.setPostedWithin($0) }
                .padding(.vertical, 8)
            ZStack {
                if state.cards.isEmpty {
                    if state.loading {
                        ProgressView()
                    } else {
                        EmptyDeck(exhausted: state.exhausted, filtered: model.postedWithin != nil) { model.reloadDeck() }
                    }
                } else {
                    if state.cards.count > 1 {
                        JobCardView(card: state.cards[1], isTop: false)
                            .scaleEffect(0.95)
                            .offset(y: 14)
                            .allowsHitTesting(false)
                            .accessibilityHidden(true)
                    }
                    SwipeableCard(card: state.cards[0], fling: $fling) { direction in
                        fling = nil
                        model.swipe(direction)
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
                }
                .foregroundStyle(Brand.skip)
                .background(.white, in: Circle())
                .overlay(Circle().stroke(Brand.line))
                .disabled(!enabled)
                .accessibilityLabel("Skip this job")
                .accessibilityIdentifier("skip-button")

                Button("Undo") { model.undo() }
                    .disabled(state.undo == nil)
                    .accessibilityIdentifier("undo-button")

                Button { fling = .right } label: {
                    Image(systemName: "checkmark").font(.title.bold()).frame(width: 64, height: 64)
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
    }
}

/// The Jobs page's Date Posted: none picked is the whole two weeks the server lists.
struct DatePostedChips: View {
    let selected: Int?
    let pick: (Int?) -> Void

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(DatePosted.options) { option in
                    let on = selected == option.days
                    Button(option.label) { pick(on ? nil : option.days) }
                        .font(.subheadline.weight(on ? .semibold : .regular))
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .foregroundStyle(on ? Brand.indigoDark : Brand.ink)
                        .background(on ? Brand.tint : .white, in: Capsule())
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
    @Binding var fling: Swipe?
    let onSwiped: (Swipe) -> Void
    @State private var offset: CGSize = .zero
    @State private var gone = false

    var body: some View {
        GeometryReader { geo in
            let width = geo.size.width
            let threshold = width * 0.3
            let lean = max(-1, min(1, offset.width / threshold))
            JobCardView(card: card, isTop: true)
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
    @Environment(\.openURL) private var openURL

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 12) {
                Text(JobFormat.initial(card.company))
                    .font(.title2.bold())
                    .foregroundStyle(Brand.indigoDark)
                    .frame(width: 48, height: 48)
                    .background(Brand.tint, in: Circle())
                    .accessibilityHidden(true)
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
            Text(card.title)
                .font(.title2.bold())
                .foregroundStyle(Brand.ink)
                .lineLimit(3)
                .padding(.top, 16)
                .accessibilityIdentifier(isTop ? "card-title" : "next-card-title")
            VStack(alignment: .leading, spacing: 2) {
                ForEach(JobFormat.facts(card), id: \.self) { fact in
                    Text(fact).foregroundStyle(Brand.muted)
                }
            }
            .padding(.top, 8)
            ScrollView {
                VStack(alignment: .leading, spacing: 8) {
                    if !card.highlights.isEmpty {
                        Text("Why it matches").font(.subheadline.weight(.semibold))
                        ForEach(Array(card.highlights.enumerated()), id: \.offset) { _, h in
                            HStack(alignment: .firstTextBaseline, spacing: 8) {
                                Text(h.met ? "✓" : "✗").bold().foregroundStyle(h.met ? Brand.mint : Brand.muted)
                                Text(h.text).foregroundStyle(h.met ? Brand.ink : Brand.muted)
                            }
                        }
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
        .background(.white, in: RoundedRectangle(cornerRadius: 20))
        .overlay(RoundedRectangle(cornerRadius: 20).stroke(Brand.line))
    }
}

struct EmptyDeck: View {
    let exhausted: Bool
    let filtered: Bool
    let reload: () -> Void

    var body: some View {
        VStack(spacing: 12) {
            Text(filtered && exhausted ? "No more matches with this Date Posted choice."
                 : exhausted ? "You've seen every match for now." : "No matches loaded.")
                .font(.headline)
                .multilineTextAlignment(.center)
            Text("New postings come in as your server scrapes company job boards.")
                .foregroundStyle(Brand.muted)
                .multilineTextAlignment(.center)
            Button(action: reload) { Label("Check again", systemImage: "arrow.clockwise") }
                .buttonStyle(.borderedProminent)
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
            .foregroundStyle(.white)
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .background(Brand.ink.opacity(0.92), in: RoundedRectangle(cornerRadius: 10))
            .padding(.horizontal)
            .accessibilityIdentifier("toast")
    }
}
