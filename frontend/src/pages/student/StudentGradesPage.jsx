import { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import apiClient from '../../api/client';
import { parseApiError } from '../../utils/errors';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';

export default function StudentGradesPage() {
  const [grades, setGrades] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiClient
      .get('/grades/')
      .then((res) => {
        if (active) setGrades(res.data);
      })
      .catch((err) => {
        if (active) setError(parseApiError(err, 'Failed to load grades.').message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const uniqueCourses = Array.from(
    new Map(
      grades.map((g) => [g.course, { id: g.course, code: g.course_code, title: g.course_title }])
    ).values()
  );

  const filteredGrades = selectedCourse
    ? grades.filter((g) => String(g.course) === String(selectedCourse))
    : grades;

  const avgPct =
    filteredGrades.length > 0
      ? (
          filteredGrades.reduce((sum, g) => sum + Number(g.percentage || 0), 0) /
          filteredGrades.length
        ).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Grades</h1>
          <p className="mt-1 text-sm text-slate-500">
            View assessment scores, percentages, and letter grades across your enrolled courses.
          </p>
        </div>
        {filteredGrades.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-xs">
            <span className="text-xs font-medium text-slate-500">Average Score</span>
            <p className="text-2xl font-bold text-slate-900">{avgPct}%</p>
          </div>
        )}
      </div>

      <Alert type="error" message={error} onClose={() => setError('')} />

      {uniqueCourses.length > 1 && (
        <div>
          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 sm:w-72"
          >
            <option value="">All Courses</option>
            {uniqueCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
      ) : filteredGrades.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No grades published yet"
          description="Your assessment scores and letter grades will appear here once faculty upload them."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Course</th>
                  <th className="px-5 py-3.5">Assessment</th>
                  <th className="px-5 py-3.5">Score</th>
                  <th className="px-5 py-3.5">Percentage</th>
                  <th className="px-5 py-3.5">Letter Grade</th>
                  <th className="px-5 py-3.5">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredGrades.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50/50">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-900">{g.course_title}</div>
                      <div className="text-xs font-medium text-indigo-600">{g.course_code}</div>
                    </td>
                    <td className="px-5 py-4 font-medium text-slate-700">{g.assessment_name}</td>
                    <td className="px-5 py-4 text-slate-700">
                      {g.score} / {g.max_score}
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900">{g.percentage}%</td>
                    <td className="px-5 py-4">
                      <Badge variant={g.letter_grade === 'F' ? 'rose' : 'emerald'}>
                        {g.letter_grade}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-slate-500">{g.remarks || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
