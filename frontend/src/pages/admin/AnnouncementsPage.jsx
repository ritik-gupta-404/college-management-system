import { useCallback, useEffect, useState } from 'react';
import { Megaphone, Pencil, Pin, Plus, Trash2 } from 'lucide-react';
import apiClient from '../../api/client';
import { parseApiError } from '../../utils/errors';
import Alert from '../../components/ui/Alert';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import FormField, { inputClassName } from '../../components/ui/FormField';
import Modal from '../../components/ui/Modal';

const INITIAL_FORM = {
  title: '',
  content: '',
  target_role: 'ALL',
  department: '',
  is_pinned: false,
};

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const fetchAnnouncements = useCallback(async () => {
    try {
      const res = await apiClient.get('/announcements/');
      setAnnouncements(res.data);
    } catch (err) {
      setBannerError(parseApiError(err, 'Failed to load announcements.').message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnnouncements();
    apiClient
      .get('/departments/')
      .then((res) => setDepartments(res.data))
      .catch(() => {});
  }, [fetchAnnouncements]);

  const openCreate = () => {
    setEditingItem(null);
    setForm(INITIAL_FORM);
    setFormError('');
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setForm({
      title: item.title,
      content: item.content,
      target_role: item.target_role,
      department: item.department ? String(item.department) : '',
      is_pinned: item.is_pinned,
    });
    setFormError('');
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const nextErrors = {};
    if (!form.title.trim()) nextErrors.title = 'Title is required.';
    if (!form.content.trim()) nextErrors.content = 'Announcement content is required.';
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    const payload = {
      ...form,
      department: form.department ? Number(form.department) : null,
    };

    setFieldErrors({});
    setSaving(true);
    try {
      if (editingItem) {
        await apiClient.patch(`/announcements/${editingItem.id}/`, payload);
        setSuccessMsg(`Updated announcement "${form.title}".`);
      } else {
        await apiClient.post('/announcements/', payload);
        setSuccessMsg(`Published announcement "${form.title}".`);
      }
      setModalOpen(false);
      fetchAnnouncements();
    } catch (err) {
      const parsed = parseApiError(err, 'Could not save announcement.');
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete announcement "${item.title}"?`)) return;
    setBannerError('');
    try {
      await apiClient.delete(`/announcements/${item.id}/`);
      setSuccessMsg(`Deleted announcement "${item.title}".`);
      fetchAnnouncements();
    } catch (err) {
      setBannerError(parseApiError(err, 'Failed to delete announcement.').message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Manage Announcements</h1>
          <p className="mt-1 text-sm text-slate-500">
            Publish targeted notices for students, faculty, or the entire campus.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>New Announcement</span>
        </button>
      </div>

      <Alert type="error" message={bannerError} onClose={() => setBannerError('')} />
      <Alert type="success" message={successMsg} onClose={() => setSuccessMsg('')} />

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No announcements published"
          description="Create an announcement to notify students or faculty."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              New Announcement
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {announcements.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border bg-white p-5 shadow-xs ${
                item.is_pinned ? 'border-indigo-200 ring-1 ring-indigo-100' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {item.is_pinned && <Pin className="h-4 w-4 text-indigo-600" />}
                  <h2 className="text-base font-semibold text-slate-900">{item.title}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="indigo">{item.target_role}</Badge>
                  <Badge variant="sky">
                    {item.department_code ? item.department_code : 'All Departments'}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                    aria-label={`Edit ${item.title}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {item.content}
              </p>
              <p className="mt-3 text-xs text-slate-400">
                Posted {new Date(item.created_at).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'Edit Announcement' : 'New Announcement'}
      >
        <Alert type="error" message={formError} className="mb-4" />
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField label="Title" required error={fieldErrors.title}>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Exam schedule or campus notice..."
              className={inputClassName(Boolean(fieldErrors.title))}
            />
          </FormField>

          <FormField label="Content" required error={fieldErrors.content}>
            <textarea
              rows={4}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Write the full announcement details..."
              className={inputClassName(Boolean(fieldErrors.content))}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Target Audience" error={fieldErrors.target_role}>
              <select
                value={form.target_role}
                onChange={(e) => setForm({ ...form, target_role: e.target.value })}
                className={inputClassName(Boolean(fieldErrors.target_role))}
              >
                <option value="ALL">Everyone (All Roles)</option>
                <option value="FACULTY">Faculty Only</option>
                <option value="STUDENT">Students Only</option>
              </select>
            </FormField>
            <FormField label="Department (optional)" error={fieldErrors.department}>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className={inputClassName(Boolean(fieldErrors.department))}
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.is_pinned}
              onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Pin this announcement to the top</span>
          </label>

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
              {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Publish'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
