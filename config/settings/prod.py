from .base import *

# Production-specific settings
DEBUG = False

# Static files storage for production
STATICFILES_STORAGE = 'whitenoise.storage.CompressedManifestStaticFilesStorage'

# Database is already handled by base.py via env.db()
# and other security settings are now in base.py.
