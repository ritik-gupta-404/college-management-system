import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Building2,
  CalendarCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Badge from './ui/Badge';

const NAV_ITEMS_BY_ROLE = {
  ADMIN: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/departments', label: 'Departments', icon: Building2 },
    { to: '/admin/courses', label: 'Courses & Enrollment', icon: BookOpen },
    { to: '/admin/faculty', label: 'Faculty', icon: Users },
    { to: '/admin/students', label: 'Students', icon: GraduationCap },
    { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
  ],
  FACULTY: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/faculty/courses', label: 'My Courses', icon: BookOpen },
    { to: '/faculty/attendance', label: 'Mark Attendance', icon: CalendarCheck },
    { to: '/faculty/grades', label: 'Upload Grades', icon: Award },
    { to: '/announcements', label: 'Announcements', icon: Megaphone },
  ],
  STUDENT: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/student/courses', label: 'Enrolled Courses', icon: BookOpen },
    { to: '/student/attendance', label: 'Attendance', icon: CalendarCheck },
    { to: '/student/grades', label: 'My Grades', icon: Award },
    { to: '/announcements', label: 'Announcements', icon: Megaphone },
  ],
};

const ROLE_BADGE_VARIANT = {
  ADMIN: 'indigo',
  FACULTY: 'emerald',
  STUDENT: 'sky',
};

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = NAV_ITEMS_BY_ROLE[user?.role] || [];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const subtitle =
    user?.role === 'FACULTY' && user?.profile
      ? `${user.profile.employee_id}${user.profile.department_code ? ` • ${user.profile.department_code}` : ''}`
      : user?.role === 'STUDENT' && user?.profile
        ? `${user.profile.roll_number}${user.profile.department_code ? ` • Sem ${user.profile.semester}` : ''}`
        : user?.email || user?.username;

  const SidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div>
          <span className="block text-base font-bold tracking-tight text-slate-900">
            CampusPulse
          </span>
          <span className="block text-xs text-slate-500">College Management</span>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-100 p-4">
        <div className="mb-3 rounded-xl bg-slate-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold text-slate-900">{user?.full_name}</p>
            <Badge variant={ROLE_BADGE_VARIANT[user?.role] || 'slate'}>{user?.role}</Badge>
          </div>
          {subtitle && <p className="mt-1 truncate text-xs text-slate-500">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-68 bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute top-4 right-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-sm lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-base font-bold text-slate-900">CampusPulse</span>
          </div>
          <Badge variant={ROLE_BADGE_VARIANT[user?.role] || 'slate'}>{user?.role}</Badge>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
