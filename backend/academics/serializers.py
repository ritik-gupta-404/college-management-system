from rest_framework import serializers

from accounts.models import FacultyProfile, StudentProfile

from .models import (
    Announcement,
    Attendance,
    Course,
    Department,
    Enrollment,
    Grade,
    compute_letter_grade,
)


class DepartmentSerializer(serializers.ModelSerializer):
    """Serializer for academic departments with summary counts."""

    course_count = serializers.IntegerField(source='courses.count', read_only=True)
    faculty_count = serializers.IntegerField(source='faculty_members.count', read_only=True)
    student_count = serializers.IntegerField(source='students.count', read_only=True)

    class Meta:
        model = Department
        fields = [
            'id',
            'name',
            'code',
            'description',
            'course_count',
            'faculty_count',
            'student_count',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']

    def validate_code(self, value):
        return value.strip().upper()


class CourseSerializer(serializers.ModelSerializer):
    """Serializer for courses with department, faculty, and enrollment metadata."""

    department_name = serializers.CharField(source='department.name', read_only=True)
    department_code = serializers.CharField(source='department.code', read_only=True)
    faculty_name = serializers.SerializerMethodField()
    faculty_employee_id = serializers.CharField(
        source='faculty.employee_id',
        read_only=True,
        default=None,
    )
    enrolled_count = serializers.IntegerField(source='enrollments.count', read_only=True)
    enrolled_student_ids = serializers.SerializerMethodField()

    class Meta:
        model = Course
        fields = [
            'id',
            'code',
            'title',
            'department',
            'department_name',
            'department_code',
            'faculty',
            'faculty_name',
            'faculty_employee_id',
            'credits',
            'semester',
            'description',
            'enrolled_count',
            'enrolled_student_ids',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']

    def get_faculty_name(self, obj):
        if obj.faculty:
            return obj.faculty.user.full_name
        return None

    def get_enrolled_student_ids(self, obj):
        return list(obj.enrollments.values_list('student_id', flat=True))

    def validate_code(self, value):
        return value.strip().upper()

    def validate_credits(self, value):
        if value < 1 or value > 10:
            raise serializers.ValidationError('Credits must be between 1 and 10.')
        return value

    def validate_semester(self, value):
        if value < 1 or value > 12:
            raise serializers.ValidationError('Semester must be between 1 and 12.')
        return value


class CourseEnrollSerializer(serializers.Serializer):
    """Validates student IDs for course enrollment or unenrollment."""

    student_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=False,
    )


class AttendanceSerializer(serializers.ModelSerializer):
    """Serializer for daily attendance records."""

    course_code = serializers.CharField(source='course.code', read_only=True)
    course_title = serializers.CharField(source='course.title', read_only=True)
    student_name = serializers.CharField(source='student.user.full_name', read_only=True)
    student_roll_number = serializers.CharField(source='student.roll_number', read_only=True)
    marked_by_name = serializers.CharField(
        source='marked_by.full_name',
        read_only=True,
        default=None,
    )

    class Meta:
        model = Attendance
        fields = [
            'id',
            'course',
            'course_code',
            'course_title',
            'student',
            'student_name',
            'student_roll_number',
            'date',
            'status',
            'remarks',
            'marked_by',
            'marked_by_name',
            'updated_at',
        ]
        read_only_fields = ['id', 'marked_by', 'updated_at']


class AttendanceRecordInputSerializer(serializers.Serializer):
    """Single student attendance item inside a bulk mark request."""

    student = serializers.IntegerField(min_value=1)
    status = serializers.ChoiceField(choices=Attendance.Status.choices)
    remarks = serializers.CharField(max_length=255, required=False, allow_blank=True, default='')


class BulkAttendanceSerializer(serializers.Serializer):
    """Validates bulk daily attendance submission for a course."""

    course = serializers.PrimaryKeyRelatedField(queryset=Course.objects.all())
    date = serializers.DateField()
    records = AttendanceRecordInputSerializer(many=True, allow_empty=False)


class GradeSerializer(serializers.ModelSerializer):
    """Serializer for student assessment grades."""

    course_code = serializers.CharField(source='course.code', read_only=True)
    course_title = serializers.CharField(source='course.title', read_only=True)
    student_name = serializers.CharField(source='student.user.full_name', read_only=True)
    student_roll_number = serializers.CharField(source='student.roll_number', read_only=True)
    percentage = serializers.SerializerMethodField()

    class Meta:
        model = Grade
        fields = [
            'id',
            'course',
            'course_code',
            'course_title',
            'student',
            'student_name',
            'student_roll_number',
            'assessment_name',
            'score',
            'max_score',
            'percentage',
            'letter_grade',
            'remarks',
            'uploaded_by',
            'updated_at',
        ]
        read_only_fields = ['id', 'uploaded_by', 'updated_at']

    def get_percentage(self, obj):
        if not obj.max_score:
            return 0.0
        return round((float(obj.score) / float(obj.max_score)) * 100, 1)

    def validate(self, attrs):
        course = attrs.get('course') or (self.instance.course if self.instance else None)
        student = attrs.get('student') or (self.instance.student if self.instance else None)
        score = attrs.get('score') if 'score' in attrs else (self.instance.score if self.instance else None)
        max_score = (
            attrs.get('max_score')
            if 'max_score' in attrs
            else (self.instance.max_score if self.instance else 100)
        )

        if max_score is not None and max_score <= 0:
            raise serializers.ValidationError({'max_score': 'Max score must be greater than 0.'})
        if score is not None and (score < 0 or (max_score is not None and score > max_score)):
            raise serializers.ValidationError(
                {'score': 'Score must be between 0 and max score.'}
            )

        if course and student:
            if not Enrollment.objects.filter(course=course, student=student).exists():
                raise serializers.ValidationError(
                    {'student': 'This student is not enrolled in the selected course.'}
                )

        if score is not None and max_score is not None and not attrs.get('letter_grade'):
            attrs['letter_grade'] = compute_letter_grade(score, max_score)

        return attrs


class GradeRecordInputSerializer(serializers.Serializer):
    """Single student grade item inside a bulk grade upload request."""

    student = serializers.IntegerField(min_value=1)
    score = serializers.DecimalField(max_digits=6, decimal_places=2, min_value=0)
    letter_grade = serializers.CharField(max_length=5, required=False, allow_blank=True, default='')
    remarks = serializers.CharField(max_length=255, required=False, allow_blank=True, default='')


class BulkGradeSerializer(serializers.Serializer):
    """Validates bulk grade upload for an assessment in a course."""

    course = serializers.PrimaryKeyRelatedField(queryset=Course.objects.all())
    assessment_name = serializers.CharField(max_length=100)
    max_score = serializers.DecimalField(max_digits=6, decimal_places=2, min_value=1)
    records = GradeRecordInputSerializer(many=True, allow_empty=False)

    def validate(self, attrs):
        max_score = attrs['max_score']
        for rec in attrs['records']:
            if rec['score'] > max_score:
                raise serializers.ValidationError(
                    {'records': f"Score {rec['score']} exceeds max score {max_score}."}
                )
        return attrs


class AnnouncementSerializer(serializers.ModelSerializer):
    """Serializer for college and department announcements."""

    department_name = serializers.CharField(
        source='department.name',
        read_only=True,
        default=None,
    )
    department_code = serializers.CharField(
        source='department.code',
        read_only=True,
        default=None,
    )
    created_by_name = serializers.CharField(
        source='created_by.full_name',
        read_only=True,
        default=None,
    )

    class Meta:
        model = Announcement
        fields = [
            'id',
            'title',
            'content',
            'target_role',
            'department',
            'department_name',
            'department_code',
            'is_pinned',
            'created_by',
            'created_by_name',
            'created_at',
        ]
        read_only_fields = ['id', 'created_by', 'created_at']
