import { useCallback, useEffect, useState } from 'react';
import { GraduationCap, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import apiClient from '../../api/client';
import { parseApiError } from '../../utils/errors';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import FormField, { inputClassName } from '../../components/ui/FormField';
import Modal from '../../components/ui/Modal';

const INITIAL_FORM = {
  username: '',
  password: '',
  first_name: '',
  last_name: '',
  email: '',
  roll_number: '',
  department: '',
  semester: 1,
  phone: '',
  is_active: true,
};

export default function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [bannerError, setBannerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const fetchStudents = useCallback(async () => {
    try {
      const params = {};
      if (search) params.search = search;
      if (deptFilter) params.department = deptFilter;
      const res = await apiClient.get('/students/', { params });
      setStudents(res.data);
    } catch (err) {
      setBannerError(parseApiError(err, 'Failed to load students.').message);
    } finally {
      setLoading(false);
    }
  }, [search, deptFilter]);

  useEffect(() => {
    apiClient
      .get('/departments/')
      .then((res) => setDepartments(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const openCreate = () => {
    setEditingItem(null);
    setForm({
      ...INITIAL_FORM,
      department: departments[0]?.id ? String(departments[0].id) : '',
    });
    setFormError('');
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setForm({
      username: item.username,
      password: '',
      first_name: item.first_name,
      last_name: item.last_name || '',
      email: item.email || '',
      roll_number: item.roll_number,
      department: item.department ? String(item.department) : '',
      semester: item.semester,
      phone: item.phone || '',
      is_active: item.is_active,
    });
    setFormError('');
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const nextErrors = {};
    if (!form.username.trim()) nextErrors.username = 'Username is required.';
    if (!editingItem && (!form.password || form.password.length < 6)) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }
    if (editingItem && form.password && form.password.length < 6) {
      nextErrors.password = 'New password must be at least 6 characters.';
    }
    if (!form.first_name.trim()) nextErrors.first_name = 'First name is required.';
    if (!form.roll_number.trim()) nextErrors.roll_number = 'Roll number is required.';

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    const payload = {
      ...form,
      department: form.department ? Number(form.department) : null,
      semester: Number(form.semester),
    };
    if (!payload.password) delete payload.password;

    setFieldErrors({});
    setSaving(true);
    try {
      if (editingItem) {
        await apiClient.patch(`/students/${editingItem.id}/`, payload);
        setSuccessMsg(`Updated student "${form.first_name} ${form.last_name}".`);
      } else {
        await apiClient.post('/students/', payload);
        setSuccessMsg(`Registered student "${form.first_name} ${form.last_name}".`);
      }
      setModalOpen(false);
      fetchStudents();
    } catch (err) {
      const parsed = parseApiError(err, 'Could not save student profile.');
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete student account for "${item.full_name}" (${item.roll_number})?`)) {
      return;
    }
    setBannerError('');
    try {
      await apiClient.delete(`/students/${item.id}/`);
      setSuccessMsg(`Removed student "${item.full_name}".`);
      fetchStudents();
    } catch (err) {
      setBannerError(parseApiError(err, 'Failed to delete student.').message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Students</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage student accounts, roll numbers, departments, and semesters.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>Add Student</span>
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
            placeholder="Search name, username, or roll no..."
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
      ) : students.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No students found"
          description="Register students so they can be enrolled in courses."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Add Student
            </button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-5 py-3.5">Roll Number</th>
                  <th className="px-5 py-3.5">Department</th>
                  <th className="px-5 py-3.5">Semester</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-900">{item.full_name}</div>
                      <div className="text-xs text-slate-500">
                        @{item.username} {item.email ? `• ${item.email}` : ''}
                      </div>
                    </td>
                    <td className="px-5 py-4 font-medium text-slate-700">{item.roll_number}</td>
                    <td className="px-5 py-4">
                      {item.department_code ? (
                        <Badge variant="indigo">{item.department_code}</Badge>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-600">Semester {item.semester}</td>
                    <td className="px-5 py-4">
                      <Badge variant={item.is_active ? 'emerald' : 'rose'}>
                        {item.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                          aria-label={`Edit ${item.full_name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Delete ${item.full_name}`}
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'Edit Student' : 'Add Student'}
        maxWidth="max-w-xl"
      >
        <Alert type="error" message={formError} className="mb-4" />
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="First Name" required error={fieldErrors.first_name}>
              <input
                type="text"
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                className={inputClassName(Boolean(fieldErrors.first_name))}
              />
            </FormField>
            <FormField label="Last Name" error={fieldErrors.last_name}>
              <input
                type="text"
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                className={inputClassName(Boolean(fieldErrors.last_name))}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Username" required error={fieldErrors.username}>
              <input
                type="text"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className={inputClassName(Boolean(fieldErrors.username))}
              />
            </FormField>
            <FormField
              label={editingItem ? 'New Password (optional)' : 'Password'}
              required={!editingItem}
              error={fieldErrors.password}
            >
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={editingItem ? 'Leave blank to keep current' : 'Min 6 characters'}
                className={inputClassName(Boolean(fieldErrors.password))}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Roll Number" required error={fieldErrors.roll_number}>
              <input
                type="text"
                value={form.roll_number}
                onChange={(e) => setForm({ ...form, roll_number: e.target.value })}
                placeholder="CSE2024005"
                className={inputClassName(Boolean(fieldErrors.roll_number))}
              />
            </FormField>
            <FormField label="Department" error={fieldErrors.department}>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className={inputClassName(Boolean(fieldErrors.department))}
              >
                <option value="">None</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
            <FormField label="Email" error={fieldErrors.email}>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputClassName(Boolean(fieldErrors.email))}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Phone" error={fieldErrors.phone}>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={inputClassName(Boolean(fieldErrors.phone))}
              />
            </FormField>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Account Active</span>
              </label>
            </div>
          </div>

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
              {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Register Student'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
