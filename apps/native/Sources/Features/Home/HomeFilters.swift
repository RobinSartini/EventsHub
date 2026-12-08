import SwiftUI

// MARK: - Filtres actifs

/// Filtres actifs de l'accueil : une pastille par filtre (toucher pour le retirer) et « Tout effacer ».
struct ActiveFiltersBar: View {
    let filters: EventFilters
    let onChange: (EventFilters) -> Void
    let onClear: () -> Void

    private static let day = Date.FormatStyle.dateTime.day().month(.abbreviated)

    private var chips: [(id: String, label: String, remove: (inout EventFilters) -> Void)] {
        var chips: [(String, String, (inout EventFilters) -> Void)] = []
        if let category = filters.category { chips.append(("category", category.name, { $0.category = nil })) }
        if let from = filters.from { chips.append(("from", "Dès le \(from.formatted(Self.day))", { $0.from = nil })) }
        if let to = filters.to { chips.append(("to", "Jusqu'au \(to.formatted(Self.day))", { $0.to = nil })) }
        if let city = filters.city { chips.append(("city", city, { $0.city = nil })) }
        return chips
    }

    var body: some View {
        HStack(spacing: 8) {
            ScrollView(.horizontal) {
                HStack(spacing: 8) {
                    ForEach(chips, id: \.id) { chip in
                    Button {
                        var updated = filters
                        chip.remove(&updated)
                        onChange(updated)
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
                    OptionalDayPicker(
                        title: "À partir du", day: $draft.from, range: Date.distantPast...(draft.to ?? .distantFuture)
                    )
                    OptionalDayPicker(
                        title: "Jusqu'au", day: $draft.to, range: (draft.from ?? .distantPast)...Date.distantFuture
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
        .presentationDetents([.medium, .large])
    }
}

/// Journée facultative : un interrupteur, puis le sélecteur de date quand il est activé.
private struct OptionalDayPicker: View {
    let title: String
    @Binding var day: Date?
    let range: ClosedRange<Date>

    var body: some View {
        Toggle(title, isOn: Binding(
            get: { day != nil },
            set: { day = $0 ? min(max(.now, range.lowerBound), range.upperBound) : nil }
        ))
        if let day {
            DatePicker(
                title, selection: Binding(get: { day }, set: { self.day = $0 }), in: range, displayedComponents: .date
            )
            .labelsHidden()
            .accessibilityLabel(title)
        }
    }
}
