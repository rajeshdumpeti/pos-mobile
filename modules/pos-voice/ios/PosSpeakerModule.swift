import AVFoundation
import ExpoModulesCore

/// Says one short sentence with the iPhone's own voice. Nothing is sent, stored or logged.
public class PosSpeakerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PosSpeaker")

    AsyncFunction("speak") { (text: String) async in
      await PosSpeaker.shared.speak(text)
    }

    AsyncFunction("stop") { () async in
      await PosSpeaker.shared.stop()
    }

    OnAppEntersBackground {
      Task { await PosSpeaker.shared.stop() }
    }

    OnDestroy {
      Task { await PosSpeaker.shared.stop() }
    }
  }
}

/// One voice for the whole app. Main-actor isolated, like the microphone session.
@MainActor
final class PosSpeaker: NSObject, AVSpeechSynthesizerDelegate {
  static let shared = PosSpeaker()

  private let synthesizer = AVSpeechSynthesizer()
  /// Set by the microphone session. While it listens, POS never speaks into it.
  private(set) var microphoneIsOn = false

  private override init() {
    super.init()
    synthesizer.delegate = self
  }

  func microphone(isOn: Bool) {
    microphoneIsOn = isOn
    if isOn { stop() }
  }

  func speak(_ text: String) {
    guard !microphoneIsOn, !text.isEmpty else { return }
    stop()
    let session = AVAudioSession.sharedInstance()
    do {
      // Ambient: the silent switch keeps it quiet. Music gets lower for a moment and goes on.
      try session.setCategory(.ambient, mode: .default, options: [.duckOthers])
      try session.setActive(true)
    } catch {
      return
    }
    let utterance = AVSpeechUtterance(string: text)
    utterance.voice = Self.bestVoice()
    utterance.postUtteranceDelay = 0.2
    synthesizer.speak(utterance)
  }

  func stop() {
    if synthesizer.isSpeaking { synthesizer.stopSpeaking(at: .immediate) }
  }

  /// A better voice the person downloaded in the iPhone's settings, otherwise the normal one.
  private static func bestVoice() -> AVSpeechSynthesisVoice? {
    AVSpeechSynthesisVoice.speechVoices()
      .filter { $0.language == "en-US" && $0.quality != .default }
      .max { $0.quality.rawValue < $1.quality.rawValue }
      ?? AVSpeechSynthesisVoice(language: "en-US")
  }

  /// Gives the music its loudness back. Never touches a session the microphone is using.
  private func release() {
    guard !microphoneIsOn, !synthesizer.isSpeaking else { return }
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  nonisolated func speechSynthesizer(
    _ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance
  ) {
    Task { @MainActor in PosSpeaker.shared.release() }
  }

  nonisolated func speechSynthesizer(
    _ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance
  ) {
    Task { @MainActor in PosSpeaker.shared.release() }
  }
}
