from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from academics.models import Department

from .models import FacultyProfile, StudentProfile, User


class UserMeSerializer(serializers.ModelSerializer):
    """Serializes the currently authenticated user along with role profile metadata."""

    full_name = serializers.CharField(read_only=True)
    profile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'first_name',
            'last_name',
            'full_name',
            'role',
            'profile',
        ]

    def get_profile(self, obj):
        if obj.role == User.Role.FACULTY and hasattr(obj, 'faculty_profile'):
            fp = obj.faculty_profile
            return {
                'id': fp.id,
                'employee_id': fp.employee_id,
                'designation': fp.designation,
                'phone': fp.phone,
                'department_id': fp.department_id,
                'department_name': fp.department.name if fp.department else None,
                'department_code': fp.department.code if fp.department else None,
            }
        if obj.role == User.Role.STUDENT and hasattr(obj, 'student_profile'):
            sp = obj.student_profile
            return {
                'id': sp.id,
                'roll_number': sp.roll_number,
                'semester': sp.semester,
                'phone': sp.phone,
                'department_id': sp.department_id,
                'department_name': sp.department.name if sp.department else None,
                'department_code': sp.department.code if sp.department else None,
            }
        return None


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Issues JWT tokens and attaches serialized user info."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['role'] = user.role
        token['username'] = user.username
        token['full_name'] = user.full_name
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data['user'] = UserMeSerializer(self.user).data
        return data


class BaseAccountProfileSerializer(serializers.ModelSerializer):
    """Shared user-account creation and update logic for Faculty and Student profiles."""

    username = serializers.CharField(source='user.username')
    password = serializers.CharField(write_only=True, required=False, min_length=6)
    email = serializers.EmailField(source='user.email', required=False, allow_blank=True)
    first_name = serializers.CharField(source='user.first_name')
    last_name = serializers.CharField(source='user.last_name', required=False, allow_blank=True)
    full_name = serializers.CharField(source='user.full_name', read_only=True)
    is_active = serializers.BooleanField(source='user.is_active', default=True)
    department_name = serializers.CharField(source='department.name', read_only=True)
    department_code = serializers.CharField(source='department.code', read_only=True)
    department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all(),
        required=False,
        allow_null=True,
    )

    role_value = None

    def validate_username(self, value):
        qs = User.objects.filter(username__iexact=value)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.user_id)
        if qs.exists():
            raise serializers.ValidationError('A user with this username already exists.')
        return value

    def validate(self, attrs):
        if self.instance is None:
            user_data = attrs.get('user', {})
            if not attrs.get('password'):
                raise serializers.ValidationError(
                    {'password': 'Password is required when creating an account.'}
                )
            if not user_data.get('first_name'):
                raise serializers.ValidationError(
                    {'first_name': 'First name is required.'}
                )
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        user_data = validated_data.pop('user')
        password = validated_data.pop('password')
        user = User.objects.create_user(
            username=user_data['username'],
            password=password,
            email=user_data.get('email', ''),
            first_name=user_data.get('first_name', ''),
            last_name=user_data.get('last_name', ''),
            is_active=user_data.get('is_active', True),
            role=self.role_value,
        )
        return self.Meta.model.objects.create(user=user, **validated_data)

    @transaction.atomic
    def update(self, instance, validated_data):
        user_data = validated_data.pop('user', {})
        password = validated_data.pop('password', None)
        user = instance.user
        for field in ('username', 'email', 'first_name', 'last_name', 'is_active'):
            if field in user_data:
                setattr(user, field, user_data[field])
        if password:
            user.set_password(password)
        user.save()

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        return instance


class FacultySerializer(BaseAccountProfileSerializer):
    """Serializer for managing Faculty accounts and profiles."""

    role_value = User.Role.FACULTY

    class Meta:
        model = FacultyProfile
        fields = [
            'id',
            'username',
            'password',
            'email',
            'first_name',
            'last_name',
            'full_name',
            'is_active',
            'employee_id',
            'department',
            'department_name',
            'department_code',
            'designation',
            'phone',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class StudentSerializer(BaseAccountProfileSerializer):
    """Serializer for managing Student accounts and profiles."""

    role_value = User.Role.STUDENT

    class Meta:
        model = StudentProfile
        fields = [
            'id',
            'username',
            'password',
            'email',
            'first_name',
            'last_name',
            'full_name',
            'is_active',
            'roll_number',
            'department',
            'department_name',
            'department_code',
            'semester',
            'phone',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']

    def validate_semester(self, value):
        if value < 1 or value > 12:
            raise serializers.ValidationError('Semester must be between 1 and 12.')
        return value
