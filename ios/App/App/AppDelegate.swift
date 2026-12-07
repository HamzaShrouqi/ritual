import UIKit
import Capacitor
import AVFoundation

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        installReminderSounds()
        return true
    }

    /// iOS only plays notification sounds from the app's top folder or Library/Sounds.
    /// The tones ship inside public/ (with the web code), so copy each
    /// public/tone-NAME.wav to Library/Sounds/reminder-NAME.wav on every launch.
    private func installReminderSounds() {
        let fm = FileManager.default
        guard let publicDir = Bundle.main.resourceURL?.appendingPathComponent("public"),
              let library = fm.urls(for: .libraryDirectory, in: .userDomainMask).first,
              let files = try? fm.contentsOfDirectory(atPath: publicDir.path) else { return }
        let sounds = library.appendingPathComponent("Sounds")
        try? fm.createDirectory(at: sounds, withIntermediateDirectories: true)
        for file in files where file.hasPrefix("tone-") && file.hasSuffix(".wav") {
            let target = sounds.appendingPathComponent("reminder-" + file.dropFirst("tone-".count))
            try? fm.removeItem(at: target)
            try? fm.copyItem(at: publicDir.appendingPathComponent(file), to: target)
        }
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}

/// iOS 27 requires apps to start through a "scene". The scene loads Main.storyboard
/// (Capacitor's web view) into its window, as declared in Info.plist.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {

    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard scene is UIWindowScene else { return }
        // Pass along a link the app was opened with (keeps Capacitor's URL handling working).
        if let context = connectionOptions.urlContexts.first {
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: context.url, options: [:])
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        guard let context = URLContexts.first else { return }
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: context.url, options: [:])
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })
    }
}

/// The app's main screen: Capacitor's web view plus our own small native plugin.
class AppViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(TonePlayerPlugin())
    }
}

/// Plays a reminder tone preview with iOS's own audio player (more reliable than
/// web audio, and it plays even when the side switch is on silent, because she
/// tapped to hear it). mixWithOthers: never stops music that is already playing.
@objc(TonePlayerPlugin)
public class TonePlayerPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TonePlayerPlugin"
    public let jsName = "TonePlayer"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "play", returnType: CAPPluginReturnPromise)]
    private var player: AVAudioPlayer?

    @objc func play(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), name.hasPrefix("tone-"), name.hasSuffix(".wav"),
              let url = Bundle.main.resourceURL?.appendingPathComponent("public").appendingPathComponent(name) else {
            call.reject("Unknown tone")
            return
        }
        DispatchQueue.main.async {
            do {
                let session = AVAudioSession.sharedInstance()
                try session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
                try session.setActive(true)
                let player = try AVAudioPlayer(contentsOf: url)
                player.volume = 1
                player.play()
                self.player = player
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }
}
