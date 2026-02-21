from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status
import logging

logger = logging.getLogger('django')

def custom_exception_handler(exc, context):
    # Call REST framework's default exception handler first,
    # to get the standard error response.
    response = exception_handler(exc, context)

    if response is not None:
        # Standardize the response format
        response.data = {
            'status': 'error',
            'code': response.status_code,
            'message': response.data.get('detail', 'An error occurred'),
            'errors': response.data if isinstance(response.data, dict) and 'detail' not in response.data else None
        }
    else:
        # For non-DRF exceptions (500 errors)
        logger.error(f"Unhandled Exception: {str(exc)}", exc_info=True)
        return Response({
            'status': 'error',
            'code': 500,
            'message': 'A server error occurred. Please try again later.',
            'errors': str(exc) if hasattr(exc, 'message') else None
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    return response
