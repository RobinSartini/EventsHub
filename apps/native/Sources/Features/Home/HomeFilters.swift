import SwiftUI

// MARK: - Filtres actifs

/// Filtres actifs de l'accueil : une pastille par filtre (toucher pour le retirer) et « Tout effacer ».
struct ActiveFiltersBar: View {
    let chips: [FilterChip]
    let onChange: (EventFilters) -> Void
    let onClear: () -> Void

    var body: some View {
        HStack(spacing: 8) {
            ScrollView(.horizontal) {
                HStack(spacing: 8) {
                    ForEach(chips) { chip in
                    Button {
                        onChange(chip.remaining)
                    } label: {
                        HStack(spacing: 6) {
                            Text(chip.label)
                            Image(systemName: "xmark").font(.system(size: 10, weight: .heavy))
                        }
                        .font(.system(size: 13, weight: .heavy))
                        .foregroundStyle(Theme.primary)
                        .padding(.horizontal, 12)
                        .frame(height: 34)
                        .background(Theme.primarySoft, in: Capsule())
                    }
                    .accessibilityLabel("Retirer le filtre \(chip.label)")
                    }
                }
            }
            .scrollIndicators(.hidden)
            Button("Tout effacer", action: onClear)
                .font(.system(size: 13, weight: .heavy))
                .foregroundStyle(Theme.accentText)
                .padding(.horizontal, 6)
                .frame(height: 34)
                .fixedSize()
                .accessibilityLabel("Effacer tous les filtres")
        }
    }
}

// MARK: - Feuille de filtres

/// Filtres par dates et par ville. Travaille sur un brouillon, envoyé par « Appliquer ».
struct HomeFiltersSheet: View {
    @Environment(\.dismiss) private var dismiss
    @State private var draft: EventFilters
    private let cities: [String]
    private let onApply: (EventFilters) -> Void

    init(filters: EventFilters, cities: [String], onApply: @escaping (EventFilters) -> Void) {
        _draft = State(initialValue: filters)
        self.cities = cities
        self.onApply = onApply
    }

    /// La ville déjà choisie reste proposée même si `GET /cities` n'a pas répondu.
    private var cityChoices: [String] {
        guard let city = draft.city, !cities.contains(city) else { return cities }
        return [city] + cities
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Dates") {
                    // Chaque borne est libre : dépasser l'autre la déplace avec elle (`moveFrom`, `moveTo`).
                    OptionalDayPicker(
                        title: "À partir du", day: Binding(get: { draft.from }, set: { draft.moveFrom(to: $0) }),
                        initial: min(.now, draft.to ?? .distantFuture)
                    )
                    OptionalDayPicker(
                        title: "Jusqu'au", day: Binding(get: { draft.to }, set: { draft.moveTo(to: $0) }),
                        initial: max(.now, draft.from ?? .distantPast)
                    )
                }
                Section("Ville") {
                    if cityChoices.isEmpty {
                        Text("Aucune ville disponible pour le moment").foregroundStyle(Theme.muted)
                    } else {
                        Picker("Ville", selection: $draft.city) {
                            Text("Toutes les villes").tag(String?.none)
                            ForEach(cityChoices, id: \.self) { Text($0).tag(String?.some($0)) }
                        }
                    }
                }
                if !draft.isEmpty {
                    Section {
                        Button("Tout effacer", role: .destructive) { draft = EventFilters() }
                            .accessibilityLabel("Effacer tous les filtres")
                    }
                }
            }
            .scrollContentBackground(.hidden)
            .background(Theme.bg)
            .foregroundStyle(Theme.text)
            .navigationTitle("Filtres")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Annuler") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Appliquer") {
                        onApply(draft)
                        dismiss()
                    }
                }
            }
        }
        .tint(Theme.primary)
        .presentationDetents([.large])
    }
}

/// Journée facultative : un interrupteur, puis le sélecteur de date quand il est activé.
private struct OptionalDayPicker: View {
    let title: String
    @Binding var day: Date?
    /// Journée proposée quand l'interrupteur est activé.
    let initial: Date

    var body: some View {
        Toggle(title, isOn: Binding(get: { day != nil }, set: { day = $0 ? initial : nil }))
        if let day {
            DatePicker(title, selection: Binding(get: { day }, set: { self.day = $0 }), displayedComponents: .date)
                .labelsHidden()
                .accessibilityLabel(title)
        }
    }
}
