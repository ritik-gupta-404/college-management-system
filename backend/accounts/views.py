from django.db import transaction
from django.db.models import Q
from rest_framework import permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import FacultyProfile, StudentProfile, User
from .permissions import IsAdminOrFaculty, IsAdminRole
from .serializers import (
    CustomTokenObtainPairSerializer,
    FacultySerializer,
    StudentSerializer,
    UserMeSerializer,
)


class CustomTokenObtainPairView(TokenObtainPairView):
    """Authenticates a user and returns JWT tokens plus user profile data."""

    serializer_class = CustomTokenObtainPairSerializer
    permission_classes = [permissions.AllowAny]


class CurrentUserView(APIView):
    """Returns details for the currently authenticated user."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserMeSerializer(request.user).data, status=status.HTTP_200_OK)


class FacultyViewSet(viewsets.ModelViewSet):
    """Admin CRUD for faculty members; read-only list for authenticated users."""

    serializer_class = FacultySerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [permissions.IsAuthenticated()]
        return [IsAdminRole()]

    def get_queryset(self):
        qs = FacultyProfile.objects.select_related('user', 'department').all()
        department_id = self.request.query_params.get('department')
        search = self.request.query_params.get('search')
        if department_id:
            qs = qs.filter(department_id=department_id)
        if search:
            qs = qs.filter(
                Q(employee_id__icontains=search)
                | Q(user__first_name__icontains=search)
                | Q(user__last_name__icontains=search)
                | Q(user__username__icontains=search)
            )
        return qs

    @transaction.atomic
    def perform_destroy(self, instance):
        user = instance.user
        instance.delete()
        user.delete()


class StudentViewSet(viewsets.ModelViewSet):
    """Admin CRUD for students; Faculty can view students."""

    serializer_class = StudentSerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [IsAdminOrFaculty()]
        return [IsAdminRole()]

    def get_queryset(self):
        qs = StudentProfile.objects.select_related('user', 'department').all()
        department_id = self.request.query_params.get('department')
        semester = self.request.query_params.get('semester')
        search = self.request.query_params.get('search')
        if department_id:
            qs = qs.filter(department_id=department_id)
        if semester:
            qs = qs.filter(semester=semester)
        if search:
            qs = qs.filter(
                Q(roll_number__icontains=search)
                | Q(user__first_name__icontains=search)
                | Q(user__last_name__icontains=search)
                | Q(user__username__icontains=search)
            )
        return qs

    @transaction.atomic
    def perform_destroy(self, instance):
        user = instance.user
        instance.delete()
        user.delete()
