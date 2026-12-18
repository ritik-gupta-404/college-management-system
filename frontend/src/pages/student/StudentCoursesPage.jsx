import { useEffect, useState } from 'react';
import { BookOpen, UserCheck } from 'lucide-react';
import apiClient from '../../api/client';
import { parseApiError } from '../../utils/errors';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';

export default function StudentCoursesPage() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiClient
      .get('/courses/')
      .then((res) => {
        if (active) setCourses(res.data);
      })
      .catch((err) => {
        if (active) setError(parseApiError(err, 'Failed to load enrolled courses.').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Enrolled Courses</h1>
        <p className="mt-1 text-sm text-slate-500">
          Subjects you are currently enrolled in for this academic term.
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
          title="No enrolled courses"
          description="You are not enrolled in any courses yet. Contact your academic administrator."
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
                    {course.department_code} • {course.credits} Credits
                  </Badge>
                </div>
                <h2 className="mt-3 text-lg font-semibold text-slate-900">{course.title}</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {course.description || 'No description provided.'}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <UserCheck className="h-3.5 w-3.5 text-indigo-600" />
                  {course.faculty_name || 'Faculty TBD'}
                </span>
                <span>Semester {course.semester}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
