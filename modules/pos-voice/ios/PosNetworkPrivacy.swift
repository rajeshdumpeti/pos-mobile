import ExpoModulesCore
import Foundation

/// A URL cache that never stores or returns anything.
///
/// VOICE-QA-09: iOS wrote API responses (including saved item titles) and the matching request
/// objects (including the Authorization header) to `Library/Caches/<bundle>/Cache.db`, even
/// though every response carried `Cache-Control: no-store`. Setting capacities to zero is not
/// enough, because the loader can still write rows before evicting them. This subclass drops
/// every store call, so nothing from an API response reaches the disk or memory cache.
final class PosNoStoreURLCache: URLCache, @unchecked Sendable {
  override func storeCachedResponse(_ cachedResponse: CachedURLResponse, for request: URLRequest) {}
  override func storeCachedResponse(_ cachedResponse: CachedURLResponse, for dataTask: URLSessionDataTask) {}
  override func cachedResponse(for request: URLRequest) -> CachedURLResponse? { nil }
  override func getCachedResponse(
    for dataTask: URLSessionDataTask,
    completionHandler: @escaping @Sendable (CachedURLResponse?) -> Void
  ) {
    completionHandler(nil)
  }
}

enum PosNetworkPrivacy {
  private static let purgedKey = "pos.network-cache-purged.v1"

  /// Replaces the shared cache before React Native creates its URLSession (which reads it).
  /// On the first launch after this change it also deletes the cache files written earlier.
  static func apply() {
    URLCache.shared.removeAllCachedResponses()
    URLCache.shared = PosNoStoreURLCache(memoryCapacity: 0, diskCapacity: 0, directory: nil)
    purgeOldFilesOnce()
  }

  private static func purgeOldFilesOnce() {
    let defaults = UserDefaults.standard
    guard !defaults.bool(forKey: purgedKey) else { return }
    let manager = FileManager.default
    if let caches = manager.urls(for: .cachesDirectory, in: .userDomainMask).first,
      let bundle = Bundle.main.bundleIdentifier
    {
      let directory = caches.appendingPathComponent(bundle, isDirectory: true)
      for name in ["Cache.db", "Cache.db-wal", "Cache.db-shm", "fsCachedData"] {
        try? manager.removeItem(at: directory.appendingPathComponent(name))
      }
    }
    defaults.set(true, forKey: purgedKey)
  }
}

/// Runs as early as Expo allows, before any other app delegate code and before JavaScript.
public class PosNetworkPrivacySubscriber: ExpoAppDelegateSubscriber {
  @MainActor
  public func subscriberDidRegister() {
    PosNetworkPrivacy.apply()
  }
}
