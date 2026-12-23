import SwiftUI

/// Destination de navigation vers la fiche d'un événement.
struct EventDetailRoute: Hashable {
    let eventId: String
}

/// Écran « iOS 1 · Accueil » de la maquette.
struct HomeView: View {
    @State private var viewModel: HomeViewModel
    @State private var query = ""
    @State private var showsFilters = false
    @Environment(\.scenePhase) private var scenePhase
    @Environment(AuthStore.self) private var auth: AuthStore?
    private let api: EventsAPI
    private let registrations: RegistrationsAPI

    init(api: EventsAPI, registrations: RegistrationsAPI) {
        self.api = api
        self.registrations = registrations
        _viewModel = State(initialValue: HomeViewModel(api: api))
    }

    /// La pile de navigation est fournie par l'appelant (`ContentView`), jamais créée ici.
    var body: some View {
        homeContent
            .navigationDestination(for: EventDetailRoute.self) { route in
                EventDetailView(eventId: route.eventId, api: api, registrations: registrations, auth: auth)
            }
    }

    private var homeContent: some View {
        ZStack(alignment: .bottom) {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    VStack(alignment: .leading, spacing: 0) {
                        HomeHeader()
                        Text("On fait quoi\n\(Text("ce soir").foregroundStyle(Theme.primary)) ?")
                            .font(.system(size: 30, weight: .heavy, design: .rounded))
                            .foregroundStyle(Theme.text)
                            .padding(.top, 16)
                        SearchBar(
                            query: $query, isSearching: viewModel.isLoading && !viewModel.events.isEmpty,
                            hasActiveFilters: !viewModel.filters.isEmpty
                        ) { showsFilters = true }
                        .padding(.top, 16)
                        if !viewModel.filters.isEmpty {
                            ActiveFiltersBar(chips: viewModel.dayLabels.chips(for: viewModel.filters), onChange: apply) {
                                Task { await viewModel.clearFilters() }
                            }
                            .padding(.top, 12)
                        }
                        EventsSectionHeader(title: viewModel.sectionTitle).padding(.top, 22)
                    }
                    .padding(.horizontal, 20)

                    tonightContent.padding(.top, 12)

                    if !viewModel.categories.isEmpty {
                        CategoriesSection(categories: viewModel.categories, selected: viewModel.filters.category) { category in
                            Task { await viewModel.toggleCategory(category) }
                        } onClear: {
                            var filters = viewModel.filters
                            filters.category = nil
                            apply(filters)
                        }
                        .padding(.top, 22)
                    }
                }
                .padding(.bottom, 120)
            }
            .scrollIndicators(.hidden)
            .refreshable {
                async let options: Void = viewModel.loadFilterOptions()
                await viewModel.load()
                await options
            }

            FloatingTabBar()
        }
        .background(Theme.bg.ignoresSafeArea())
        .background(alignment: .topTrailing) {
            Ellipse()
                .fill(Theme.primarySoft)
                .frame(width: 290, height: 290)
                .offset(x: 110, y: -120)
                .ignoresSafeArea()
        }
        .toolbar(.hidden, for: .navigationBar)
        .task(id: query) { await viewModel.search(query) }
        .task { await viewModel.loadFilterOptions() }
        .onChange(of: scenePhase) { _, phase in
            guard phase == .active else { return }
            Task { await viewModel.reloadIfDayChanged() }
        }
        .sheet(isPresented: $showsFilters) {
            HomeFiltersSheet(filters: viewModel.filters, cities: viewModel.cities, onApply: apply)
        }
    }

    private func apply(_ filters: EventFilters) {
        Task { await viewModel.apply(filters) }
    }

    @ViewBuilder
    private var tonightContent: some View {
        if viewModel.isLoading && viewModel.events.isEmpty {
            ProgressView().frame(maxWidth: .infinity, minHeight: 200)
        } else if let error = viewModel.error {
            VStack(spacing: 10) {
                Label("Impossible de charger les événements", systemImage: "wifi.exclamationmark")
                    .font(.system(.subheadline, design: .rounded, weight: .bold))
                Text(error).font(.caption).foregroundStyle(Theme.muted)
                Button("Réessayer") { Task { await viewModel.load() } }
                    .buttonStyle(.borderedProminent)
                    .tint(Theme.primary)
            }
            .foregroundStyle(Theme.text)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity, minHeight: 200)
            .padding(.horizontal, 20)
        } else if viewModel.events.isEmpty {
            Text(viewModel.emptyMessage)
                .font(.system(.subheadline, design: .rounded, weight: .bold))
                .foregroundStyle(Theme.muted)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity, minHeight: 200)
                .padding(.horizontal, 20)
        } else {
            let labels = viewModel.dayLabels
            ScrollView(.horizontal) {
                LazyHStack(spacing: 12) {
                    ForEach(Array(viewModel.events.enumerated()), id: \.element.id) { index, event in
                        NavigationLink(value: EventDetailRoute(eventId: event.id)) {
                            EventCard(event: event, timeBadge: labels.timeBadge(for: event.startDate), tone: index)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("\(event.name), \(event.location ?? "Lieu à venir")")
                        .accessibilityHint("Ouvre la fiche de l'événement")
                        .overlay(alignment: .topTrailing) {
                            FavoriteButton().padding(14)
                        }
                    }
                }
            }
            .contentMargins(.horizontal, 20, for: .scrollContent)
            .scrollIndicators(.hidden)
        }
    }
}

// MARK: - Header

private struct HomeHeader: View {
    @Environment(AuthStore.self) private var auth: AuthStore?
    var body: some View {
        HStack {
            Button {} label: {
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 6) {
                        Image(systemName: "mappin.and.ellipse").foregroundStyle(Theme.accentText)
                        Text("Valence").font(.system(size: 17, weight: .heavy))
                        Image(systemName: "chevron.down").font(.system(size: 12, weight: .bold))
                    }
                    Text("Autour de toi · 10 km")
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(Theme.muted)
                }
                .foregroundStyle(Theme.text)
            }
            Spacer()
            HStack(spacing: 10) {
                Button {} label: {
                    Image(systemName: "bell")
                        .font(.system(size: 18, weight: .semibold))
                        .foregroundStyle(Theme.text)
                        .frame(width: 44, height: 44)
                        .background(Theme.surface, in: Circle())
                        .overlay(Circle().stroke(Theme.border))
                        .overlay(alignment: .topTrailing) {
                            Circle().fill(Theme.accent)
                                .frame(width: 9, height: 9)
                                .overlay(Circle().stroke(Theme.surface, lineWidth: 2))
                                .padding(10)
                        }
                }
                .accessibilityLabel("Notifications")
                if let auth {
                    NavigationLink {
                        ProfileView(api: URLSessionProfileAPI(), auth: auth)
                    } label: {
                        Image(systemName: "person.fill")
                            .font(.system(size: 16, weight: .bold))
                            .foregroundStyle(Theme.onPrimary)
                            .frame(width: 44, height: 44)
                            .background(Theme.primary, in: Circle())
                    }
                    .accessibilityLabel("Mon profil")
                }
            }
        }
    }
}

private struct SearchBar: View {
    @Binding var query: String
    let isSearching: Bool
    let hasActiveFilters: Bool
    let onFilters: () -> Void

    var body: some View {
        HStack(spacing: 8) {
            HStack(spacing: 10) {
                Image(systemName: "magnifyingglass")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(Theme.muted)
                TextField("Concert, atelier, lieu…", text: $query)
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(Theme.text)
                    .autocorrectionDisabled()
                if isSearching {
                    ProgressView()
                        .controlSize(.small)
                        .accessibilityLabel("Recherche en cours")
                }
            }
            .padding(.horizontal, 16)
            .frame(height: 52)
            .background(Theme.surface, in: Capsule())
            .overlay(Capsule().stroke(Theme.border))

            Button(action: onFilters) {
                Image(systemName: "slider.horizontal.3")
                    .font(.system(size: 18, weight: .semibold))
                    .foregroundStyle(Theme.bg)
                    .frame(width: 52, height: 52)
                    .background(Theme.text, in: Circle())
                    .overlay(alignment: .topTrailing) {
                        if hasActiveFilters {
                            Circle().fill(Theme.accent)
                                .frame(width: 12, height: 12)
                                .overlay(Circle().stroke(Theme.bg, lineWidth: 2))
                        }
                    }
            }
            .accessibilityLabel("Filtres")
            .accessibilityValue(hasActiveFilters ? "Filtres actifs" : "Aucun filtre actif")
        }
    }
}

private struct EventsSectionHeader: View {
    let title: String

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            HStack(spacing: 8) {
                Circle().fill(Theme.accentText).frame(width: 9, height: 9)
                Text(title)
                    .font(.system(size: 19, weight: .bold, design: .rounded))
                    .foregroundStyle(Theme.text)
            }
            Spacer()
            Button("Tout voir") {}
                .font(.system(size: 14, weight: .heavy))
                .foregroundStyle(Theme.primary)
        }
    }
}

// MARK: - Carte événement

private struct EventCard: View {
    let event: Event
    /// Heure de l'événement, précédée de sa date s'il n'a pas lieu aujourd'hui.
    let timeBadge: String
    let tone: Int

    private var cover: Color { tone.isMultiple(of: 2) ? Theme.primary : Theme.accentSoft }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ZStack(alignment: .topLeading) {
                Rectangle().fill(cover)
                Ellipse().fill(tone.isMultiple(of: 2) ? Theme.accent : Theme.primary)
                    .frame(width: 170, height: 170)
                    .offset(x: 150, y: -50)
                Ellipse().fill(Theme.sky)
                    .frame(width: 130, height: 130)
                    .offset(x: -30, y: 80)

                Text(timeBadge)
                    .font(.system(size: 12, weight: .bold, design: .monospaced))
                    .foregroundStyle(Theme.text)
                    .padding(.horizontal, 11).padding(.vertical, 5)
                    .background(Theme.surface, in: Capsule())
                    .padding(10)
            }
            .frame(height: 150)
            .clipShape(UnevenRoundedRectangle(topLeadingRadius: 26, bottomLeadingRadius: 6,
                                              bottomTrailingRadius: 26, topTrailingRadius: 26))

            VStack(alignment: .leading, spacing: 4) {
                Text(event.name)
                    .font(.system(size: 17, weight: .bold, design: .rounded))
                    .lineLimit(1)
                Text(event.location ?? "Lieu à venir")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(Theme.muted)
                    .lineLimit(1)
                if let capacity = event.capacity {
                    Text("\(capacity) places")
                        .font(.system(size: 13, weight: .heavy))
                        .foregroundStyle(Theme.accentText)
                        .padding(.top, 4)
                }
            }
            .foregroundStyle(Theme.text)
            .padding(.horizontal, 8)
            .padding(.bottom, 8)
        }
        .padding(8)
        .frame(width: 286)
        .background(Theme.surface, in: UnevenRoundedRectangle(topLeadingRadius: 32, bottomLeadingRadius: 10,
                                                              bottomTrailingRadius: 32, topTrailingRadius: 32))
        .overlay(
            UnevenRoundedRectangle(topLeadingRadius: 32, bottomLeadingRadius: 10,
                                   bottomTrailingRadius: 32, topTrailingRadius: 32)
                .stroke(Theme.border)
        )
    }
}

/// Frère du lien de la carte (et non enfant) pour rester atteignable par VoiceOver.
private struct FavoriteButton: View {
    @State private var isFavorite = false

    var body: some View {
        Button { isFavorite.toggle() } label: {
            Image(systemName: isFavorite ? "heart.fill" : "heart")
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(Theme.accentText)
                .frame(width: 40, height: 40)
                .background(Theme.surface, in: Circle())
        }
        .accessibilityLabel(isFavorite ? "Retirer des favoris" : "Ajouter aux favoris")
    }
}

// MARK: - Catégories

/// Catégories de `GET /categories`. Toucher une catégorie filtre la liste, la toucher de nouveau
/// (ou « Tout ») retire le filtre.
private struct CategoriesSection: View {
    let categories: [EventCategory]
    let selected: EventCategory?
    let onSelect: (EventCategory) -> Void
    let onClear: () -> Void

    /// Le contrat ne fournit pas d'icône : symbole choisi d'après le slug, générique sinon.
    private static let symbols = [
        "musique": "music.note", "sport": "figure.run", "theatre": "theatermasks", "atelier": "paintpalette",
    ]
    private static let radii: [(CGFloat, CGFloat, CGFloat, CGFloat)] = [
        (24, 32, 21, 35), (35, 21, 34, 22), (20, 36, 20, 36), (31, 25, 22, 34),
    ]

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Envie de…")
                .font(.system(size: 19, weight: .bold, design: .rounded))
                .foregroundStyle(Theme.text)
                .padding(.horizontal, 20)
            ScrollView(.horizontal) {
                HStack(alignment: .top, spacing: 8) {
                    tile(title: "Tout", symbol: "square.grid.2x2", index: 0, isSelected: selected == nil, action: onClear)
                        .accessibilityLabel("Toutes les catégories")
                    ForEach(Array(categories.enumerated()), id: \.element.id) { index, category in
                        tile(
                            title: category.name, symbol: Self.symbols[category.slug] ?? "tag", index: index + 1,
                            isSelected: category.id == selected?.id
                        ) { onSelect(category) }
                        .accessibilityLabel("Catégorie \(category.name)")
                    }
                }
            }
            .contentMargins(.horizontal, 20, for: .scrollContent)
            .scrollIndicators(.hidden)
        }
    }

    private func tile(
        title: String, symbol: String, index: Int, isSelected: Bool, action: @escaping () -> Void
    ) -> some View {
        let accent = index % 3 == 1
        let radii = Self.radii[index % Self.radii.count]
        return Button(action: action) {
            VStack(spacing: 6) {
                Image(systemName: symbol)
                    .font(.system(size: 22, weight: .semibold))
                    .foregroundStyle(isSelected ? Theme.onPrimary : accent ? Theme.accentText : Theme.primary)
                    .frame(width: 56, height: 56)
                    .background(
                        isSelected ? Theme.primary : accent ? Theme.accentSoft : Theme.primarySoft,
                        in: UnevenRoundedRectangle(
                            topLeadingRadius: radii.0, bottomLeadingRadius: radii.3,
                            bottomTrailingRadius: radii.2, topTrailingRadius: radii.1
                        )
                    )
                Text(title)
                    .font(.system(size: 12, weight: .heavy))
                    .foregroundStyle(Theme.text)
                    .lineLimit(1)
            }
            .frame(minWidth: 64)
        }
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

// MARK: - Barre d'onglets

private struct FloatingTabBar: View {
    private let items: [(symbol: String, label: String)] = [
        ("safari", "Découvrir"), ("map", "Carte"), ("ticket", "Mes billets"), ("heart", "Favoris"),
    ]

    var body: some View {
        HStack {
            ForEach(Array(items.enumerated()), id: \.offset) { index, item in
                Button {} label: {
                    Image(systemName: item.symbol)
                        .font(.system(size: 22, weight: .semibold))
                        .foregroundStyle(index == 0 ? Theme.onPrimary : Theme.muted)
                        .frame(width: 52, height: 52)
                        .background {
                            if index == 0 { Ellipse().fill(Theme.primary) }
                        }
                        .frame(maxWidth: .infinity)
                }
                .accessibilityLabel(item.label)
            }
        }
        .frame(height: 68)
        .background(Theme.surface, in: Capsule())
        .overlay(Capsule().stroke(Theme.border))
        .shadow(color: .black.opacity(0.12), radius: 20, y: 16)
        .padding(.horizontal, 20)
        .padding(.bottom, 8)
    }
}

#Preview {
    struct Sample: EventsAPI {
        func fetchEvents(_ query: EventsQuery) async throws -> [Event] {
            [
                Event(id: "1", name: "Nuit Fluo", organizerId: "org_1", startDate: .now,
                      location: "Valence centre", capacity: 18, status: .published),
                Event(id: "2", name: "Afterwork jeux", organizerId: "org_1", startDate: .now,
                      location: "Le Comptoir", capacity: nil, status: .published),
            ]
        }
        func fetchCategories() async throws -> [EventCategory] {
            [EventCategory(id: "c1", name: "Musique", slug: "musique"), EventCategory(id: "c2", name: "Sport", slug: "sport")]
        }
        func fetchCities() async throws -> [String] { ["Lyon", "Valence"] }
        func fetchEvent(id: String) async throws -> Event { throw APIError.notFound }
    }
    struct NoRegistrations: RegistrationsAPI {
        func register(eventId: String) async throws -> Registration { throw APIError.unauthorized }
        func fetchMyRegistrations() async throws -> [Registration] { [] }
    }
    return NavigationStack { HomeView(api: Sample(), registrations: NoRegistrations()) }
        .environment(AuthStore(api: URLSessionAuthAPI()))
}
