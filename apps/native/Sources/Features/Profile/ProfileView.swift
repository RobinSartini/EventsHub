import SwiftUI

/// Écran « Profil » (lecture seule) : informations, statistiques et déconnexion.
struct ProfileView: View {
    @State private var viewModel: ProfileViewModel
    @State private var isConfirmingSignOut = false
    private let auth: AuthStore

    init(api: ProfileAPI, auth: AuthStore) {
        self.auth = auth
        _viewModel = State(initialValue: ProfileViewModel(api: api) { await auth.signOut() })
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 20) {
                content
                Button(role: .destructive) {
                    isConfirmingSignOut = true
                } label: {
                    Label("Se déconnecter", systemImage: "rectangle.portrait.and.arrow.right")
                        .font(.system(.body, design: .rounded, weight: .bold))
                        .frame(maxWidth: .infinity, minHeight: 52)
                }
                .foregroundStyle(Theme.accentText)
                .background(Theme.accentSoft, in: Capsule())
            }
            .padding(20)
        }
        .scrollIndicators(.hidden)
        .refreshable { await viewModel.load() }
        .background(Theme.bg.ignoresSafeArea())
        .navigationTitle("Mon profil")
        .navigationBarTitleDisplayMode(.inline)
        .task { await viewModel.load() }
        .confirmationDialog("Se déconnecter ?", isPresented: $isConfirmingSignOut, titleVisibility: .visible) {
            Button("Se déconnecter", role: .destructive) {
                Task { await auth.signOut() }
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        if let profile = viewModel.profile {
            ProfileHeader(profile: profile)
            ProfileStatsGrid(stats: profile.stats)
            ProfileDetails(profile: profile)
        } else if let error = viewModel.error {
            VStack(spacing: 10) {
                Label("Impossible de charger le profil", systemImage: "wifi.exclamationmark")
                    .font(.system(.subheadline, design: .rounded, weight: .bold))
                Text(error).font(.caption).foregroundStyle(Theme.muted)
                Button("Réessayer") { Task { await viewModel.load() } }
                    .buttonStyle(.borderedProminent)
                    .tint(Theme.primary)
            }
            .foregroundStyle(Theme.text)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity, minHeight: 200)
        } else {
            ProgressView().frame(maxWidth: .infinity, minHeight: 200)
        }
    }
}

// MARK: - En-tête

private struct ProfileHeader: View {
    let profile: MeProfile

    private var initials: String {
        profile.name.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined().uppercased()
    }

    var body: some View {
        VStack(spacing: 8) {
            avatar
                .frame(width: 96, height: 96)
                .clipShape(Circle())
                .accessibilityHidden(true)
            Text(profile.name)
                .font(.system(.title2, design: .rounded, weight: .heavy))
                .foregroundStyle(Theme.text)
            Text(profile.email)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Theme.muted)
            if profile.role == .admin {
                Text("Administrateur")
                    .font(.caption.weight(.heavy))
                    .foregroundStyle(Theme.primary)
                    .padding(.horizontal, 12).padding(.vertical, 5)
                    .background(Theme.primarySoft, in: Capsule())
            }
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
    }

    @ViewBuilder
    private var avatar: some View {
        if let image = profile.image, let url = URL(string: image) {
            AsyncImage(url: url) { loaded in
                loaded.resizable().scaledToFill()
            } placeholder: {
                initialsAvatar
            }
        } else {
            initialsAvatar
        }
    }

    private var initialsAvatar: some View {
        Circle().fill(Theme.primary)
            .overlay {
                Text(initials)
                    .font(.system(size: 34, weight: .heavy, design: .rounded))
                    .foregroundStyle(Theme.onPrimary)
            }
    }
}

// MARK: - Statistiques

private struct ProfileStatsGrid: View {
    let stats: ProfileStats

    var body: some View {
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible())], spacing: 12) {
            StatTile(value: stats.outingsCount, label: "Sorties", symbol: "figure.walk")
            StatTile(value: stats.favoritesCount, label: "Favoris", symbol: "heart")
            StatTile(value: stats.upcomingReservationsCount, label: "Réservations à venir", symbol: "ticket")
            StatTile(value: stats.organizedEventsCount, label: "Événements organisés", symbol: "calendar")
        }
    }
}

private struct StatTile: View {
    let value: Int
    let label: String
    let symbol: String

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Image(systemName: symbol)
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(Theme.primary)
                .accessibilityHidden(true)
            Text(value, format: .number)
                .font(.system(.title, design: .rounded, weight: .heavy))
                .foregroundStyle(Theme.text)
            Text(label)
                .font(.footnote.weight(.semibold))
                .foregroundStyle(Theme.muted)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: 24))
        .overlay(RoundedRectangle(cornerRadius: 24).stroke(Theme.border))
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Informations

private struct ProfileDetails: View {
    let profile: MeProfile

    var body: some View {
        VStack(spacing: 0) {
            DetailRow(symbol: "mappin.and.ellipse", label: "Ville", value: profile.city ?? "Non renseignée")
            Divider().overlay(Theme.border)
            DetailRow(symbol: "envelope", label: "Email", value: profile.emailVerified ? "Vérifié" : "Non vérifié")
            Divider().overlay(Theme.border)
            DetailRow(symbol: "eye", label: "Profil public", value: profile.publicProfile ? "Oui" : "Non")
            Divider().overlay(Theme.border)
            DetailRow(
                symbol: "calendar", label: "Membre depuis",
                value: profile.createdAt.formatted(.dateTime.month(.wide).year())
            )
        }
        .padding(.horizontal, 16)
        .background(Theme.surface, in: RoundedRectangle(cornerRadius: 24))
        .overlay(RoundedRectangle(cornerRadius: 24).stroke(Theme.border))
    }
}

private struct DetailRow: View {
    let symbol: String
    let label: String
    let value: String

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: symbol)
                .foregroundStyle(Theme.primary)
                .frame(width: 24)
                .accessibilityHidden(true)
            Text(label).foregroundStyle(Theme.muted)
            Spacer()
            Text(value).foregroundStyle(Theme.text).multilineTextAlignment(.trailing)
        }
        .font(.subheadline.weight(.semibold))
        .padding(.vertical, 14)
        .accessibilityElement(children: .combine)
    }
}

#Preview {
    struct Sample: ProfileAPI {
        func fetchProfile() async throws -> MeProfile {
            MeProfile(
                id: "1", name: "Alice Martin", email: "alice@example.com", emailVerified: true, image: nil,
                role: .user, status: .active, createdAt: .now, updatedAt: .now, city: "Valence", publicProfile: true,
                stats: ProfileStats(outingsCount: 14, favoritesCount: 5, upcomingReservationsCount: 3, organizedEventsCount: 0)
            )
        }
    }
    return NavigationStack { ProfileView(api: Sample(), auth: AuthStore(api: URLSessionAuthAPI())) }
}
