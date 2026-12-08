import MapKit
import SwiftUI

/// Fiche d'un événement (US-07) : `GET /events/{id}`, catégorie résolue par `GET /categories`.
struct EventDetailView: View {
    @Environment(\.dismiss) private var dismiss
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
                EventDetailContent(event: event, categoryName: viewModel.categoryName, dateLine: viewModel.dateLine)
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
        .overlay(alignment: .topLeading) {
            BackButton { dismiss() }
                .padding(.leading, 20)
                .padding(.top, 8)
                // Lu en premier par VoiceOver, comme le bouton retour de la barre système qu'il remplace.
                .accessibilitySortPriority(1)
        }
        .toolbar(.hidden, for: .navigationBar)
        .interactivePopGestureEnabled()
        .task { await viewModel.load() }
    }
}

private struct BackButton: View {
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: "chevron.left")
                .font(.system(size: 18, weight: .bold))
                .foregroundStyle(Theme.text)
                .frame(width: 44, height: 44)
                .background(Theme.surface, in: Circle())
                .overlay(Circle().stroke(Theme.border))
        }
        .accessibilityLabel("Retour")
    }
}

// MARK: - Contenu

private struct EventDetailContent: View {
    let event: Event
    let categoryName: String?
    let dateLine: String?

    private static let sheetOverlap: CGFloat = 32

    var body: some View {
        GeometryReader { proxy in
            let insets = proxy.safeAreaInsets
            ScrollView {
                VStack(spacing: 0) {
                    EventDetailHero()
                        .frame(height: EventDetailLayout.heroHeight(
                            containerHeight: proxy.size.height + insets.top + insets.bottom
                        ))
                    sheet(leading: insets.leading, trailing: insets.trailing)
                        .padding(.top, -Self.sheetOverlap)
                }
            }
            // Bord à bord, y compris en paysage : le contenu de la feuille reprend lui-même les marges sûres.
            .ignoresSafeArea(edges: [.top, .horizontal])
            // Sans cela, l'effet de bord du défilement floute le haut de l'en-tête sous la barre d'état.
            .scrollEdgeEffectHidden(true, for: .top)
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if let bar = EventDetailFormat.bottomBar(for: event) { EventDetailBottomBarView(bar: bar) }
        }
    }

    private func sheet(leading: CGFloat, trailing: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 22) {
            if event.isCancelled { CancelledBanner() }
            header
            if let description = event.description, !description.isEmpty {
                DetailSection(title: "À propos") { AboutText(text: description) }
            }
            if let coordinate = event.coordinate {
                DetailSection(title: "Le lieu") {
                    EventPlace(
                        coordinate: CLLocationCoordinate2D(latitude: coordinate.latitude, longitude: coordinate.longitude),
                        place: EventDetailFormat.placeLine(location: event.location, city: event.city)
                    )
                }
            }
            DetailSection(title: "Bon à savoir") { GoodToKnowList(facts: EventDetailFormat.goodToKnow(for: event)) }
        }
        .padding(.leading, 20 + leading)
        .padding(.trailing, 20 + trailing)
        .padding(.vertical, 24)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.bg, in: UnevenRoundedRectangle(topLeadingRadius: 32, topTrailingRadius: 32))
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(event.name)
                .scaledFont(26, weight: .heavy, design: .rounded, relativeTo: .title)
                .tracking(-0.5)
                .foregroundStyle(Theme.text)
                .accessibilityAddTraits(.isHeader)
            if let subtitle = EventDetailFormat.subtitle(category: categoryName, location: event.location, city: event.city) {
                Text(subtitle)
                    .scaledFont(14, weight: .bold, relativeTo: .subheadline)
                    .foregroundStyle(Theme.muted)
            }
            if let dateLine {
                Text(dateLine)
                    .scaledFont(14, weight: .heavy, relativeTo: .subheadline)
                    .foregroundStyle(Theme.text)
            }
        }
    }
}

/// En-tête coloré de la maquette : aplat `primary` et les deux formes de marque, purement décoratif.
private struct EventDetailHero: View {
    var body: some View {
        Theme.primary
            .overlay(alignment: .topTrailing) {
                BlobShape(top: 0.42, right: 0.44, bottom: 0.37, left: 0.41)
                    .fill(Theme.accent)
                    .frame(width: 280, height: 280)
                    .offset(x: 80, y: 30)
            }
            .overlay(alignment: .bottomLeading) {
                BlobShape(top: 0.35, right: 0.36, bottom: 0.48, left: 0.64)
                    .fill(Theme.sky)
                    .frame(width: 190, height: 190)
                    .offset(x: -60, y: -30)
            }
            .clipped()
            .accessibilityHidden(true)
    }
}

/// Forme organique fermée par quatre quarts d'ellipse ; chaque paramètre place, en fraction du côté,
/// le point de tangence sur ce côté (haut et bas depuis la gauche, gauche et droite depuis le haut).
private struct BlobShape: Shape {
    let top: CGFloat
    let right: CGFloat
    let bottom: CGFloat
    let left: CGFloat

    func path(in rect: CGRect) -> Path {
        let kappa: CGFloat = 0.5523
        let topPoint = CGPoint(x: rect.minX + rect.width * top, y: rect.minY)
        let rightPoint = CGPoint(x: rect.maxX, y: rect.minY + rect.height * right)
        let bottomPoint = CGPoint(x: rect.minX + rect.width * bottom, y: rect.maxY)
        let leftPoint = CGPoint(x: rect.minX, y: rect.minY + rect.height * left)

        /// Quart d'ellipse : la tangente est verticale sur les côtés gauche/droit, horizontale en haut/bas.
        func curve(_ path: inout Path, from start: CGPoint, to end: CGPoint, startsOnVerticalSide: Bool) {
            let dx = (end.x - start.x) * kappa
            let dy = (end.y - start.y) * kappa
            let control1 = startsOnVerticalSide ? CGPoint(x: start.x, y: start.y + dy) : CGPoint(x: start.x + dx, y: start.y)
            let control2 = startsOnVerticalSide ? CGPoint(x: end.x - dx, y: end.y) : CGPoint(x: end.x, y: end.y - dy)
            path.addCurve(to: end, control1: control1, control2: control2)
        }

        var path = Path()
        path.move(to: leftPoint)
        curve(&path, from: leftPoint, to: topPoint, startsOnVerticalSide: true)
        curve(&path, from: topPoint, to: rightPoint, startsOnVerticalSide: false)
        curve(&path, from: rightPoint, to: bottomPoint, startsOnVerticalSide: true)
        curve(&path, from: bottomPoint, to: leftPoint, startsOnVerticalSide: false)
        path.closeSubpath()
        return path
    }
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

// MARK: - Sections

private struct DetailSection<Content: View>: View {
    let title: String
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title)
                .scaledFont(18, weight: .semibold, design: .rounded, relativeTo: .headline)
                .foregroundStyle(Theme.text)
                .accessibilityAddTraits(.isHeader)
            content
        }
        .padding(.top, 18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .overlay(alignment: .top) {
            Rectangle().fill(Theme.border).frame(height: 1).accessibilityHidden(true)
        }
    }
}

/// Description repliée sur quelques lignes ; le bouton n'apparaît que si le texte est réellement tronqué.
private struct AboutText: View {
    let text: String

    private static let collapsedLines = 4

    @State private var isExpanded = false
    @State private var collapsedHeight: CGFloat = 0
    @State private var fullHeight: CGFloat = 0

    private var isTruncated: Bool { fullHeight > collapsedHeight + 1 }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            paragraph(lineLimit: isExpanded ? nil : Self.collapsedLines)
                .background {
                    // Mesures hors écran des deux hauteurs possibles, à la largeur réelle du texte.
                    ZStack {
                        measured(lineLimit: Self.collapsedLines) { collapsedHeight = $0 }
                        measured(lineLimit: nil) { fullHeight = $0 }
                    }
                    .hidden()
                }
            if isTruncated {
                Button(isExpanded ? "Réduire" : "Lire la suite") { isExpanded.toggle() }
                    .scaledFont(14, weight: .heavy, relativeTo: .subheadline)
                    .foregroundStyle(Theme.text)
                    .frame(minHeight: 44, alignment: .leading)
                    .contentShape(Rectangle())
            }
        }
    }

    private func paragraph(lineLimit: Int?) -> some View {
        Text(text)
            .scaledFont(14, relativeTo: .subheadline)
            .lineSpacing(5)
            .lineLimit(lineLimit)
            .foregroundStyle(Theme.muted)
            .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func measured(lineLimit: Int?, store: @escaping (CGFloat) -> Void) -> some View {
        paragraph(lineLimit: lineLimit)
            .fixedSize(horizontal: false, vertical: true)
            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { store($0) }
    }
}

private struct EventPlace: View {
    let coordinate: CLLocationCoordinate2D
    let place: String?

    var body: some View {
        Map(
            initialPosition: .region(MKCoordinateRegion(center: coordinate, latitudinalMeters: 1200, longitudinalMeters: 1200)),
            interactionModes: []
        ) {
            // Sans titre : le lieu est écrit juste sous la carte.
            Marker("", coordinate: coordinate).tint(Theme.accent)
        }
        .frame(height: 170)
        .clipShape(RoundedRectangle(cornerRadius: 26))
        .allowsHitTesting(false)
        .accessibilityElement(children: .ignore)
        .accessibilityAddTraits(.isImage)
        .accessibilityLabel("Plan du lieu de l'événement")

        if let place {
            Text(place)
                .scaledFont(15, weight: .bold, relativeTo: .subheadline)
                .foregroundStyle(Theme.text)
        }
    }
}

private struct GoodToKnowList: View {
    let facts: [EventDetailFact]

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(facts) { fact in
                Label {
                    Text(fact.text).foregroundStyle(Theme.text)
                } icon: {
                    Image(systemName: fact.symbol).foregroundStyle(Theme.primary)
                }
                .scaledFont(14, weight: .semibold, relativeTo: .subheadline)
            }
        }
    }
}

// MARK: - Barre du bas

private struct EventDetailBottomBarView: View {
    let bar: EventDetailBottomBar

    private var shape: UnevenRoundedRectangle { UnevenRoundedRectangle(topLeadingRadius: 28, topTrailingRadius: 28) }

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            if let price = bar.price {
                Text(price)
                    .scaledFont(18, weight: .bold, design: .monospaced, relativeTo: .headline)
                    .foregroundStyle(Theme.text)
            }
            if let status = bar.status {
                Text(status)
                    .scaledFont(12, weight: .heavy, relativeTo: .caption)
                    .foregroundStyle(Theme.accentText)
            }
        }
        .padding(.horizontal, 20)
        .padding(.top, 14)
        .padding(.bottom, 8)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background {
            // Seul le bord haut du contour reste visible : les côtés et le bas sortent de l'écran.
            shape.fill(Theme.surface)
                .overlay(shape.stroke(Theme.border))
                .padding(.horizontal, -1)
                .padding(.bottom, -1)
                .ignoresSafeArea(edges: [.bottom, .horizontal])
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

// MARK: - Typographie

/// Taille de la maquette qui suit le Dynamic Type (`@ScaledMetric`), en SF / SF Rounded / SF Mono.
private struct ScaledFont: ViewModifier {
    @ScaledMetric private var size: CGFloat
    private let weight: Font.Weight
    private let design: Font.Design

    init(size: CGFloat, weight: Font.Weight, design: Font.Design, relativeTo style: Font.TextStyle) {
        _size = ScaledMetric(wrappedValue: size, relativeTo: style)
        self.weight = weight
        self.design = design
    }

    func body(content: Content) -> some View {
        content.font(.system(size: size, weight: weight, design: design))
    }
}

private extension View {
    func scaledFont(
        _ size: CGFloat, weight: Font.Weight = .regular, design: Font.Design = .default,
        relativeTo style: Font.TextStyle = .body
    ) -> some View {
        modifier(ScaledFont(size: size, weight: weight, design: design, relativeTo: style))
    }
}

#Preview {
    struct Sample: EventsAPI {
        func fetchEvents(_ query: EventsQuery) async throws -> [Event] { [] }
        func fetchCategories() async throws -> [EventCategory] { [EventCategory(id: "c1", name: "Musique", slug: "musique")] }
        func fetchCities() async throws -> [String] { [] }

        func fetchEvent(id: String) async throws -> Event {
            Event(id: id, name: "Nuit Fluo — 5ᵉ édition", organizerId: "org_1", startDate: .now,
                  location: "Les Docks", capacity: 40, status: .published,
                  description: String(repeating: "Une soirée néon au cœur de Valence. ", count: 12),
                  categoryId: "c1", endDate: .now.addingTimeInterval(21_600), city: "Valence", priceCents: 1200,
                  remainingSeats: 18, isAccessible: true, isKidFriendly: true, latitude: 44.9334, longitude: 4.8924)
        }
    }
    return NavigationStack { EventDetailView(eventId: "1", api: Sample()) }
}
