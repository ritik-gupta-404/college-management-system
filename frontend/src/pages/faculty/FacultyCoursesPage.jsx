import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, BookOpen, CalendarCheck, Users } from 'lucide-react';
import apiClient from '../../api/client';
import { parseApiError } from '../../utils/errors';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';

export default function FacultyCoursesPage() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [rosterCourse, setRosterCourse] = useState(null);
  const [rosterStudents, setRosterStudents] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient
      .get('/courses/')
      .then((res) => {
        if (active) setCourses(res.data);
      })
      .catch((err) => {
        if (active) setError(parseApiError(err, 'Failed to load assigned courses.').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openRoster = async (course) => {
    setRosterCourse(course);
    setRosterLoading(true);
    try {
      const res = await apiClient.get(`/courses/${course.id}/students/`);
      setRosterStudents(res.data);
    } catch (err) {
      setError(parseApiError(err, 'Failed to load course roster.').message);
      setRosterCourse(null);
    } finally {
      setRosterLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Assigned Courses</h1>
        <p className="mt-1 text-sm text-slate-500">
          Review your assigned subjects, student rosters, and jump straight to attendance or grading.
        </p>
      </div>

      <Alert type="error" message={error} onClose={() => setError('')} />

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No courses assigned yet"
          description="Ask an administrator to assign you as the instructor for one or more courses."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {courses.map((course) => (
            <div
              key={course.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="indigo">{course.code}</Badge>
                  <Badge variant="slate">
                    {course.department_code} • Sem {course.semester}
                  </Badge>
                </div>
                <h2 className="mt-3 text-lg font-semibold text-slate-900">{course.title}</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {course.description || 'No course description provided.'}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => openRoster(course)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>{course.enrolled_count} Students</span>
                </button>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/faculty/attendance?course=${course.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <CalendarCheck className="h-3.5 w-3.5" />
                    <span>Attendance</span>
                  </Link>
                  <Link
                    to={`/faculty/grades?course=${course.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Award className="h-3.5 w-3.5" />
                    <span>Grades</span>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(rosterCourse)}
        onClose={() => setRosterCourse(null)}
        title={`Enrolled Students — ${rosterCourse?.code || ''}`}
        subtitle={rosterCourse?.title}
      >
        {rosterLoading ? (
          <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
        ) : rosterStudents.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No students are currently enrolled in this course.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {rosterStudents.map((st) => (
              <div key={st.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{st.full_name}</p>
                  <p className="text-xs text-slate-500">{st.email || `@${st.username}`}</p>
                </div>
                <Badge variant="sky">{st.roll_number}</Badge>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
