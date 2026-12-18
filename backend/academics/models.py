from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models


class Department(models.Model):
    """Academic department within the college."""

    name = models.CharField(max_length=120, unique=True)
    code = models.CharField(max_length=20, unique=True)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['code']

    def __str__(self):
        return f'{self.code} - {self.name}'


class Course(models.Model):
    """Course offered by a department and taught by a faculty member."""

    code = models.CharField(max_length=20, unique=True)
    title = models.CharField(max_length=150)
    department = models.ForeignKey(
        Department,
        on_delete=models.CASCADE,
        related_name='courses',
    )
    faculty = models.ForeignKey(
        'accounts.FacultyProfile',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='courses',
    )
    credits = models.PositiveSmallIntegerField(default=3)
    semester = models.PositiveSmallIntegerField(default=1)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['code']

    def __str__(self):
        return f'{self.code} - {self.title}'


class Enrollment(models.Model):
    """Links a student to an enrolled course."""

    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name='enrollments',
    )
    student = models.ForeignKey(
        'accounts.StudentProfile',
        on_delete=models.CASCADE,
        related_name='enrollments',
    )
    enrolled_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['course__code', 'student__roll_number']
        constraints = [
            models.UniqueConstraint(
                fields=['course', 'student'],
                name='unique_course_student_enrollment',
            )
        ]

    def __str__(self):
        return f'{self.student.roll_number} -> {self.course.code}'


class Attendance(models.Model):
    """Daily student attendance record for a course."""

    class Status(models.TextChoices):
        PRESENT = 'PRESENT', 'Present'
        ABSENT = 'ABSENT', 'Absent'
        LATE = 'LATE', 'Late'

    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name='attendance_records',
    )
    student = models.ForeignKey(
        'accounts.StudentProfile',
        on_delete=models.CASCADE,
        related_name='attendance_records',
    )
    date = models.DateField()
    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.PRESENT,
    )
    remarks = models.CharField(max_length=255, blank=True)
    marked_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='marked_attendance',
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-date', 'student__roll_number']
        constraints = [
            models.UniqueConstraint(
                fields=['course', 'student', 'date'],
                name='unique_daily_course_attendance',
            )
        ]

    def __str__(self):
        return f'{self.course.code} | {self.student.roll_number} | {self.date}: {self.status}'


def compute_letter_grade(score, max_score):
    """Calculate standard letter grade from score and max_score."""
    if not max_score or max_score <= 0:
        return 'N/A'
    pct = (float(score) / float(max_score)) * 100
    if pct >= 90:
        return 'A+'
    if pct >= 80:
        return 'A'
    if pct >= 70:
        return 'B+'
    if pct >= 60:
        return 'B'
    if pct >= 50:
        return 'C'
    if pct >= 40:
        return 'D'
    return 'F'


class Grade(models.Model):
    """Assessment grade for a student in a course."""

    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name='grades',
    )
    student = models.ForeignKey(
        'accounts.StudentProfile',
        on_delete=models.CASCADE,
        related_name='grades',
    )
    assessment_name = models.CharField(max_length=100)
    score = models.DecimalField(max_digits=6, decimal_places=2)
    max_score = models.DecimalField(max_digits=6, decimal_places=2, default=100)
    letter_grade = models.CharField(max_length=5, blank=True)
    remarks = models.CharField(max_length=255, blank=True)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='uploaded_grades',
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['course__code', 'student__roll_number', 'assessment_name']
        constraints = [
            models.UniqueConstraint(
                fields=['course', 'student', 'assessment_name'],
                name='unique_course_student_assessment',
            )
        ]

    def clean(self):
        if self.max_score <= 0:
            raise ValidationError({'max_score': 'Max score must be greater than 0.'})
        if self.score < 0 or self.score > self.max_score:
            raise ValidationError({'score': 'Score must be between 0 and max score.'})

    def save(self, *args, **kwargs):
        if not self.letter_grade:
            self.letter_grade = compute_letter_grade(self.score, self.max_score)
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.course.code} | {self.student.roll_number} | {self.assessment_name}: {self.score}/{self.max_score}'


class Announcement(models.Model):
    """Notice or announcement posted by Admin for specific roles or departments."""

    class TargetRole(models.TextChoices):
        ALL = 'ALL', 'Everyone'
        FACULTY = 'FACULTY', 'Faculty Only'
        STUDENT = 'STUDENT', 'Students Only'

    title = models.CharField(max_length=200)
    content = models.TextField()
    target_role = models.CharField(
        max_length=20,
        choices=TargetRole.choices,
        default=TargetRole.ALL,
    )
    department = models.ForeignKey(
        Department,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='announcements',
    )
    is_pinned = models.BooleanField(default=False)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='announcements',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-is_pinned', '-created_at']

    def __str__(self):
        return f'[{self.target_role}] {self.title}'
