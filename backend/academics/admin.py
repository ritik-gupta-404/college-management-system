from django.contrib import admin

from .models import Announcement, Attendance, Course, Department, Enrollment, Grade


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ('code', 'name', 'created_at')
    search_fields = ('code', 'name')


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ('code', 'title', 'department', 'faculty', 'credits', 'semester')
    list_filter = ('department', 'semester')
    search_fields = ('code', 'title')


@admin.register(Enrollment)
class EnrollmentAdmin(admin.ModelAdmin):
    list_display = ('course', 'student', 'enrolled_at')
    list_filter = ('course',)


@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ('course', 'student', 'date', 'status', 'marked_by')
    list_filter = ('course', 'date', 'status')


@admin.register(Grade)
class GradeAdmin(admin.ModelAdmin):
    list_display = ('course', 'student', 'assessment_name', 'score', 'max_score', 'letter_grade')
    list_filter = ('course', 'letter_grade')


@admin.register(Announcement)
class AnnouncementAdmin(admin.ModelAdmin):
    list_display = ('title', 'target_role', 'department', 'is_pinned', 'created_at')
    list_filter = ('target_role', 'is_pinned', 'department')
