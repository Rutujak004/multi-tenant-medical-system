from .base import *

# Using DEBUG and ALLOWED_HOSTS from .env via base.py

# Local specific settings
EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
