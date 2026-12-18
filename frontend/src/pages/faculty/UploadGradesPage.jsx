import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Award, Pencil, Trash2, Upload } from 'lucide-react';
import apiClient from '../../api/client';
import { parseApiError } from '../../utils/errors';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import FormField, { inputClassName } from '../../components/ui/FormField';
import Modal from '../../components/ui/Modal';

export default function UploadGradesPage() {
  const [searchParams] = useSearchParams();
  const initialCourse = searchParams.get('course') || '';

  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(initialCourse);
  const [students, setStudents] = useState([]);
  const [grades, setGrades] = useState([]);

  const [assessmentName, setAssessmentName] = useState('');
  const [maxScore, setMaxScore] = useState('100');
  const [scoreEntries, setScoreEntries] = useState({});

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  // Edit single grade modal
  const [editingGrade, setEditingGrade] = useState(null);
  const [editScore, setEditScore] = useState('');
  const [editMaxScore, setEditMaxScore] = useState('');
  const [editRemarks, setEditRemarks] = useState('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    apiClient
      .get('/courses/')
      .then((res) => {
        setCourses(res.data);
        if (!selectedCourse && res.data.length > 0) {
          setSelectedCourse(String(res.data[0].id));
        }
      })
      .catch((err) => setError(parseApiError(err, 'Failed to load assigned courses.').message))
      .finally(() => setLoading(false));
  }, []);

  const loadCourseData = useCallback(async () => {
    if (!selectedCourse) return;
    setError('');
    try {
      const [stuRes, gradeRes] = await Promise.all([
        apiClient.get(`/courses/${selectedCourse}/students/`),
        apiClient.get('/grades/', { params: { course: selectedCourse } }),
      ]);
      setStudents(stuRes.data);
      setGrades(gradeRes.data);

      const initialScores = {};
      stuRes.data.forEach((s) => {
        initialScores[s.id] = { score: '', remarks: '' };
      });
      setScoreEntries(initialScores);
    } catch (err) {
      setError(parseApiError(err, 'Failed to load course students or grades.').message);
    }
  }, [selectedCourse]);

  useEffect(() => {
    loadCourseData();
  }, [loadCourseData]);

  const handleBulkUpload = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const nextErrors = {};
    if (!assessmentName.trim()) {
      nextErrors.assessment_name = 'Assessment name is required (e.g. Midterm Exam).';
    }
    const maxVal = Number(maxScore);
    if (!maxScore || Number.isNaN(maxVal) || maxVal <= 0) {
      nextErrors.max_score = 'Max score must be greater than 0.';
    }

    const records = [];
    for (const st of students) {
      const entry = scoreEntries[st.id];
      if (entry && entry.score !== '' && entry.score !== null && entry.score !== undefined) {
        const num = Number(entry.score);
        if (Number.isNaN(num) || num < 0 || num > maxVal) {
          nextErrors.records = `Invalid score for ${st.full_name} (${st.roll_number}). Must be between 0 and ${maxVal}.`;
          break;
        }
        records.push({
          student: st.id,
          score: num,
          remarks: entry.remarks || '',
        });
      }
    }

    if (records.length === 0 && !nextErrors.records) {
      nextErrors.records = 'Enter at least one student score before uploading.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      if (nextErrors.records) setError(nextErrors.records);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await apiClient.post('/grades/bulk_upload/', {
        course: Number(selectedCourse),
        assessment_name: assessmentName.trim(),
        max_score: maxVal,
        records,
      });
      setSuccessMsg(res.data.detail || 'Grades uploaded successfully.');
      loadCourseData();
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to upload grades.');
      setError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  };

  const openEdit = (g) => {
    setEditingGrade(g);
    setEditScore(String(g.score));
    setEditMaxScore(String(g.max_score));
    setEditRemarks(g.remarks || '');
    setEditError('');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setEditError('');
    const s = Number(editScore);
    const m = Number(editMaxScore);
    if (Number.isNaN(m) || m <= 0) {
      setEditError('Max score must be greater than 0.');
      return;
    }
    if (Number.isNaN(s) || s < 0 || s > m) {
      setEditError(`Score must be between 0 and ${m}.`);
      return;
    }

    setSavingEdit(true);
    try {
      await apiClient.patch(`/grades/${editingGrade.id}/`, {
        score: s,
        max_score: m,
        letter_grade: '',
        remarks: editRemarks,
      });
      setEditingGrade(null);
      setSuccessMsg('Grade updated successfully.');
      loadCourseData();
    } catch (err) {
      setEditError(parseApiError(err, 'Could not update grade.').message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteGrade = async (g) => {
    if (!window.confirm(`Delete "${g.assessment_name}" grade for ${g.student_name}?`)) return;
    try {
      await apiClient.delete(`/grades/${g.id}/`);
      setSuccessMsg('Grade record deleted.');
      loadCourseData();
    } catch (err) {
      setError(parseApiError(err, 'Failed to delete grade.').message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Upload Grades</h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter assessment scores for your assigned courses and manage existing grade records.
        </p>
      </div>

      <Alert type="error" message={error} onClose={() => setError('')} />
      <Alert type="success" message={successMsg} onClose={() => setSuccessMsg('')} />

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No assigned courses"
          description="Once an administrator assigns you to a course, you can upload grades here."
        />
      ) : (
        <>
          <form
            onSubmit={handleBulkUpload}
            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            noValidate
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <FormField label="Course">
                <select
                  value={selectedCourse}
                  onChange={(e) => setSelectedCourse(e.target.value)}
                  className={inputClassName(false)}
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField
                label="Assessment Name"
                required
                error={fieldErrors.assessment_name}
                hint="Re-using an existing name updates those scores."
              >
                <input
                  type="text"
                  value={assessmentName}
                  onChange={(e) => setAssessmentName(e.target.value)}
                  placeholder="Midterm Exam, Quiz 1..."
                  className={inputClassName(Boolean(fieldErrors.assessment_name))}
                />
              </FormField>

              <FormField label="Max Score" required error={fieldErrors.max_score}>
                <input
                  type="number"
                  min={1}
                  step="0.5"
                  value={maxScore}
                  onChange={(e) => setMaxScore(e.target.value)}
                  className={inputClassName(Boolean(fieldErrors.max_score))}
                />
              </FormField>
            </div>

            {students.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
                No students enrolled in this course yet.
              </p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                      <tr>
                        <th className="px-4 py-3">Roll No</th>
                        <th className="px-4 py-3">Student</th>
                        <th className="px-4 py-3">Score (out of {maxScore || '—'})</th>
                        <th className="px-4 py-3">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {students.map((st) => (
                        <tr key={st.id}>
                          <td className="px-4 py-3 font-medium text-slate-700">{st.roll_number}</td>
                          <td className="px-4 py-3 font-semibold text-slate-900">{st.full_name}</td>
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              min={0}
                              max={maxScore || undefined}
                              step="0.5"
                              value={scoreEntries[st.id]?.score ?? ''}
                              onChange={(e) =>
                                setScoreEntries((prev) => ({
                                  ...prev,
                                  [st.id]: { ...prev[st.id], score: e.target.value },
                                }))
                              }
                              placeholder="Enter score"
                              className="w-32 rounded-lg border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={scoreEntries[st.id]?.remarks ?? ''}
                              onChange={(e) =>
                                setScoreEntries((prev) => ({
                                  ...prev,
                                  [st.id]: { ...prev[st.id], remarks: e.target.value },
                                }))
                              }
                              placeholder="Optional feedback..."
                              className="w-full min-w-40 rounded-lg border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {students.length > 0 && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  <Upload className="h-4 w-4" />
                  <span>{submitting ? 'Uploading...' : 'Upload Grades'}</span>
                </button>
              </div>
            )}
          </form>

          <div className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900">Recorded Grades</h2>
            {grades.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                No grades uploaded for this course yet.
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                      <tr>
                        <th className="px-5 py-3">Student</th>
                        <th className="px-5 py-3">Assessment</th>
                        <th className="px-5 py-3">Score</th>
                        <th className="px-5 py-3">Grade</th>
                        <th className="px-5 py-3">Remarks</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {grades.map((g) => (
                        <tr key={g.id} className="hover:bg-slate-50/50">
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-slate-900">{g.student_name}</div>
                            <div className="text-xs text-slate-500">{g.student_roll_number}</div>
                          </td>
                          <td className="px-5 py-3.5 font-medium text-slate-700">
                            {g.assessment_name}
                          </td>
                          <td className="px-5 py-3.5 text-slate-700">
                            {g.score} / {g.max_score}{' '}
                            <span className="text-xs text-slate-400">({g.percentage}%)</span>
                          </td>
                          <td className="px-5 py-3.5">
                            <Badge variant={g.letter_grade === 'F' ? 'rose' : 'indigo'}>
                              {g.letter_grade}
                            </Badge>
                          </td>
                          <td className="px-5 py-3.5 text-slate-500">{g.remarks || '—'}</td>
                          <td className="px-5 py-3.5">
                            <div className="flex justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => openEdit(g)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                                aria-label="Edit grade"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteGrade(g)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                aria-label="Delete grade"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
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

      <Modal
        open={Boolean(editingGrade)}
        onClose={() => setEditingGrade(null)}
        title={`Edit Grade — ${editingGrade?.assessment_name || ''}`}
        subtitle={`${editingGrade?.student_name || ''} (${editingGrade?.student_roll_number || ''})`}
      >
        <Alert type="error" message={editError} className="mb-4" />
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Score" required>
              <input
                type="number"
                min={0}
                step="0.5"
                value={editScore}
                onChange={(e) => setEditScore(e.target.value)}
                className={inputClassName(false)}
              />
            </FormField>
            <FormField label="Max Score" required>
              <input
                type="number"
                min={1}
                step="0.5"
                value={editMaxScore}
                onChange={(e) => setEditMaxScore(e.target.value)}
                className={inputClassName(false)}
              />
            </FormField>
          </div>
          <FormField label="Remarks">
            <input
              type="text"
              value={editRemarks}
              onChange={(e) => setEditRemarks(e.target.value)}
              className={inputClassName(false)}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingGrade(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingEdit ? 'Saving...' : 'Update Grade'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
