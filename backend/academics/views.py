from datetime import date as date_cls

from django.db import transaction
from django.db.models import Count, Q
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import FacultyProfile, StudentProfile, User
from accounts.permissions import IsAdminOrFaculty, IsAdminOrReadOnly, IsAdminRole
from accounts.serializers import StudentSerializer

from .models import (
    Announcement,
    Attendance,
    Course,
    Department,
    Enrollment,
    Grade,
    compute_letter_grade,
)
from .serializers import (
    AnnouncementSerializer,
    AttendanceSerializer,
    BulkAttendanceSerializer,
    BulkGradeSerializer,
    CourseEnrollSerializer,
    CourseSerializer,
    DepartmentSerializer,
    GradeSerializer,
)


def _assert_course_access_for_write(user, course):
    """Ensure only Admin or the assigned Faculty can modify course records."""
    if user.role == User.Role.ADMIN or user.is_superuser:
        return
    if user.role == User.Role.FACULTY and hasattr(user, 'faculty_profile'):
        if course.faculty_id == user.faculty_profile.id:
            return
    raise PermissionDenied('You do not have permission to modify records for this course.')


class DepartmentViewSet(viewsets.ModelViewSet):
    """Admin CRUD for academic departments; authenticated read access."""

    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        qs = Department.objects.all()
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(code__icontains=search))
        return qs


class CourseViewSet(viewsets.ModelViewSet):
    """Role-filtered course listing and Admin CRUD with student enrollment actions."""

    serializer_class = CourseSerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve', 'students'):
            return [permissions.IsAuthenticated()]
        return [IsAdminRole()]

    def get_queryset(self):
        user = self.request.user
        qs = Course.objects.select_related('department', 'faculty__user').prefetch_related(
            'enrollments'
        )

        if user.role == User.Role.FACULTY and hasattr(user, 'faculty_profile'):
            qs = qs.filter(faculty=user.faculty_profile)
        elif user.role == User.Role.STUDENT and hasattr(user, 'student_profile'):
            qs = qs.filter(enrollments__student=user.student_profile).distinct()

        department_id = self.request.query_params.get('department')
        semester = self.request.query_params.get('semester')
        search = self.request.query_params.get('search')
        if department_id:
            qs = qs.filter(department_id=department_id)
        if semester:
            qs = qs.filter(semester=semester)
        if search:
            qs = qs.filter(Q(code__icontains=search) | Q(title__icontains=search))
        return qs

    @action(detail=True, methods=['get'])
    def students(self, request, pk=None):
        """Return students enrolled in this course."""
        course = self.get_object()
        if request.user.role == User.Role.STUDENT:
            raise PermissionDenied('Students cannot view the full course roster.')
        student_ids = course.enrollments.values_list('student_id', flat=True)
        students = StudentProfile.objects.select_related('user', 'department').filter(
            id__in=student_ids
        )
        return Response(StudentSerializer(students, many=True).data)

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def enroll(self, request, pk=None):
        """Enroll one or more students in this course (Admin only)."""
        course = self.get_object()
        serializer = CourseEnrollSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        student_ids = serializer.validated_data['student_ids']

        students = StudentProfile.objects.filter(id__in=student_ids)
        found_ids = set(students.values_list('id', flat=True))
        missing = [sid for sid in student_ids if sid not in found_ids]
        if missing:
            raise ValidationError({'student_ids': f'Invalid student IDs: {missing}'})

        for student in students:
            Enrollment.objects.get_or_create(course=course, student=student)

        return Response(CourseSerializer(course).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def unenroll(self, request, pk=None):
        """Remove one or more students from this course (Admin only)."""
        course = self.get_object()
        serializer = CourseEnrollSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        student_ids = serializer.validated_data['student_ids']

        Enrollment.objects.filter(course=course, student_id__in=student_ids).delete()
        return Response(CourseSerializer(course).data, status=status.HTTP_200_OK)


class AttendanceViewSet(viewsets.ModelViewSet):
    """Manage daily attendance records, bulk marking, and student attendance summaries."""

    serializer_class = AttendanceSerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve', 'my_summary'):
            return [permissions.IsAuthenticated()]
        return [IsAdminOrFaculty()]

    def get_queryset(self):
        user = self.request.user
        qs = Attendance.objects.select_related(
            'course',
            'student__user',
            'marked_by',
        )

        if user.role == User.Role.FACULTY and hasattr(user, 'faculty_profile'):
            qs = qs.filter(course__faculty=user.faculty_profile)
        elif user.role == User.Role.STUDENT and hasattr(user, 'student_profile'):
            qs = qs.filter(student=user.student_profile)

        course_id = self.request.query_params.get('course')
        date_val = self.request.query_params.get('date')
        student_id = self.request.query_params.get('student')
        if course_id:
            qs = qs.filter(course_id=course_id)
        if date_val:
            qs = qs.filter(date=date_val)
        if student_id:
            qs = qs.filter(student_id=student_id)
        return qs

    def perform_create(self, serializer):
        course = serializer.validated_data['course']
        student = serializer.validated_data['student']
        _assert_course_access_for_write(self.request.user, course)
        if not Enrollment.objects.filter(course=course, student=student).exists():
            raise ValidationError({'student': 'Student is not enrolled in this course.'})
        serializer.save(marked_by=self.request.user)

    def perform_update(self, serializer):
        _assert_course_access_for_write(self.request.user, serializer.instance.course)
        serializer.save(marked_by=self.request.user)

    def perform_destroy(self, instance):
        _assert_course_access_for_write(self.request.user, instance.course)
        instance.delete()

    @action(detail=False, methods=['get'])
    def sheet(self, request):
        """Return enrolled students for a course and date with existing attendance status."""
        course_id = request.query_params.get('course')
        date_str = request.query_params.get('date') or str(date_cls.today())

        if not course_id:
            raise ValidationError({'course': 'Query parameter "course" is required.'})

        try:
            course = Course.objects.get(pk=course_id)
        except Course.DoesNotExist:
            raise ValidationError({'course': 'Course not found.'})

        _assert_course_access_for_write(request.user, course)

        enrollments = (
            Enrollment.objects.filter(course=course)
            .select_related('student__user', 'student__department')
            .order_by('student__roll_number')
        )
        existing_records = {
            rec.student_id: rec
            for rec in Attendance.objects.filter(course=course, date=date_str)
        }

        roster = []
        for enrollment in enrollments:
            st = enrollment.student
            rec = existing_records.get(st.id)
            roster.append(
                {
                    'student': st.id,
                    'roll_number': st.roll_number,
                    'student_name': st.user.full_name,
                    'semester': st.semester,
                    'status': rec.status if rec else Attendance.Status.PRESENT,
                    'remarks': rec.remarks if rec else '',
                    'is_marked': rec is not None,
                }
            )

        return Response(
            {
                'course': course.id,
                'course_code': course.code,
                'course_title': course.title,
                'date': date_str,
                'already_marked': len(existing_records) > 0,
                'roster': roster,
            }
        )

    @action(detail=False, methods=['post'])
    @transaction.atomic
    def bulk_mark(self, request):
        """Create or update daily attendance for multiple students in a course."""
        serializer = BulkAttendanceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        course = serializer.validated_data['course']
        target_date = serializer.validated_data['date']
        records = serializer.validated_data['records']

        _assert_course_access_for_write(request.user, course)

        enrolled_ids = set(
            Enrollment.objects.filter(course=course).values_list('student_id', flat=True)
        )
        invalid_students = [
            rec['student'] for rec in records if rec['student'] not in enrolled_ids
        ]
        if invalid_students:
            raise ValidationError(
                {
                    'records': f'Students {invalid_students} are not enrolled in {course.code}.'
                }
            )

        saved_count = 0
        for rec in records:
            Attendance.objects.update_or_create(
                course=course,
                student_id=rec['student'],
                date=target_date,
                defaults={
                    'status': rec['status'],
                    'remarks': rec.get('remarks', ''),
                    'marked_by': request.user,
                },
            )
            saved_count += 1

        return Response(
            {
                'detail': f'Attendance saved for {saved_count} student(s) on {target_date}.',
                'saved_count': saved_count,
                'date': str(target_date),
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=['get'])
    def my_summary(self, request):
        """Return subject-wise attendance percentage for the logged-in student."""
        user = request.user
        if user.role == User.Role.STUDENT and hasattr(user, 'student_profile'):
            student = user.student_profile
        elif user.role in (User.Role.ADMIN, User.Role.FACULTY) and request.query_params.get(
            'student'
        ):
            try:
                student = StudentProfile.objects.get(pk=request.query_params['student'])
            except StudentProfile.DoesNotExist:
                raise ValidationError({'student': 'Student not found.'})
        else:
            raise PermissionDenied('Only students can view personal attendance summaries.')

        enrollments = (
            Enrollment.objects.filter(student=student)
            .select_related('course__department', 'course__faculty__user')
            .order_by('course__code')
        )

        aggregates = (
            Attendance.objects.filter(student=student)
            .values('course_id')
            .annotate(
                total=Count('id'),
                present=Count('id', filter=Q(status=Attendance.Status.PRESENT)),
                late=Count('id', filter=Q(status=Attendance.Status.LATE)),
                absent=Count('id', filter=Q(status=Attendance.Status.ABSENT)),
            )
        )
        stats_by_course = {row['course_id']: row for row in aggregates}

        subjects = []
        total_all = 0
        attended_all = 0
        for enrollment in enrollments:
            course = enrollment.course
            stats = stats_by_course.get(course.id, {})
            total = stats.get('total', 0)
            present = stats.get('present', 0)
            late = stats.get('late', 0)
            absent = stats.get('absent', 0)
            attended = present + late
            percentage = round((attended / total) * 100, 1) if total > 0 else 0.0

            total_all += total
            attended_all += attended

            subjects.append(
                {
                    'course_id': course.id,
                    'course_code': course.code,
                    'course_title': course.title,
                    'department_code': course.department.code,
                    'faculty_name': course.faculty.user.full_name if course.faculty else None,
                    'credits': course.credits,
                    'total_classes': total,
                    'present_count': present,
                    'late_count': late,
                    'absent_count': absent,
                    'attended_count': attended,
                    'percentage': percentage,
                    'has_records': total > 0,
                }
            )

        overall_percentage = (
            round((attended_all / total_all) * 100, 1) if total_all > 0 else 0.0
        )

        return Response(
            {
                'overall_percentage': overall_percentage,
                'total_classes': total_all,
                'attended_classes': attended_all,
                'subjects': subjects,
            }
        )


class GradeViewSet(viewsets.ModelViewSet):
    """Manage student grades per course and assessment."""

    serializer_class = GradeSerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [permissions.IsAuthenticated()]
        return [IsAdminOrFaculty()]

    def get_queryset(self):
        user = self.request.user
        qs = Grade.objects.select_related('course', 'student__user', 'uploaded_by')

        if user.role == User.Role.FACULTY and hasattr(user, 'faculty_profile'):
            qs = qs.filter(course__faculty=user.faculty_profile)
        elif user.role == User.Role.STUDENT and hasattr(user, 'student_profile'):
            qs = qs.filter(student=user.student_profile)

        course_id = self.request.query_params.get('course')
        student_id = self.request.query_params.get('student')
        if course_id:
            qs = qs.filter(course_id=course_id)
        if student_id:
            qs = qs.filter(student_id=student_id)
        return qs

    def perform_create(self, serializer):
        course = serializer.validated_data['course']
        _assert_course_access_for_write(self.request.user, course)
        serializer.save(uploaded_by=self.request.user)

    def perform_update(self, serializer):
        course = serializer.validated_data.get('course', serializer.instance.course)
        _assert_course_access_for_write(self.request.user, course)
        serializer.save(uploaded_by=self.request.user)

    def perform_destroy(self, instance):
        _assert_course_access_for_write(self.request.user, instance.course)
        instance.delete()

    @action(detail=False, methods=['post'])
    @transaction.atomic
    def bulk_upload(self, request):
        """Create or update grades for an assessment across multiple enrolled students."""
        serializer = BulkGradeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        course = serializer.validated_data['course']
        assessment_name = serializer.validated_data['assessment_name'].strip()
        max_score = serializer.validated_data['max_score']
        records = serializer.validated_data['records']

        _assert_course_access_for_write(request.user, course)

        enrolled_ids = set(
            Enrollment.objects.filter(course=course).values_list('student_id', flat=True)
        )
        invalid_students = [
            rec['student'] for rec in records if rec['student'] not in enrolled_ids
        ]
        if invalid_students:
            raise ValidationError(
                {
                    'records': f'Students {invalid_students} are not enrolled in {course.code}.'
                }
            )

        saved_count = 0
        for rec in records:
            letter = rec.get('letter_grade') or compute_letter_grade(rec['score'], max_score)
            Grade.objects.update_or_create(
                course=course,
                student_id=rec['student'],
                assessment_name=assessment_name,
                defaults={
                    'score': rec['score'],
                    'max_score': max_score,
                    'letter_grade': letter,
                    'remarks': rec.get('remarks', ''),
                    'uploaded_by': request.user,
                },
            )
            saved_count += 1

        return Response(
            {
                'detail': f'Grades uploaded for {saved_count} student(s) in {assessment_name}.',
                'saved_count': saved_count,
            },
            status=status.HTTP_200_OK,
        )


def _announcements_for_user(user):
    """Filter announcements visible to the given user based on role and department."""
    qs = Announcement.objects.select_related('department', 'created_by')
    if user.role == User.Role.ADMIN or user.is_superuser:
        return qs
    if user.role == User.Role.FACULTY:
        dept_id = (
            user.faculty_profile.department_id if hasattr(user, 'faculty_profile') else None
        )
        qs = qs.filter(target_role__in=[Announcement.TargetRole.ALL, Announcement.TargetRole.FACULTY])
        if dept_id:
            qs = qs.filter(Q(department__isnull=True) | Q(department_id=dept_id))
        else:
            qs = qs.filter(department__isnull=True)
        return qs
    if user.role == User.Role.STUDENT:
        dept_id = (
            user.student_profile.department_id if hasattr(user, 'student_profile') else None
        )
        qs = qs.filter(target_role__in=[Announcement.TargetRole.ALL, Announcement.TargetRole.STUDENT])
        if dept_id:
            qs = qs.filter(Q(department__isnull=True) | Q(department_id=dept_id))
        else:
            qs = qs.filter(department__isnull=True)
        return qs
    return qs.none()


class AnnouncementViewSet(viewsets.ModelViewSet):
    """Admin CRUD for announcements; role-filtered read access for Faculty & Students."""

    serializer_class = AnnouncementSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        return _announcements_for_user(self.request.user)

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class DashboardSummaryView(APIView):
    """Role-specific overview metrics and recent announcements."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        recent_announcements = AnnouncementSerializer(
            _announcements_for_user(user)[:5], many=True
        ).data

        if user.role == User.Role.ADMIN or user.is_superuser:
            return Response(
                {
                    'role': 'ADMIN',
                    'metrics': {
                        'departments': Department.objects.count(),
                        'courses': Course.objects.count(),
                        'faculty': FacultyProfile.objects.count(),
                        'students': StudentProfile.objects.count(),
                        'announcements': Announcement.objects.count(),
                    },
                    'recent_announcements': recent_announcements,
                }
            )

        if user.role == User.Role.FACULTY and hasattr(user, 'faculty_profile'):
            fp = user.faculty_profile
            courses = Course.objects.filter(faculty=fp)
            course_ids = list(courses.values_list('id', flat=True))
            unique_students = (
                Enrollment.objects.filter(course_id__in=course_ids)
                .values('student_id')
                .distinct()
                .count()
            )
            return Response(
                {
                    'role': 'FACULTY',
                    'metrics': {
                        'assigned_courses': len(course_ids),
                        'total_students': unique_students,
                        'attendance_records': Attendance.objects.filter(
                            course_id__in=course_ids
                        ).count(),
                        'grades_uploaded': Grade.objects.filter(
                            course_id__in=course_ids
                        ).count(),
                    },
                    'recent_announcements': recent_announcements,
                }
            )

        if user.role == User.Role.STUDENT and hasattr(user, 'student_profile'):
            sp = user.student_profile
            enrolled_courses = Enrollment.objects.filter(student=sp).count()
            attendance_qs = Attendance.objects.filter(student=sp)
            total_classes = attendance_qs.count()
            attended = attendance_qs.filter(
                status__in=[Attendance.Status.PRESENT, Attendance.Status.LATE]
            ).count()
            overall_attendance = (
                round((attended / total_classes) * 100, 1) if total_classes > 0 else 0.0
            )
            grades = Grade.objects.filter(student=sp)
            grade_count = grades.count()
            avg_score = 0.0
            if grade_count > 0:
                percentages = [
                    (float(g.score) / float(g.max_score)) * 100
                    for g in grades
                    if g.max_score > 0
                ]
                if percentages:
                    avg_score = round(sum(percentages) / len(percentages), 1)

            return Response(
                {
                    'role': 'STUDENT',
                    'metrics': {
                        'enrolled_courses': enrolled_courses,
                        'overall_attendance': overall_attendance,
                        'grade_count': grade_count,
                        'average_grade_percentage': avg_score,
                    },
                    'recent_announcements': recent_announcements,
                }
            )

        return Response({'role': user.role, 'metrics': {}, 'recent_announcements': []})
