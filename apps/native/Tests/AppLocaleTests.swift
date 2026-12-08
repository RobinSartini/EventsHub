import Foundation
import Testing
@testable import EventsHub

@Suite struct AppLocaleTests {
    @Test func appBundleResolvesToFrench() {
        #expect(Bundle.main.preferredLocalizations.first == "fr")
    }

    @Test func systemFormattersUseFrench() {
        #expect(Locale.current.language.languageCode == .french)
    }
}
