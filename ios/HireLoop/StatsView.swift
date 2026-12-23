import Charts
import HireLoopCore
import SwiftUI

struct StatsView: View {
    @Bindable var model: AppModel
    let account: Account

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    if let error = model.statsError {
                        Text(error).foregroundStyle(Brand.skip).accessibilityIdentifier("stats-error")
                    }
                    if let stats = model.stats {
                        StatsBody(stats: stats)
                    } else if model.statsLoading {
                        ProgressView().frame(maxWidth: .infinity).padding(48)
                    }
                    Text("Signed in as \(account.email)")
                        .font(.footnote)
                        .foregroundStyle(Brand.muted)
                        .padding(.top, 12)
                    Button(role: .destructive) { model.signOut() } label: {
                        Text(model.signingOut ? "Signing out…" : "Sign out").frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.bordered)
                    .disabled(model.signingOut)
                    .accessibilityIdentifier("sign-out-button")
                }
                .padding()
            }
            .background(Brand.well)
            .refreshable { model.refreshStats() }
            .navigationTitle("Statistics")
            .toolbar {
                Button("Refresh") { model.refreshStats() }
                    .disabled(model.statsLoading)
            }
        }
    }
}

struct StatsBody: View {
    let stats: Stats

    var body: some View {
        Grid(horizontalSpacing: 12, verticalSpacing: 12) {
            GridRow {
                Tile(label: "Applied", value: "\(stats.applied)", note: "\(stats.appliedLast7Days) in the last 7 days", accent: true)
                Tile(label: "In the queue", value: "\(stats.queued)", note: "for the extension to fill")
            }
            GridRow {
                Tile(label: "Heard back", value: Stats.percent(stats.responseRate), note: "interview, offer or no")
                Tile(label: "Interview rate", value: Stats.percent(stats.interviewRate), note: "interview or offer")
            }
        }
        VStack(alignment: .leading, spacing: 8) {
            Text("Applied per week").font(.headline)
            Chart(stats.weeks) { week in
                BarMark(x: .value("Week of", Days.label(week.start)), y: .value("Applied", week.applied))
                    .foregroundStyle(week.id == stats.weeks.last?.id ? Brand.indigo : Brand.tint)
                    .annotation(position: .top) {
                        Text("\(week.applied)").font(.caption2).foregroundStyle(Brand.muted)
                    }
            }
            .chartYAxis(.hidden)
            .frame(height: 160)
            .accessibilityLabel("Applied per week, the last 8 weeks")
        }
        .panel()
        VStack(alignment: .leading, spacing: 10) {
            Text("Where your applications stand").font(.headline)
            StageRow(label: "Needs you", count: stats.needsYou, color: Brand.skip)
            StageRow(label: "In progress", count: stats.inProgress, color: Brand.indigo)
            StageRow(label: "Interviewing", count: stats.interviewing, color: Brand.indigo)
            StageRow(label: "Offers", count: stats.offers, color: Brand.mint)
            StageRow(label: "Rejected", count: stats.rejected, color: Brand.muted)
            StageRow(label: "Saved", count: stats.saved, color: Brand.muted)
            StageRow(label: "Skipped", count: stats.skipped, color: Brand.muted)
        }
        .panel()
    }
}

struct Tile: View {
    let label: String
    let value: String
    let note: String
    var accent = false

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label).font(.subheadline).foregroundStyle(Brand.muted)
            Text(value)
                .font(.title.bold())
                .foregroundStyle(accent ? Brand.indigoDark : Brand.ink)
                .accessibilityIdentifier("tile-value:\(label)")
            Text(note).font(.caption).foregroundStyle(Brand.muted)
        }
        .panel(fill: accent ? Brand.tint : Brand.panel)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("tile:\(label)")
    }
}

struct StageRow: View {
    let label: String
    let count: Int
    let color: Color

    var body: some View {
        HStack {
            Circle().fill(color).frame(width: 10, height: 10)
            Text(label)
            Spacer()
            Text("\(count)").bold()
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("stage:\(label)")
    }
}
