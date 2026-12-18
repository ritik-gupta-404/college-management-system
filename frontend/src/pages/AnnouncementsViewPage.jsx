import { useEffect, useState } from 'react';
import { Megaphone, Pin } from 'lucide-react';
import apiClient from '../api/client';
import { parseApiError } from '../utils/errors';
import Alert from '../components/ui/Alert';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';

export default function AnnouncementsViewPage() {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await apiClient.get('/announcements/');
        if (active) setAnnouncements(res.data);
      } catch (err) {
        if (active) setError(parseApiError(err, 'Failed to load announcements.').message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Announcements</h1>
        <p className="mt-1 text-sm text-slate-500">
          Campus notices and department updates relevant to your role.
        </p>
      </div>

      <Alert type="error" message={error} onClose={() => setError('')} />

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No announcements yet"
          description="Official college and department notices will appear here."
        />
      ) : (
        <div className="space-y-3">
          {announcements.map((item) => (
            <article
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
                <div className="flex flex-wrap items-center gap-1.5">
                  {item.is_pinned && <Badge variant="indigo">Pinned</Badge>}
                  <Badge variant="slate">{item.target_role}</Badge>
                  <Badge variant="sky">
                    {item.department_code ? item.department_code : 'All Departments'}
                  </Badge>
                </div>
              </div>
              <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {item.content}
              </p>
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
                <span>{new Date(item.created_at).toLocaleString()}</span>
                {item.created_by_name && <span>• Posted by {item.created_by_name}</span>}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
