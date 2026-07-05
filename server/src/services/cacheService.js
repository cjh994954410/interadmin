/**
 * Lightweight in-memory TTL cache for stats endpoints.
 * Reduces DB load on frequent Dashboard refreshes.
 */
const NodeCache = require("node-cache");

// Short TTL: data feels real-time while blocking rapid-fire duplicate queries
const statsCache = new NodeCache({ stdTTL: 10, checkperiod: 15 });

function getOrSet(key, ttlSeconds, fn) {
  const cached = statsCache.get(key);
  if (cached !== undefined) return cached;
  const promise = fn();
  // Cache the promise so concurrent requests share one in-flight query
  statsCache.set(key, promise, ttlSeconds);
  promise.then(
    (val) => statsCache.set(key, val, ttlSeconds),
    () => statsCache.del(key), // evict on error so next request retries
  );
  return promise;
}

module.exports = { getOrSet };
