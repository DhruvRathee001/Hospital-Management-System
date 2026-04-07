from flask_sqlalchemy import SQLAlchemy


db = SQLAlchemy()


class CacheProxy:
    def __init__(self):
        self.service = None

    def init_app(self, app):
        from .caching import CacheService

        self.service = CacheService(app)

    @property
    def backend_name(self):
        return self.service.backend_name if self.service else "uninitialized"

    def get_json(self, key):
        return self.service.get_json(key) if self.service else None

    def set_json(self, key, data, ttl=None):
        if self.service:
            self.service.set_json(key, data, ttl)

    def delete(self, key):
        if self.service:
            self.service.delete(key)

    def clear_prefix(self, prefix):
        if self.service:
            self.service.clear_prefix(prefix)

    def __bool__(self):
        return self.service is not None


cache_service = CacheProxy()
