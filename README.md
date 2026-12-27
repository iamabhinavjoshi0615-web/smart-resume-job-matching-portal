# Smart Resume & Job Matching Portal

A full-stack recruitment portal built with **Spring Boot 3**, **PostgreSQL**, **React (Vite + Tailwind CSS)**, **Apache PDFBox 3**, and **Google Gemini** embeddings.

Candidates upload PDF resumes to see ranked job openings with match scores, fit breakdowns, and one-click applications. Recruiters post roles, screen ranked candidates, and shortlist or reject applicants.

## Project Structure

- `backend/` — Spring Boot 3.5 (Java 17) REST API, Spring Security + JWT (JJWT 0.12), JPA/Hibernate, PostgreSQL, PDFBox 3, and Gemini API integration via `RestClient`
- `frontend/` — React 18, Vite, Tailwind CSS, React Router, Axios, Lucide React

## Features

- **Authentication & RBAC:** BCrypt password hashing, stateless JWT auth, separate `CANDIDATE` and `RECRUITER` roles
- **Resume Parsing:** PDF text extraction using Apache PDFBox 3 (`Loader.loadPDF`) with extension, content-type, and `%PDF-` header validation
- **Semantic Matching:** Text embeddings stored as JSON in PostgreSQL `TEXT` columns, ranked in Java via cosine similarity
- **Match Explanations:** Concise 2-sentence fit & missing-skill breakdowns generated for the top 5 ranked matches
- **Applications Workflow:** Candidates apply once per job (`unique (job_id, candidate_id)`) using their latest resume; recruiters view application statuses and update them to `SHORTLISTED` or `REJECTED`

## Running Locally

### 1. Database

Start PostgreSQL using Docker Compose (or a local PostgreSQL instance with database `smart_resume_portal`):

```powershell
cd backend
docker compose up -d
```

### 2. Backend

Copy `backend/.env.example` values into environment variables and start Spring Boot:

```powershell
cd backend
$env:DB_URL = "jdbc:postgresql://localhost:5432/smart_resume_portal"
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = "your-db-password"
$env:JWT_SECRET = "your-random-secret-at-least-32-characters"
$env:GEMINI_API_KEY = "your-gemini-api-key"
mvn spring-boot:run
```

Backend runs at `http://localhost:8080`.

### 3. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`.

## API Overview

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register as `CANDIDATE` or `RECRUITER` |
| `POST` | `/api/auth/login` | Public | Authenticate and receive JWT |
| `POST` | `/api/jobs` | `RECRUITER` | Create a job posting and generate its embedding |
| `GET` | `/api/jobs` | Authenticated | List all job postings |
| `GET` | `/api/jobs/{id}` | Authenticated | Get a single job posting |
| `GET` | `/api/jobs/{id}/candidates` | `RECRUITER` (owner) | Rank candidates by cosine similarity |
| `GET` | `/api/jobs/{jobId}/applications` | `RECRUITER` (owner) | List applications for a job |
| `POST` | `/api/resumes/upload` | `CANDIDATE` | Upload a PDF resume (`file` multipart field) |
| `GET` | `/api/resumes/matches` | `CANDIDATE` | Rank open jobs against latest resume |
| `POST` | `/api/applications/{jobId}` | `CANDIDATE` | Apply to a job using latest resume |
| `GET` | `/api/applications/my` | `CANDIDATE` | List submitted applications and statuses |
| `PATCH` | `/api/applications/{applicationId}/status` | `RECRUITER` (owner) | Update status to `SHORTLISTED` or `REJECTED` |
