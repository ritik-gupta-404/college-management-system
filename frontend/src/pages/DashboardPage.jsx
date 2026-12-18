import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CalendarCheck,
  GraduationCap,
  Megaphone,
  Pin,
  Users,
} from 'lucide-react';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { parseApiError } from '../utils/errors';
import Alert from '../components/ui/Alert';
import Badge from '../components/ui/Badge';
import StatCard from '../components/ui/StatCard';

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await apiClient.get('/dashboard/summary/');
        if (active) setSummary(res.data);
      } catch (err) {
        if (active) setError(parseApiError(err, 'Failed to load dashboard data.').message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const metrics = summary?.metrics || {};
  const announcements = summary?.recent_announcements || [];

  const quickActions =
    user?.role === 'ADMIN'
      ? [
          { to: '/admin/departments', label: 'Manage Departments', desc: 'Add or update academic departments' },
          { to: '/admin/courses', label: 'Courses & Enrollment', desc: 'Assign faculty and enroll students' },
          { to: '/admin/students', label: 'Manage Students', desc: 'Register new students or update profiles' },
          { to: '/admin/announcements', label: 'Post Announcement', desc: 'Publish campus-wide or role notices' },
        ]
      : user?.role === 'FACULTY'
        ? [
            { to: '/faculty/courses', label: 'View Assigned Courses', desc: 'Check course details and student rosters' },
            { to: '/faculty/attendance', label: 'Mark Daily Attendance', desc: 'Record today’s presence per subject' },
            { to: '/faculty/grades', label: 'Upload Grades', desc: 'Enter or update assessment scores' },
          ]
        : [
            { to: '/student/courses', label: 'Enrolled Courses', desc: 'View your active subjects and faculty' },
            { to: '/student/attendance', label: 'Attendance Percentage', desc: 'Check attendance standing per subject' },
            { to: '/student/grades', label: 'Grade Report', desc: 'Inspect your scores and letter grades' },
          ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-indigo-700 px-6 py-6 text-white shadow-sm">
        <p className="text-xs font-semibold tracking-wider text-indigo-100 uppercase">
          {user?.role} Portal
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">
          Hello, {user?.full_name}
        </h1>
        <p className="mt-1 text-sm text-indigo-100">
          {user?.role === 'ADMIN' && 'Manage departments, courses, faculty, students, and announcements from one place.'}
          {user?.role === 'FACULTY' && 'Review your assigned courses, mark daily attendance, and upload assessment grades.'}
          {user?.role === 'STUDENT' && 'Track your enrolled courses, subject-wise attendance percentage, grades, and notices.'}
        </p>
      </div>

      {error && <Alert type="error" message={error} />}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : (
        <>
          {user?.role === 'ADMIN' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <StatCard label="Departments" value={metrics.departments ?? 0} icon={Building2} accent="indigo" />
              <StatCard label="Courses" value={metrics.courses ?? 0} icon={BookOpen} accent="sky" />
              <StatCard label="Faculty" value={metrics.faculty ?? 0} icon={Users} accent="emerald" />
              <StatCard label="Students" value={metrics.students ?? 0} icon={GraduationCap} accent="amber" />
              <StatCard label="Announcements" value={metrics.announcements ?? 0} icon={Megaphone} accent="rose" />
            </div>
          )}

          {user?.role === 'FACULTY' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Assigned Courses" value={metrics.assigned_courses ?? 0} icon={BookOpen} accent="indigo" />
              <StatCard label="Enrolled Students" value={metrics.total_students ?? 0} icon={GraduationCap} accent="sky" />
              <StatCard label="Attendance Marked" value={metrics.attendance_records ?? 0} icon={CalendarCheck} accent="emerald" />
              <StatCard label="Grades Uploaded" value={metrics.grades_uploaded ?? 0} icon={Award} accent="amber" />
            </div>
          )}

          {user?.role === 'STUDENT' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Enrolled Courses" value={metrics.enrolled_courses ?? 0} icon={BookOpen} accent="indigo" />
              <StatCard
                label="Overall Attendance"
                value={`${metrics.overall_attendance ?? 0}%`}
                icon={CalendarCheck}
                accent={(metrics.overall_attendance ?? 0) >= 75 ? 'emerald' : 'amber'}
                subtitle="Target: 75% minimum"
              />
              <StatCard label="Graded Assessments" value={metrics.grade_count ?? 0} icon={Award} accent="sky" />
              <StatCard
                label="Average Score"
                value={`${metrics.average_grade_percentage ?? 0}%`}
                icon={GraduationCap}
                accent="emerald"
              />
            </div>
          )}
        </>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-1">
          <h2 className="text-base font-semibold text-slate-900">Quick Actions</h2>
          <div className="space-y-2.5">
            {quickActions.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-indigo-300 hover:shadow-sm"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 group-hover:text-indigo-700">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">{item.desc}</p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
              </Link>
            ))}
          </div>
        </div>

        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Recent Announcements</h2>
            <Link
              to={user?.role === 'ADMIN' ? '/admin/announcements' : '/announcements'}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View all
            </Link>
          </div>
          {announcements.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No announcements posted yet.
            </div>
          ) : (
            <div className="space-y-3">
              {announcements.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {item.is_pinned && <Pin className="h-3.5 w-3.5 text-indigo-600" />}
                      <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="indigo">{item.target_role}</Badge>
                      {item.department_code && <Badge variant="slate">{item.department_code}</Badge>}
                    </div>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.content}</p>
                  <p className="mt-2 text-xs text-slate-400">
                    Posted {new Date(item.created_at).toLocaleDateString()}
                    {item.created_by_name ? ` by ${item.created_by_name}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
