import { useEffect, useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import apiClient from '../../api/client';
import { parseApiError } from '../../utils/errors';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';

const STATUS_BADGE = {
  PRESENT: 'emerald',
  LATE: 'amber',
  ABSENT: 'rose',
};

export default function StudentAttendancePage() {
  const [summary, setSummary] = useState(null);
  const [records, setRecords] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [sumRes, recRes] = await Promise.all([
          apiClient.get('/attendance/my_summary/'),
          apiClient.get('/attendance/'),
        ]);
        if (active) {
          setSummary(sumRes.data);
          setRecords(recRes.data);
        }
      } catch (err) {
        if (active) setError(parseApiError(err, 'Failed to load attendance data.').message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const subjects = summary?.subjects || [];
  const filteredRecords = selectedCourse
    ? records.filter((r) => String(r.course) === String(selectedCourse))
    : records;

  const getPctBarColor = (pct, hasRecords) => {
    if (!hasRecords) return 'bg-slate-300';
    if (pct >= 75) return 'bg-emerald-500';
    if (pct >= 60) return 'bg-amber-500';
    return 'bg-rose-500';
  };

  const getPctBadgeVariant = (pct, hasRecords) => {
    if (!hasRecords) return 'slate';
    if (pct >= 75) return 'emerald';
    if (pct >= 60) return 'amber';
    return 'rose';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Attendance</h1>
          <p className="mt-1 text-sm text-slate-500">
            View your attendance percentage per subject and daily attendance history.
          </p>
        </div>
        {summary && (
          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-xs">
            <span className="text-xs font-medium text-slate-500">Overall Attendance</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900">
                {summary.overall_percentage}%
              </span>
              <span className="text-xs text-slate-500">
                ({summary.attended_classes}/{summary.total_classes} classes)
              </span>
            </div>
          </div>
        )}
      </div>

      <Alert type="error" message={error} onClose={() => setError('')} />

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : subjects.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No attendance data yet"
          description="You will see subject-wise attendance percentages once you are enrolled in courses."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {subjects.map((sub) => (
              <div
                key={sub.course_id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-indigo-600">{sub.course_code}</span>
                    <h2 className="mt-0.5 text-base font-semibold text-slate-900">
                      {sub.course_title}
                    </h2>
                  </div>
                  <Badge variant={getPctBadgeVariant(sub.percentage, sub.has_records)}>
                    {sub.has_records ? `${sub.percentage}%` : 'No classes'}
                  </Badge>
                </div>

                <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${getPctBarColor(
                      sub.percentage,
                      sub.has_records
                    )}`}
                    style={{ width: `${sub.has_records ? Math.min(100, sub.percentage) : 0}%` }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Present: <strong className="text-emerald-700">{sub.present_count}</strong> •
                    Late: <strong className="text-amber-700">{sub.late_count}</strong> •
                    Absent: <strong className="text-rose-700">{sub.absent_count}</strong>
                  </span>
                  <span>Total: {sub.total_classes}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-semibold text-slate-900">Daily Attendance Log</h2>
              <select
                value={selectedCourse}
                onChange={(e) => setSelectedCourse(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 sm:w-64"
              >
                <option value="">All Enrolled Subjects</option>
                {subjects.map((sub) => (
                  <option key={sub.course_id} value={sub.course_id}>
                    {sub.course_code} — {sub.course_title}
                  </option>
                ))}
              </select>
            </div>

            {filteredRecords.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                No attendance sessions recorded for this selection yet.
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                      <tr>
                        <th className="px-5 py-3">Date</th>
                        <th className="px-5 py-3">Subject</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRecords.map((rec) => (
                        <tr key={rec.id} className="hover:bg-slate-50/50">
                          <td className="px-5 py-3.5 font-medium text-slate-800">{rec.date}</td>
                          <td className="px-5 py-3.5">
                            <span className="font-semibold text-slate-900">{rec.course_code}</span>{' '}
                            <span className="text-slate-500">— {rec.course_title}</span>
                          </td>
                          <td className="px-5 py-3.5">
                            <Badge variant={STATUS_BADGE[rec.status] || 'slate'}>
                              {rec.status}
                            </Badge>
                          </td>
                          <td className="px-5 py-3.5 text-slate-500">{rec.remarks || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
