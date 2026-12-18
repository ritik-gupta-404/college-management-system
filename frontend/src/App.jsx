import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AnnouncementsViewPage from './pages/AnnouncementsViewPage';
import DepartmentsPage from './pages/admin/DepartmentsPage';
import CoursesPage from './pages/admin/CoursesPage';
import FacultyPage from './pages/admin/FacultyPage';
import StudentsPage from './pages/admin/StudentsPage';
import AnnouncementsPage from './pages/admin/AnnouncementsPage';
import FacultyCoursesPage from './pages/faculty/FacultyCoursesPage';
import MarkAttendancePage from './pages/faculty/MarkAttendancePage';
import UploadGradesPage from './pages/faculty/UploadGradesPage';
import StudentCoursesPage from './pages/student/StudentCoursesPage';
import StudentAttendancePage from './pages/student/StudentAttendancePage';
import StudentGradesPage from './pages/student/StudentGradesPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="announcements" element={<AnnouncementsViewPage />} />

            {/* Admin routes */}
            <Route
              path="admin/departments"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DepartmentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/courses"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <CoursesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/faculty"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <FacultyPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/students"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <StudentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/announcements"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AnnouncementsPage />
                </ProtectedRoute>
              }
            />

            {/* Faculty routes */}
            <Route
              path="faculty/courses"
              element={
                <ProtectedRoute allowedRoles={['FACULTY']}>
                  <FacultyCoursesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="faculty/attendance"
              element={
                <ProtectedRoute allowedRoles={['FACULTY']}>
                  <MarkAttendancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="faculty/grades"
              element={
                <ProtectedRoute allowedRoles={['FACULTY']}>
                  <UploadGradesPage />
                </ProtectedRoute>
              }
            />

            {/* Student routes */}
            <Route
              path="student/courses"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentCoursesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/attendance"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentAttendancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="student/grades"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentGradesPage />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
