import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck, CheckCheck, Save } from 'lucide-react';
import apiClient from '../../api/client';
import { parseApiError } from '../../utils/errors';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import FormField, { inputClassName } from '../../components/ui/FormField';

const STATUS_OPTIONS = [
  { value: 'PRESENT', label: 'Present', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
  { value: 'LATE', label: 'Late', activeClass: 'bg-amber-500 text-white border-amber-500' },
  { value: 'ABSENT', label: 'Absent', activeClass: 'bg-rose-600 text-white border-rose-600' },
];

export default function MarkAttendancePage() {
  const [searchParams] = useSearchParams();
  const initialCourse = searchParams.get('course') || '';

  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(initialCourse);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState([]);
  const [alreadyMarked, setAlreadyMarked] = useState(false);

  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    apiClient
      .get('/courses/')
      .then((res) => {
        setCourses(res.data);
        if (!selectedCourse && res.data.length > 0) {
          setSelectedCourse(String(res.data[0].id));
        }
      })
      .catch((err) => setError(parseApiError(err, 'Failed to load courses.').message))
      .finally(() => setLoadingCourses(false));
  }, []);

  const loadSheet = useCallback(async () => {
    if (!selectedCourse || !selectedDate) return;
    setLoadingSheet(true);
    setError('');
    try {
      const res = await apiClient.get('/attendance/sheet/', {
        params: { course: selectedCourse, date: selectedDate },
      });
      setRoster(res.data.roster || []);
      setAlreadyMarked(Boolean(res.data.already_marked));
    } catch (err) {
      setError(parseApiError(err, 'Failed to load attendance sheet.').message);
      setRoster([]);
    } finally {
      setLoadingSheet(false);
    }
  }, [selectedCourse, selectedDate]);

  useEffect(() => {
    loadSheet();
  }, [loadSheet]);

  const updateRow = (studentId, patch) => {
    setRoster((prev) =>
      prev.map((row) => (row.student === studentId ? { ...row, ...patch } : row))
    );
  };

  const markAllPresent = () => {
    setRoster((prev) => prev.map((row) => ({ ...row, status: 'PRESENT' })));
  };

  const handleSave = async () => {
    if (!selectedCourse || !selectedDate || roster.length === 0) return;
    setError('');
    setSuccessMsg('');
    setSaving(true);
    try {
      const payload = {
        course: Number(selectedCourse),
        date: selectedDate,
        records: roster.map((row) => ({
          student: row.student,
          status: row.status,
          remarks: row.remarks || '',
        })),
      };
      const res = await apiClient.post('/attendance/bulk_mark/', payload);
      setSuccessMsg(res.data.detail || 'Attendance saved successfully.');
      setAlreadyMarked(true);
    } catch (err) {
      setError(parseApiError(err, 'Could not save attendance.').message);
    } finally {
      setSaving(false);
    }
  };

  const presentCount = roster.filter((r) => r.status === 'PRESENT').length;
  const lateCount = roster.filter((r) => r.status === 'LATE').length;
  const absentCount = roster.filter((r) => r.status === 'ABSENT').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Mark Daily Attendance</h1>
        <p className="mt-1 text-sm text-slate-500">
          Select an assigned course and date to record or update student attendance.
        </p>
      </div>

      <Alert type="error" message={error} onClose={() => setError('')} />
      <Alert type="success" message={successMsg} onClose={() => setSuccessMsg('')} />

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-2 lg:grid-cols-3">
        <FormField label="Course">
          <select
            value={selectedCourse}
            onChange={(e) => {
              setSelectedCourse(e.target.value);
              setSuccessMsg('');
            }}
            disabled={loadingCourses}
            className={inputClassName(false)}
          >
            {courses.length === 0 && <option value="">No assigned courses</option>}
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Date">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setSuccessMsg('');
            }}
            className={inputClassName(false)}
          />
        </FormField>

        <div className="flex items-end justify-between gap-2 sm:col-span-2 lg:col-span-1">
          <div>
            {alreadyMarked ? (
              <Badge variant="emerald">Saved for {selectedDate}</Badge>
            ) : (
              <Badge variant="amber">Not yet marked</Badge>
            )}
          </div>
          {roster.length > 0 && (
            <button
              type="button"
              onClick={markAllPresent}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <CheckCheck className="h-4 w-4 text-emerald-600" />
              <span>Mark All Present</span>
            </button>
          )}
        </div>
      </div>

      {loadingSheet ? (
        <div className="h-56 animate-pulse rounded-2xl bg-slate-200/70" />
      ) : !selectedCourse ? (
        <EmptyState
          icon={CalendarCheck}
          title="No assigned courses"
          description="You need at least one assigned course before marking attendance."
        />
      ) : roster.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No students enrolled"
          description="Ask an administrator to enroll students in this course first."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3 text-xs font-medium text-slate-600">
            <span>Total Enrolled: {roster.length}</span>
            <div className="flex items-center gap-3">
              <span className="text-emerald-700">Present: {presentCount}</span>
              <span className="text-amber-700">Late: {lateCount}</span>
              <span className="text-rose-700">Absent: {absentCount}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Roll No</th>
                  <th className="px-5 py-3">Student Name</th>
                  <th className="px-5 py-3">Attendance Status</th>
                  <th className="px-5 py-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roster.map((row) => (
                  <tr key={row.student} className="hover:bg-slate-50/50">
                    <td className="px-5 py-3.5 font-medium text-slate-700">{row.roll_number}</td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {row.student_name}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                        {STATUS_OPTIONS.map((opt) => {
                          const isActive = row.status === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => updateRow(row.student, { status: opt.value })}
                              className={`rounded-lg border border-transparent px-3 py-1 text-xs font-semibold transition ${
                                isActive
                                  ? opt.activeClass
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <input
                        type="text"
                        value={row.remarks}
                        onChange={(e) => updateRow(row.student, { remarks: e.target.value })}
                        placeholder="Optional note..."
                        className="w-full min-w-40 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end border-t border-slate-100 bg-slate-50/60 px-5 py-4">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Saving Attendance...' : 'Save Attendance'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
