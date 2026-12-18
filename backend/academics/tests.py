from datetime import date
from decimal import Decimal

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import FacultyProfile, StudentProfile, User

from .models import Announcement, Course, Department, Enrollment


class CollegeManagementAPITests(APITestCase):
    def setUp(self):
        self.admin_user = User.objects.create_user(
            username='admin_test',
            password='password123',
            first_name='Admin',
            last_name='User',
            role=User.Role.ADMIN,
        )
        self.dept_cse = Department.objects.create(
            name='Computer Science',
            code='CSE',
            description='CS Dept',
        )
        self.dept_ece = Department.objects.create(
            name='Electronics',
            code='ECE',
            description='ECE Dept',
        )

        self.fac1_user = User.objects.create_user(
            username='fac1',
            password='password123',
            first_name='Alice',
            last_name='Prof',
            role=User.Role.FACULTY,
        )
        self.fac1 = FacultyProfile.objects.create(
            user=self.fac1_user,
            employee_id='EMP01',
            department=self.dept_cse,
        )

        self.fac2_user = User.objects.create_user(
            username='fac2',
            password='password123',
            first_name='Bob',
            last_name='Prof',
            role=User.Role.FACULTY,
        )
        self.fac2 = FacultyProfile.objects.create(
            user=self.fac2_user,
            employee_id='EMP02',
            department=self.dept_ece,
        )

        self.stu1_user = User.objects.create_user(
            username='stu1',
            password='password123',
            first_name='Charlie',
            last_name='Student',
            role=User.Role.STUDENT,
        )
        self.stu1 = StudentProfile.objects.create(
            user=self.stu1_user,
            roll_number='ROLL01',
            department=self.dept_cse,
            semester=4,
        )

        self.course_cs = Course.objects.create(
            code='CS101',
            title='Algorithms',
            department=self.dept_cse,
            faculty=self.fac1,
            credits=4,
            semester=4,
        )
        self.course_ec = Course.objects.create(
            code='EC101',
            title='Circuits',
            department=self.dept_ece,
            faculty=self.fac2,
            credits=3,
            semester=4,
        )
        Enrollment.objects.create(course=self.course_cs, student=self.stu1)

    def test_jwt_login_returns_role_and_user(self):
        res = self.client.post(
            '/api/auth/login/',
            {'username': 'stu1', 'password': 'password123'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('access', res.data)
        self.assertEqual(res.data['user']['role'], 'STUDENT')
        self.assertEqual(res.data['user']['profile']['roll_number'], 'ROLL01')

    def test_admin_can_create_department_and_student(self):
        self.client.force_authenticate(user=self.admin_user)
        dept_res = self.client.post(
            '/api/departments/',
            {'name': 'Mechanical Engineering', 'code': 'me', 'description': 'Mech'},
            format='json',
        )
        self.assertEqual(dept_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(dept_res.data['code'], 'ME')

        stu_res = self.client.post(
            '/api/students/',
            {
                'username': 'stu_new',
                'password': 'password123',
                'first_name': 'Neha',
                'last_name': 'Kapoor',
                'email': 'neha@campus.edu',
                'roll_number': 'ROLL99',
                'department': dept_res.data['id'],
                'semester': 2,
            },
            format='json',
        )
        self.assertEqual(stu_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(stu_res.data['roll_number'], 'ROLL99')

    def test_student_cannot_create_department_or_mark_attendance(self):
        self.client.force_authenticate(user=self.stu1_user)
        res = self.client.post(
            '/api/departments/',
            {'name': 'Civil', 'code': 'CE'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        att_res = self.client.post(
            '/api/attendance/bulk_mark/',
            {
                'course': self.course_cs.id,
                'date': str(date.today()),
                'records': [{'student': self.stu1.id, 'status': 'PRESENT'}],
            },
            format='json',
        )
        self.assertEqual(att_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_faculty_attendance_and_student_percentage_calculation(self):
        self.client.force_authenticate(user=self.fac1_user)

        # Faculty cannot mark attendance for another faculty's course
        forbidden_res = self.client.post(
            '/api/attendance/bulk_mark/',
            {
                'course': self.course_ec.id,
                'date': '2026-10-01',
                'records': [{'student': self.stu1.id, 'status': 'PRESENT'}],
            },
            format='json',
        )
        self.assertEqual(forbidden_res.status_code, status.HTTP_403_FORBIDDEN)

        # Mark 3 days: 2 PRESENT, 1 ABSENT -> 66.7%
        for d, st in [
            ('2026-10-01', 'PRESENT'),
            ('2026-10-02', 'PRESENT'),
            ('2026-10-03', 'ABSENT'),
        ]:
            res = self.client.post(
                '/api/attendance/bulk_mark/',
                {
                    'course': self.course_cs.id,
                    'date': d,
                    'records': [{'student': self.stu1.id, 'status': st}],
                },
                format='json',
            )
            self.assertEqual(res.status_code, status.HTTP_200_OK)

        # Check student summary
        self.client.force_authenticate(user=self.stu1_user)
        summary_res = self.client.get('/api/attendance/my_summary/')
        self.assertEqual(summary_res.status_code, status.HTTP_200_OK)
        self.assertEqual(summary_res.data['overall_percentage'], 66.7)
        self.assertEqual(len(summary_res.data['subjects']), 1)
        self.assertEqual(summary_res.data['subjects'][0]['present_count'], 2)
        self.assertEqual(summary_res.data['subjects'][0]['absent_count'], 1)

    def test_faculty_grade_upload_and_student_view(self):
        self.client.force_authenticate(user=self.fac1_user)
        bad_res = self.client.post(
            '/api/grades/',
            {
                'course': self.course_cs.id,
                'student': self.stu1.id,
                'assessment_name': 'Quiz',
                'score': '120.00',
                'max_score': '100.00',
            },
            format='json',
        )
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

        ok_res = self.client.post(
            '/api/grades/bulk_upload/',
            {
                'course': self.course_cs.id,
                'assessment_name': 'Final Exam',
                'max_score': '100.00',
                'records': [{'student': self.stu1.id, 'score': '88.00'}],
            },
            format='json',
        )
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)

        self.client.force_authenticate(user=self.stu1_user)
        grades_res = self.client.get('/api/grades/')
        self.assertEqual(grades_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(grades_res.data), 1)
        self.assertEqual(grades_res.data[0]['letter_grade'], 'A')
        self.assertEqual(Decimal(grades_res.data[0]['score']), Decimal('88.00'))

    def test_announcement_role_filtering(self):
        Announcement.objects.create(
            title='Faculty Only',
            content='Meeting',
            target_role=Announcement.TargetRole.FACULTY,
            created_by=self.admin_user,
        )
        Announcement.objects.create(
            title='Student Only',
            content='Exam',
            target_role=Announcement.TargetRole.STUDENT,
            created_by=self.admin_user,
        )
        self.client.force_authenticate(user=self.stu1_user)
        res = self.client.get('/api/announcements/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        titles = [a['title'] for a in res.data]
        self.assertEqual(titles, ['Student Only'])
