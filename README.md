# CampusPulse — College Management System

A full-stack College Management System with strict separation between the Django REST Framework backend (`/backend`) and the React + Vite + Tailwind CSS frontend (`/frontend`).

## Tech Stack
- **Backend (`/backend`):** Python, Django, Django REST Framework, SimpleJWT, `django-cors-headers`, SQLite
- **Frontend (`/frontend`):** React, Vite, React Router, Axios, Tailwind CSS, Lucide Icons

## User Roles
- **Admin:** Manage departments, courses & student enrollments, faculty, students, and announcements.
- **Faculty:** View assigned courses and student rosters, mark daily attendance, and upload/edit grades.
- **Student:** View enrolled courses, check attendance percentage per subject and daily logs, and view grades & announcements.

## Local Setup

### 1. Backend (`/backend`)
```powershell
cd backend
.\venv\Scripts\python.exe manage.py migrate
.\venv\Scripts\python.exe manage.py seed_demo
.\venv\Scripts\python.exe manage.py runserver
```

### 2. Frontend (`/frontend`)
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

## Demo Credentials (seeded via `seed_demo`)
- **Admin:** `admin` / `admin123`
- **Faculty:** `faculty1` / `faculty123` (or `faculty2` / `faculty123`)
- **Student:** `student1` / `student123` (`student2`, `student3`, `student4` / `student123`)
