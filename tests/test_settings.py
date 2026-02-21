from config.settings.base import *

DEBUG = True
ALLOWED_HOSTS = ['*']

# Disable security settings for tests
SECURE_SSL_REDIRECT = False
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False

# Use a faster password hasher for tests
PASSWORD_HASHERS = [
    'django.contrib.auth.hashers.MD5PasswordHasher',
]

# Ensure middleware doesn't interfere with tests
IF_CSP_INSTALLED = False
if 'csp.middleware.CSPMiddleware' in MIDDLEWARE:
    MIDDLEWARE.remove('csp.middleware.CSPMiddleware')
