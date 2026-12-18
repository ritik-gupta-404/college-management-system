import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Pencil, Plus, Search, Trash2, UserPlus } from 'lucide-react';
import apiClient from '../../api/client';
import { parseApiError } from '../../utils/errors';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import FormField, { inputClassName } from '../../components/ui/FormField';
import Modal from '../../components/ui/Modal';

const INITIAL_COURSE_FORM = {
  code: '',
  title: '',
  department: '',
  faculty: '',
  credits: 3,
  semester: 1,
  description: '',
};

export default function CoursesPage() {
  const [courses, setCourses] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [facultyList, setFacultyList] = useState([]);
  const [studentsList, setStudentsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [bannerError, setBannerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Course Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [form, setForm] = useState(INITIAL_COURSE_FORM);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Enrollment Modal state
  const [enrollCourse, setEnrollCourse] = useState(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [enrollSearch, setEnrollSearch] = useState('');
  const [enrollError, setEnrollError] = useState('');
  const [savingEnroll, setSavingEnroll] = useState(false);

  const loadReferenceData = useCallback(async () => {
    try {
      const [deptRes, facRes, stuRes] = await Promise.all([
        apiClient.get('/departments/'),
        apiClient.get('/faculty/'),
        apiClient.get('/students/'),
      ]);
      setDepartments(deptRes.data);
      setFacultyList(facRes.data);
      setStudentsList(stuRes.data);
    } catch (err) {
      setBannerError(parseApiError(err, 'Failed to load reference data.').message);
    }
  }, []);

  const fetchCourses = useCallback(async () => {
    try {
      const params = {};
      if (search) params.search = search;
      if (deptFilter) params.department = deptFilter;
      const res = await apiClient.get('/courses/', { params });
      setCourses(res.data);
    } catch (err) {
      setBannerError(parseApiError(err, 'Failed to load courses.').message);
    } finally {
      setLoading(false);
    }
  }, [search, deptFilter]);

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  const openCreate = () => {
    setEditingCourse(null);
    setForm({
      ...INITIAL_COURSE_FORM,
      department: departments[0]?.id ? String(departments[0].id) : '',
    });
    setFormError('');
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (course) => {
    setEditingCourse(course);
    setForm({
      code: course.code,
      title: course.title,
      department: course.department ? String(course.department) : '',
      faculty: course.faculty ? String(course.faculty) : '',
      credits: course.credits,
      semester: course.semester,
      description: course.description || '',
    });
    setFormError('');
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSaveCourse = async (e) => {
    e.preventDefault();
    setFormError('');
    const nextErrors = {};
    if (!form.code.trim()) nextErrors.code = 'Course code is required.';
    if (!form.title.trim()) nextErrors.title = 'Course title is required.';
    if (!form.department) nextErrors.department = 'Please select a department.';
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    const payload = {
      ...form,
      department: Number(form.department),
      faculty: form.faculty ? Number(form.faculty) : null,
      credits: Number(form.credits),
      semester: Number(form.semester),
    };

    setFieldErrors({});
    setSaving(true);
    try {
      if (editingCourse) {
        await apiClient.patch(`/courses/${editingCourse.id}/`, payload);
        setSuccessMsg(`Updated course "${form.code.toUpperCase()}".`);
      } else {
        await apiClient.post('/courses/', payload);
        setSuccessMsg(`Created course "${form.code.toUpperCase()}".`);
      }
      setModalOpen(false);
      fetchCourses();
    } catch (err) {
      const parsed = parseApiError(err, 'Could not save course.');
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (course) => {
    if (!window.confirm(`Delete course "${course.code} - ${course.title}"?`)) return;
    setBannerError('');
    try {
      await apiClient.delete(`/courses/${course.id}/`);
      setSuccessMsg(`Deleted course "${course.code}".`);
      fetchCourses();
    } catch (err) {
      setBannerError(parseApiError(err, 'Failed to delete course.').message);
    }
  };

  const openEnrollModal = (course) => {
    setEnrollCourse(course);
    setSelectedStudentIds(course.enrolled_student_ids || []);
    setEnrollSearch('');
    setEnrollError('');
  };

  const toggleStudent = (id) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveEnrollments = async () => {
    if (!enrollCourse) return;
    setEnrollError('');
    setSavingEnroll(true);
    try {
      const original = enrollCourse.enrolled_student_ids || [];
      const toEnroll = selectedStudentIds.filter((id) => !original.includes(id));
      const toUnenroll = original.filter((id) => !selectedStudentIds.includes(id));

      if (toEnroll.length > 0) {
        await apiClient.post(`/courses/${enrollCourse.id}/enroll/`, { student_ids: toEnroll });
      }
      if (toUnenroll.length > 0) {
        await apiClient.post(`/courses/${enrollCourse.id}/unenroll/`, { student_ids: toUnenroll });
      }
      setSuccessMsg(`Updated student enrollment for ${enrollCourse.code}.`);
      setEnrollCourse(null);
      fetchCourses();
    } catch (err) {
      setEnrollError(parseApiError(err, 'Failed to update enrollments.').message);
    } finally {
      setSavingEnroll(false);
    }
  };

  const filteredStudentsForModal = studentsList.filter((s) => {
    const q = enrollSearch.toLowerCase();
    return (
      s.full_name.toLowerCase().includes(q) ||
      s.roll_number.toLowerCase().includes(q) ||
      (s.department_code || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Courses & Enrollment</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create courses, assign faculty instructors, and enroll students.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>Add Course</span>
        </button>
      </div>

      <Alert type="error" message={bannerError} onClose={() => setBannerError('')} />
      <Alert type="success" message={successMsg} onClose={() => setSuccessMsg('')} />

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search course code or title..."
            className={`${inputClassName(false)} pl-10`}
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className={`${inputClassName(false)} sm:w-56`}
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.code} — {d.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No courses found"
          description="Add a course and assign a department and faculty instructor."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Add Course
            </button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Course</th>
                  <th className="px-5 py-3.5">Department</th>
                  <th className="px-5 py-3.5">Faculty</th>
                  <th className="px-5 py-3.5">Credits / Sem</th>
                  <th className="px-5 py-3.5">Enrolled</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {courses.map((course) => (
                  <tr key={course.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-900">{course.title}</div>
                      <div className="text-xs font-medium text-indigo-600">{course.code}</div>
                    </td>
                    <td className="px-5 py-4">
                      <Badge variant="slate">{course.department_code}</Badge>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {course.faculty_name || <span className="text-slate-400">Unassigned</span>}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {course.credits} cr • Sem {course.semester}
                    </td>
                    <td className="px-5 py-4">
                      <Badge variant="sky">{course.enrolled_count} students</Badge>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEnrollModal(course)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>Enroll</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(course)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                          aria-label={`Edit ${course.code}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(course)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Delete ${course.code}`}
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

      {/* Create / Edit Course Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCourse ? 'Edit Course' : 'Add Course'}
      >
        <Alert type="error" message={formError} className="mb-4" />
        <form onSubmit={handleSaveCourse} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Course Code" required error={fieldErrors.code}>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="CS301"
                className={inputClassName(Boolean(fieldErrors.code))}
              />
            </FormField>
            <FormField label="Department" required error={fieldErrors.department}>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className={inputClassName(Boolean(fieldErrors.department))}
              >
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="Course Title" required error={fieldErrors.title}>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Database Management Systems"
              className={inputClassName(Boolean(fieldErrors.title))}
            />
          </FormField>

          <FormField label="Assigned Faculty" error={fieldErrors.faculty}>
            <select
              value={form.faculty}
              onChange={(e) => setForm({ ...form, faculty: e.target.value })}
              className={inputClassName(Boolean(fieldErrors.faculty))}
            >
              <option value="">Unassigned</option>
              {facultyList.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.full_name} ({f.employee_id})
                </option>
              ))}
            </select>
          </FormField>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Credits" error={fieldErrors.credits}>
              <input
                type="number"
                min={1}
                max={10}
                value={form.credits}
                onChange={(e) => setForm({ ...form, credits: e.target.value })}
                className={inputClassName(Boolean(fieldErrors.credits))}
              />
            </FormField>
            <FormField label="Semester" error={fieldErrors.semester}>
              <input
                type="number"
                min={1}
                max={12}
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
                className={inputClassName(Boolean(fieldErrors.semester))}
              />
            </FormField>
          </div>

          <FormField label="Description" error={fieldErrors.description}>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClassName(Boolean(fieldErrors.description))}
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingCourse ? 'Save Changes' : 'Create Course'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Enroll Students Modal */}
      <Modal
        open={Boolean(enrollCourse)}
        onClose={() => setEnrollCourse(null)}
        title={`Enroll Students — ${enrollCourse?.code || ''}`}
        subtitle={enrollCourse?.title}
      >
        <Alert type="error" message={enrollError} className="mb-4" />
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={enrollSearch}
              onChange={(e) => setEnrollSearch(e.target.value)}
              placeholder="Filter students by name or roll number..."
              className={`${inputClassName(false)} pl-10`}
            />
          </div>

          <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
            {filteredStudentsForModal.length === 0 ? (
              <p className="p-4 text-center text-sm text-slate-500">No students match your search.</p>
            ) : (
              filteredStudentsForModal.map((student) => {
                const checked = selectedStudentIds.includes(student.id);
                return (
                  <label
                    key={student.id}
                    className="flex cursor-pointer items-center justify-between px-4 py-3 hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleStudent(student.id)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div>
                        <p className="text-sm font-medium text-slate-900">{student.full_name}</p>
                        <p className="text-xs text-slate-500">
                          {student.roll_number} • {student.department_code || 'No Dept'} • Sem {student.semester}
                        </p>
                      </div>
                    </div>
                    {checked && <Badge variant="indigo">Enrolled</Badge>}
                  </label>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs font-medium text-slate-500">
              {selectedStudentIds.length} student(s) selected
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEnrollCourse(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEnrollments}
                disabled={savingEnroll}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {savingEnroll ? 'Saving...' : 'Save Roster'}
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
