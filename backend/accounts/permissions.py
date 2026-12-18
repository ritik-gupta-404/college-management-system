from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import User


class IsAdminRole(BasePermission):
    """Allows access only to users with the ADMIN role."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role == User.Role.ADMIN or request.user.is_superuser)
        )


class IsFacultyRole(BasePermission):
    """Allows access only to users with the FACULTY role."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == User.Role.FACULTY
        )


class IsStudentRole(BasePermission):
    """Allows access only to users with the STUDENT role."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == User.Role.STUDENT
        )


class IsAdminOrReadOnly(BasePermission):
    """Allows read access to any authenticated user; writes only to Admin."""

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in SAFE_METHODS:
            return True
        return request.user.role == User.Role.ADMIN or request.user.is_superuser


class IsAdminOrFaculty(BasePermission):
    """Allows access to Admin or Faculty users."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (
                request.user.role in (User.Role.ADMIN, User.Role.FACULTY)
                or request.user.is_superuser
            )
        )
