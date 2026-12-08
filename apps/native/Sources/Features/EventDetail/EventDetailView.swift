import SwiftUI

/// Fiche d'un événement (US-07) : `GET /events/{id}`.
struct EventDetailView: View {
    @State private var viewModel: EventDetailViewModel

    init(eventId: String, api: EventsAPI) {
        _viewModel = State(initialValue: EventDetailViewModel(eventId: eventId, api: api))
    }

    var body: some View {
        Group {
            switch viewModel.state {
            case .loading:
                ProgressView()
                    .accessibilityLabel("Chargement de l'événement")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            case .loaded(let event):
                EventDetailContent(event: event)
            case .notFound:
                EventDetailMessage(
                    title: "Événement introuvable",
                    symbol: "questionmark.circle",
                    message: "Cet événement n'existe pas ou n'est plus disponible."
                ) {
                    Task { await viewModel.load() }
                }
            case .failed(let message):
                EventDetailMessage(
                    title: "Impossible de charger l'événement",
                    symbol: "wifi.exclamationmark",
                    message: message
                ) {
                    Task { await viewModel.load() }
                }
            }
        }
        .background(Theme.bg.ignoresSafeArea())
        .navigationTitle("Événement")
        .navigationBarTitleDisplayMode(.inline)
        .task { await viewModel.load() }
    }
}

// MARK: - Contenu

private struct EventDetailContent: View {
    let event: Event

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                if event.isCancelled { CancelledBanner() }

                Text(event.name)
                    .font(.system(.largeTitle, design: .rounded, weight: .heavy))
                    .foregroundStyle(Theme.text)
                    .accessibilityAddTraits(.isHeader)

                VStack(alignment: .leading, spacing: 14) {
                    DetailRow(symbol: "calendar", title: "Début") {
                        Text(event.startDate, format: Self.dateFormat)
                    }
                    if let endDate = event.endDate {
                        DetailRow(symbol: "calendar.badge.clock", title: "Fin") {
                            Text(endDate, format: Self.dateFormat)
                        }
                    }
                    DetailRow(symbol: "mappin.and.ellipse", title: "Lieu") {
                        Text(EventDetailFormat.place(location: event.location, city: event.city))
                    }
                    DetailRow(symbol: "person.2", title: "Capacité") {
                        Text(EventDetailFormat.capacity(capacity: event.capacity, remainingSeats: event.remainingSeats))
                    }
                    if let priceCents = event.priceCents {
                        DetailRow(symbol: "eurosign.circle", title: "Prix") {
                            Text(EventDetailFormat.price(cents: priceCents))
                        }
                    }
                }
                .padding(16)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Theme.surface, in: RoundedRectangle(cornerRadius: 26))
                .overlay(RoundedRectangle(cornerRadius: 26).stroke(Theme.border))

                if let description = event.description, !description.isEmpty {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("À propos")
                            .font(.system(.title3, design: .rounded, weight: .bold))
                            .accessibilityAddTraits(.isHeader)
                        Text(description).font(.body)
                    }
                    .foregroundStyle(Theme.text)
                }
            }
            .padding(20)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private static let dateFormat = Date.FormatStyle.dateTime
        .weekday(.wide).day().month(.wide).year().hour().minute()
}

private struct CancelledBanner: View {
    var body: some View {
        Label("Événement annulé", systemImage: "xmark.octagon.fill")
            .font(.system(.headline, design: .rounded, weight: .heavy))
            .foregroundStyle(Theme.accentText)
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.accentSoft, in: RoundedRectangle(cornerRadius: 18))
    }
}

private struct DetailRow<Value: View>: View {
    let symbol: String
    let title: String
    @ViewBuilder let value: Value

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            Image(systemName: symbol)
                .font(.body.weight(.semibold))
                .foregroundStyle(Theme.primary)
                .frame(width: 28)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Theme.muted)
                value
                    .font(.system(.body, design: .rounded, weight: .semibold))
                    .foregroundStyle(Theme.text)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

// MARK: - États introuvable / erreur

private struct EventDetailMessage: View {
    let title: String
    let symbol: String
    let message: String
    var retry: (() -> Void)?

    var body: some View {
        VStack(spacing: 10) {
            Label(title, systemImage: symbol)
                .font(.system(.headline, design: .rounded, weight: .bold))
            Text(message).font(.subheadline).foregroundStyle(Theme.muted)
            if let retry {
                Button("Réessayer", action: retry)
                    .buttonStyle(.borderedProminent)
                    .tint(Theme.primary)
                    .foregroundStyle(Theme.onPrimary)
                    .accessibilityHint("Relance le chargement de l'événement")
            }
        }
        .foregroundStyle(Theme.text)
        .multilineTextAlignment(.center)
        .padding(.horizontal, 20)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

#Preview {
    struct Sample: EventsAPI {
        func fetchEvents(_ query: EventsQuery) async throws -> [Event] { [] }
        func fetchCategories() async throws -> [EventCategory] { [] }
        func fetchCities() async throws -> [String] { [] }

        func fetchEvent(id: String) async throws -> Event {
            Event(id: id, name: "Nuit Fluo", organizerId: "org_1", startDate: .now,
                  location: "Le Comptoir", capacity: 40, status: .cancelled,
                  description: "Une soirée néon au cœur de Valence.", endDate: .now.addingTimeInterval(10_800),
                  city: "Valence", priceCents: 1250, remainingSeats: 12)
        }
    }
    return NavigationStack { EventDetailView(eventId: "1", api: Sample()) }
}
