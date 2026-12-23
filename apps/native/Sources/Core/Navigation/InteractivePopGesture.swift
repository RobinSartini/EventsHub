import SwiftUI
import UIKit

extension View {
    /// Garde le retour par balayage depuis le bord gauche sur un écran qui masque la barre de navigation.
    func interactivePopGestureEnabled() -> some View {
        background(InteractivePopGestureEnabler().accessibilityHidden(true))
    }
}

private struct InteractivePopGestureEnabler: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> PopGestureController { PopGestureController() }
    func updateUIViewController(_ controller: PopGestureController, context: Context) {}
}

/// UIKit refuse le geste quand la barre est masquée : la décision vient du délégué interne du
/// `interactivePopGestureRecognizer`. Ce contrôleur le remplace tant que l'écran est affiché, puis le rend.
private final class PopGestureController: UIViewController, UIGestureRecognizerDelegate {
    private weak var recognizer: UIGestureRecognizer?
    private weak var previousDelegate: UIGestureRecognizerDelegate?

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard let recognizer = navigationController?.interactivePopGestureRecognizer, recognizer.delegate !== self else { return }
        previousDelegate = recognizer.delegate
        self.recognizer = recognizer
        recognizer.delegate = self
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        guard let recognizer, recognizer.delegate === self else { return }
        recognizer.delegate = previousDelegate
        self.recognizer = nil
    }

    func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
        // Sur l'écran racine, un geste accepté sans rien à dépiler fige la pile de navigation.
        (navigationController?.viewControllers.count ?? 0) > 1
    }
}
