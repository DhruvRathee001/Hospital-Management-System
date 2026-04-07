import json
import time

from redis import Redis


class MemoryCache:
    def __init__(self):
        self._store = {}
        self.backend_name = "memory"

    def get(self, key):
        entry = self._store.get(key)
        if not entry:
            return None
        expires_at, value = entry
        if expires_at and expires_at < time.time():
            self._store.pop(key, None)
            return None
        return value

    def setex(self, key, ttl, value):
        expires_at = time.time() + ttl if ttl else None
        self._store[key] = (expires_at, value)

    def delete(self, key):
        self._store.pop(key, None)

    def keys(self, pattern):
        prefix = pattern.rstrip("*")
        return [key for key in self._store if key.startswith(prefix)]


class CacheService:
    def __init__(self, app):
        self.ttl = app.config["CACHE_DEFAULT_TIMEOUT"]
        self.client = self._build_client(app.config["REDIS_URL"])

    def _build_client(self, url):
        try:
            client = Redis.from_url(url, decode_responses=True)
            client.ping()
            client.backend_name = "redis"
            return client
        except Exception:
            return MemoryCache()

    @property
    def backend_name(self):
        return getattr(self.client, "backend_name", "redis")

    def get_json(self, key):
        value = self.client.get(key)
        return json.loads(value) if value else None

    def set_json(self, key, data, ttl=None):
        self.client.setex(key, ttl or self.ttl, json.dumps(data, default=str))

    def delete(self, key):
        self.client.delete(key)

    def clear_prefix(self, prefix):
        pattern = f"{prefix}*"
        for key in self.client.keys(pattern):
            self.client.delete(key)
