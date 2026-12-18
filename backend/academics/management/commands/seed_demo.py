from datetime import date, timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from academics.models import (
    Announcement,
    Attendance,
    Course,
    Department,
    Enrollment,
    Grade,
)
from accounts.models import FacultyProfile, StudentProfile, User


class Command(BaseCommand):
    help = 'Seed realistic demo data for the College Management System.'

    @transaction.atomic
    def handle(self, *args, **options):
        admin_user, created = User.objects.get_or_create(
            username='admin',
            defaults={
                'email': 'admin@campus.edu',
                'first_name': 'College',
                'last_name': 'Administrator',
                'role': User.Role.ADMIN,
                'is_staff': True,
                'is_superuser': True,
            },
        )
        if created:
            admin_user.set_password('admin123')
            admin_user.save()

        cse, _ = Department.objects.get_or_create(
            code='CSE',
            defaults={
                'name': 'Computer Science & Engineering',
                'description': 'Algorithms, software systems, databases, and AI.',
            },
        )
        ece, _ = Department.objects.get_or_create(
            code='ECE',
            defaults={
                'name': 'Electronics & Communication',
                'description': 'Embedded systems, VLSI, and signal processing.',
            },
        )

        faculty_specs = [
            ('faculty1', 'prof.sharma@campus.edu', 'Ananya', 'Sharma', 'FAC-101', cse, 'Associate Professor'),
            ('faculty2', 'prof.verma@campus.edu', 'Rajesh', 'Verma', 'FAC-102', ece, 'Assistant Professor'),
        ]
        faculty_profiles = []
        for uname, email, fname, lname, emp_id, dept, desig in faculty_specs:
            u, u_created = User.objects.get_or_create(
                username=uname,
                defaults={
                    'email': email,
                    'first_name': fname,
                    'last_name': lname,
                    'role': User.Role.FACULTY,
                },
            )
            if u_created:
                u.set_password('faculty123')
                u.save()
            fp, _ = FacultyProfile.objects.get_or_create(
                user=u,
                defaults={
                    'employee_id': emp_id,
                    'department': dept,
                    'designation': desig,
                },
            )
            faculty_profiles.append(fp)

        student_specs = [
            ('student1', 'aarav@campus.edu', 'Aarav', 'Patel', 'CSE2024001', cse, 4),
            ('student2', 'diya@campus.edu', 'Diya', 'Nair', 'CSE2024002', cse, 4),
            ('student3', 'kabir@campus.edu', 'Kabir', 'Mehta', 'CSE2024003', cse, 4),
            ('student4', 'sneha@campus.edu', 'Sneha', 'Reddy', 'ECE2024001', ece, 3),
        ]
        student_profiles = []
        for uname, email, fname, lname, roll, dept, sem in student_specs:
            u, u_created = User.objects.get_or_create(
                username=uname,
                defaults={
                    'email': email,
                    'first_name': fname,
                    'last_name': lname,
                    'role': User.Role.STUDENT,
                },
            )
            if u_created:
                u.set_password('student123')
                u.save()
            sp, _ = StudentProfile.objects.get_or_create(
                user=u,
                defaults={
                    'roll_number': roll,
                    'department': dept,
                    'semester': sem,
                },
            )
            student_profiles.append(sp)

        cs301, _ = Course.objects.get_or_create(
            code='CS301',
            defaults={
                'title': 'Database Management Systems',
                'department': cse,
                'faculty': faculty_profiles[0],
                'credits': 4,
                'semester': 4,
                'description': 'Relational algebra, SQL, indexing, and transactions.',
            },
        )
        cs302, _ = Course.objects.get_or_create(
            code='CS302',
            defaults={
                'title': 'Operating Systems',
                'department': cse,
                'faculty': faculty_profiles[0],
                'credits': 4,
                'semester': 4,
                'description': 'Processes, concurrency, memory management, and file systems.',
            },
        )
        ec201, _ = Course.objects.get_or_create(
            code='EC201',
            defaults={
                'title': 'Digital Signal Processing',
                'department': ece,
                'faculty': faculty_profiles[1],
                'credits': 3,
                'semester': 3,
                'description': 'Discrete-time signals, FFT, and filter design.',
            },
        )

        for sp in student_profiles[:3]:
            Enrollment.objects.get_or_create(course=cs301, student=sp)
            Enrollment.objects.get_or_create(course=cs302, student=sp)
        Enrollment.objects.get_or_create(course=ec201, student=student_profiles[3])
        Enrollment.objects.get_or_create(course=ec201, student=student_profiles[0])

        today = date.today()
        sample_days = [today - timedelta(days=offset) for offset in (4, 3, 2, 1)]
        for idx, d in enumerate(sample_days):
            for st_idx, sp in enumerate(student_profiles[:3]):
                st_status = (
                    Attendance.Status.ABSENT
                    if (st_idx == 0 and idx == 1)
                    else (Attendance.Status.LATE if (st_idx == 1 and idx == 2) else Attendance.Status.PRESENT)
                )
                Attendance.objects.get_or_create(
                    course=cs301,
                    student=sp,
                    date=d,
                    defaults={
                        'status': st_status,
                        'marked_by': faculty_profiles[0].user,
                    },
                )
            Attendance.objects.get_or_create(
                course=cs302,
                student=student_profiles[0],
                date=d,
                defaults={
                    'status': Attendance.Status.PRESENT,
                    'marked_by': faculty_profiles[0].user,
                },
            )

        sample_grades = [
            (cs301, student_profiles[0], 'Midterm Exam', Decimal('44.00'), Decimal('50.00')),
            (cs301, student_profiles[0], 'Lab Assignment 1', Decimal('19.00'), Decimal('20.00')),
            (cs301, student_profiles[1], 'Midterm Exam', Decimal('41.00'), Decimal('50.00')),
            (cs302, student_profiles[0], 'Midterm Exam', Decimal('46.00'), Decimal('50.00')),
            (ec201, student_profiles[0], 'Quiz 1', Decimal('17.00'), Decimal('20.00')),
            (ec201, student_profiles[3], 'Quiz 1', Decimal('18.50'), Decimal('20.00')),
        ]
        for course, sp, assessment, score, max_score in sample_grades:
            Grade.objects.get_or_create(
                course=course,
                student=sp,
                assessment_name=assessment,
                defaults={
                    'score': score,
                    'max_score': max_score,
                    'uploaded_by': course.faculty.user if course.faculty else admin_user,
                },
            )

        Announcement.objects.get_or_create(
            title='Mid-Semester Examination Schedule Published',
            defaults={
                'content': 'Mid-semester exams begin next Monday at 9:30 AM. Please carry your student ID card to the examination hall.',
                'target_role': Announcement.TargetRole.ALL,
                'is_pinned': True,
                'created_by': admin_user,
            },
        )
        Announcement.objects.get_or_create(
            title='Faculty Grade Submission Reminder',
            defaults={
                'content': 'All faculty members are requested to upload Midterm Exam scores by Friday 5:00 PM.',
                'target_role': Announcement.TargetRole.FACULTY,
                'is_pinned': False,
                'created_by': admin_user,
            },
        )
        Announcement.objects.get_or_create(
            title='CSE Hackathon Registrations Open',
            defaults={
                'content': 'Computer Science students can register teams of up to 4 members for the Annual Campus Hackathon.',
                'target_role': Announcement.TargetRole.STUDENT,
                'department': cse,
                'is_pinned': False,
                'created_by': admin_user,
            },
        )

        self.stdout.write(
            self.style.SUCCESS(
                'Demo data seeded! Logins: admin/admin123, faculty1/faculty123, student1/student123'
            )
        )
