import {
  AlertCircle,
  Briefcase,
  Building2,
  Check,
  ChevronRight,
  Clock,
  FileText,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import api, { getApiErrorMessage } from '../api/axios';
import ApplicationStatusBadge from '../components/ApplicationStatusBadge';
import Navbar from '../components/Navbar';
import ScoreBadge, { ScoreProgressBar } from '../components/ScoreBadge';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { formatRelativeDate } from '../utils/formatters';

export default function RecruiterDashboard() {
  const { user } = useAuth();

  const [jobs, setJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [jobsError, setJobsError] = useState('');

  const [selectedJobId, setSelectedJobId] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [applicationsByCandidateId, setApplicationsByCandidateId] = useState({});
  const [updatingAppId, setUpdatingAppId] = useState(null);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [candidatesError, setCandidatesError] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [jobForm, setJobForm] = useState({ title: '', company: '', description: '' });
  const [postingJob, setPostingJob] = useState(false);
  const [postError, setPostError] = useState('');

  const [toast, setToast] = useState(null);

  const myJobs = useMemo(() => {
    const email = user?.email?.toLowerCase();
    if (!email) return [];
    return jobs.filter((job) => job.recruiterEmail?.toLowerCase() === email);
  }, [jobs, user]);

  const otherJobsCount = jobs.length - myJobs.length;
  const selectedJob = useMemo(
    () => myJobs.find((job) => job.id === selectedJobId) || null,
    [myJobs, selectedJobId]
  );

  const fetchCandidates = useCallback(async (jobId) => {
    if (!jobId) {
      setCandidates([]);
      setApplicationsByCandidateId({});
      return;
    }

    setLoadingCandidates(true);
    setCandidatesError('');
    try {
      const [candidatesRes, applicationsRes] = await Promise.all([
        api.get(`/jobs/${jobId}/candidates`),
        api.get(`/jobs/${jobId}/applications`).catch(() => ({ data: [] })),
      ]);

      const sorted = Array.isArray(candidatesRes.data)
        ? [...candidatesRes.data].sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
        : [];
      setCandidates(sorted);

      const appMap = {};
      if (Array.isArray(applicationsRes.data)) {
        for (const app of applicationsRes.data) {
          appMap[app.candidateId] = app;
        }
      }
      setApplicationsByCandidateId(appMap);
    } catch (err) {
      setCandidates([]);
      setApplicationsByCandidateId({});
      setCandidatesError(getApiErrorMessage(err, 'Failed to rank candidates for this job.'));
    } finally {
      setLoadingCandidates(false);
    }
  }, []);

  const handleUpdateApplicationStatus = async (application, status) => {
    if (!application || application.status === status || updatingAppId === application.id) {
      return;
    }

    setUpdatingAppId(application.id);
    try {
      const { data: updated } = await api.patch(`/applications/${application.id}/status`, {
        status,
      });
      setApplicationsByCandidateId((prev) => ({
        ...prev,
        [updated.candidateId]: updated,
      }));
      setToast({
        type: status === 'SHORTLISTED' ? 'success' : 'info',
        title: status === 'SHORTLISTED' ? 'Candidate shortlisted' : 'Candidate rejected',
        message: `${updated.candidateName} updated to ${status.toLowerCase()}.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Status update failed',
        message: getApiErrorMessage(err, 'Could not update application status.'),
      });
    } finally {
      setUpdatingAppId(null);
    }
  };

  const fetchJobs = useCallback(
    async ({ autoSelectFirst = true } = {}) => {
      setLoadingJobs(true);
      setJobsError('');
      try {
        const { data } = await api.get('/jobs');
        const list = Array.isArray(data) ? data : [];
        setJobs(list);

        if (autoSelectFirst) {
          const email = user?.email?.toLowerCase();
          const own = list.filter((job) => job.recruiterEmail?.toLowerCase() === email);
          if (own.length > 0) {
            setSelectedJobId((prev) => (prev && own.some((j) => j.id === prev) ? prev : own[0].id));
          } else {
            setSelectedJobId(null);
          }
        }
      } catch (err) {
        setJobsError(getApiErrorMessage(err, 'Failed to load posted jobs.'));
      } finally {
        setLoadingJobs(false);
      }
    },
    [user?.email]
  );

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  useEffect(() => {
    if (selectedJobId) {
      fetchCandidates(selectedJobId);
    } else {
      setCandidates([]);
      setApplicationsByCandidateId({});
      setCandidatesError('');
    }
  }, [selectedJobId, fetchCandidates]);

  const handleOpenModal = () => {
    setPostError('');
    setJobForm({ title: '', company: '', description: '' });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    if (postingJob) return;
    setIsModalOpen(false);
    setPostError('');
  };

  const handleCreateJob = async (event) => {
    event.preventDefault();
    setPostError('');

    const payload = {
      title: jobForm.title.trim(),
      company: jobForm.company.trim(),
      description: jobForm.description.trim(),
    };

    if (!payload.title || !payload.company || !payload.description) {
      setPostError('Fill in the job title, company, and description.');
      return;
    }

    setPostingJob(true);
    try {
      const { data: created } = await api.post('/jobs', payload);
      setJobs((prev) => [created, ...prev]);
      setSelectedJobId(created.id);
      setIsModalOpen(false);
      setJobForm({ title: '', company: '', description: '' });
      setToast({
        type: 'success',
        title: 'Job posted',
        message: `"${created.title}" is now live.`,
      });
    } catch (err) {
      setPostError(getApiErrorMessage(err, 'Could not post the job.'));
    } finally {
      setPostingJob(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex flex-col gap-3 border-b border-zinc-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
              Candidate Ranking
            </h1>
            <p className="mt-0.5 text-xs text-zinc-500">
              Manage posted roles, screen matched resumes, and update applicant statuses.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-900/20"
          >
            <Plus className="h-3.5 w-3.5" />
            Post Job
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <section className="lg:col-span-4">
            <div className="rounded-md border border-zinc-200 bg-white">
              <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Briefcase className="h-3.5 w-3.5 text-zinc-500" />
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-700">
                    Open Roles
                  </h2>
                  <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-zinc-600">
                    {myJobs.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => fetchJobs()}
                  disabled={loadingJobs}
                  className="rounded p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
                  title="Refresh jobs"
                  aria-label="Refresh jobs"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingJobs ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {loadingJobs ? (
                <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
                  <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
                  <p className="mt-2 text-xs text-zinc-500">Loading roles...</p>
                </div>
              ) : jobsError ? (
                <div className="p-4">
                  <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
                    <p className="font-semibold">Failed to load jobs</p>
                    <p className="mt-0.5">{jobsError}</p>
                  </div>
                </div>
              ) : myJobs.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
                  <Briefcase className="mb-2 h-5 w-5 text-zinc-400" />
                  <p className="text-xs font-semibold text-zinc-900">No jobs posted</p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    Post an opening to begin screening candidates.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenModal}
                    className="mt-3 inline-flex items-center gap-1 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Post Job
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-zinc-100">
                  {myJobs.map((job) => {
                    const active = job.id === selectedJobId;
                    return (
                      <li key={job.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedJobId(job.id)}
                          className={`group flex w-full items-start justify-between gap-2.5 px-4 py-3 text-left transition-colors ${
                            active
                              ? 'border-l-2 border-l-zinc-900 bg-zinc-50 pl-[14px]'
                              : 'hover:bg-zinc-50/70'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p
                              className={`truncate text-xs font-semibold ${
                                active ? 'text-zinc-950' : 'text-zinc-800'
                              }`}
                            >
                              {job.title}
                            </p>
                            <div className="mt-1 flex items-center gap-3 text-[11px] text-zinc-500">
                              <span className="truncate">{job.company}</span>
                              <span className="shrink-0 text-zinc-400">
                                {formatRelativeDate(job.createdAt)}
                              </span>
                            </div>
                          </div>
                          <ChevronRight
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                              active
                                ? 'text-zinc-900'
                                : 'text-zinc-300 group-hover:text-zinc-500'
                            }`}
                          />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {otherJobsCount > 0 && (
                <div className="border-t border-zinc-200 bg-zinc-50 px-4 py-2 text-[11px] text-zinc-500">
                  {otherJobsCount} other role{otherJobsCount === 1 ? '' : 's'} managed by other recruiters.
                </div>
              )}
            </div>
          </section>

          <section className="lg:col-span-8">
            {!selectedJob ? (
              <div className="flex min-h-[320px] flex-col items-center justify-center rounded-md border border-dashed border-zinc-300 bg-white px-6 py-14 text-center">
                <Users className="mb-2 h-5 w-5 text-zinc-400" />
                <p className="text-sm font-medium text-zinc-900">Select a role to view rankings</p>
                <p className="mt-1 max-w-sm text-xs text-zinc-500">
                  Choose a job from the list to inspect match scores, breakdowns, and applications.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-md border border-zinc-200 bg-white p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                        Selected Role
                      </p>
                      <h2 className="mt-0.5 text-base font-semibold text-zinc-900">
                        {selectedJob.title}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-zinc-500">
                        <span className="inline-flex items-center gap-1 font-medium text-zinc-700">
                          <Building2 className="h-3.5 w-3.5 text-zinc-400" />
                          {selectedJob.company}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-zinc-400" />
                          Posted {formatRelativeDate(selectedJob.createdAt)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => fetchCandidates(selectedJob.id)}
                      disabled={loadingCandidates}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loadingCandidates ? 'animate-spin' : ''}`} />
                      Re-rank
                    </button>
                  </div>

                  <p className="mt-3 line-clamp-2 whitespace-pre-line text-xs leading-relaxed text-zinc-600">
                    {selectedJob.description}
                  </p>
                </div>

                {loadingCandidates ? (
                  <div className="flex flex-col items-center justify-center rounded-md border border-zinc-200 bg-white px-6 py-12 text-center">
                    <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
                    <p className="mt-2.5 text-xs font-medium text-zinc-900">Ranking candidates...</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Scoring resumes and preparing the top 5 breakdowns.
                    </p>
                  </div>
                ) : candidatesError ? (
                  <div className="flex flex-col items-center justify-center rounded-md border border-rose-200 bg-rose-50 px-6 py-10 text-center">
                    <AlertCircle className="h-5 w-5 text-rose-600" />
                    <p className="mt-2 text-xs font-semibold text-rose-900">
                      Unable to load candidates
                    </p>
                    <p className="mt-0.5 max-w-md text-xs text-rose-700">{candidatesError}</p>
                    <button
                      type="button"
                      onClick={() => fetchCandidates(selectedJob.id)}
                      className="mt-3 rounded-md bg-rose-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-800"
                    >
                      Retry
                    </button>
                  </div>
                ) : candidates.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
                    <Users className="mb-2 h-5 w-5 text-zinc-400" />
                    <p className="text-sm font-medium text-zinc-900">No candidate resumes yet</p>
                    <p className="mt-1 max-w-sm text-xs text-zinc-500">
                      Uploaded candidate resumes will be scored and listed here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 tabular-nums">
                        {candidates.length} candidate{candidates.length === 1 ? '' : 's'} · Sorted by match score
                      </p>
                    </div>

                    {candidates.map((candidate, index) => {
                      const application = applicationsByCandidateId[candidate.candidateId];
                      const isUpdating = application && updatingAppId === application.id;
                      return (
                        <article
                          key={`${candidate.candidateId}-${candidate.resumeId}`}
                          className="rounded-md border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-300"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="flex min-w-0 items-start gap-3">
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded border text-xs font-semibold tabular-nums ${
                                  index === 0
                                    ? 'border-zinc-900 bg-zinc-900 text-white'
                                    : 'border-zinc-200 bg-zinc-50 text-zinc-600'
                                }`}
                              >
                                {index + 1}
                              </span>

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="truncate text-sm font-semibold text-zinc-900">
                                    {candidate.candidateName}
                                  </h3>
                                  {application ? (
                                    <ApplicationStatusBadge
                                      status={application.status}
                                      showPrefix
                                    />
                                  ) : (
                                    <span className="inline-flex items-center rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-500">
                                      Not Applied
                                    </span>
                                  )}
                                </div>

                                <div className="mt-1 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-zinc-500">
                                  <span className="inline-flex items-center gap-1">
                                    <Mail className="h-3.5 w-3.5 text-zinc-400" />
                                    {candidate.candidateEmail}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <FileText className="h-3.5 w-3.5 text-zinc-400" />
                                    {candidate.fileName}
                                  </span>
                                  {candidate.uploadedAt && (
                                    <span className="inline-flex items-center gap-1">
                                      <Clock className="h-3.5 w-3.5 text-zinc-400" />
                                      {formatRelativeDate(candidate.uploadedAt)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
                              <ScoreBadge score={candidate.matchScore} />
                              <div className="w-28">
                                <ScoreProgressBar score={candidate.matchScore} />
                              </div>
                            </div>
                          </div>

                          {candidate.explanation ? (
                            <div className="mt-3 rounded border border-zinc-200 bg-zinc-50 px-3 py-2.5">
                              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                                Match Breakdown
                              </p>
                              <p className="text-xs leading-relaxed text-zinc-700">
                                {candidate.explanation}
                              </p>
                            </div>
                          ) : (
                            <p className="mt-2.5 text-[11px] text-zinc-400">
                              Match breakdown is generated for the top 5 candidates.
                            </p>
                          )}

                          {application && (
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2.5">
                              <p className="text-[11px] text-zinc-500">
                                Applied {formatRelativeDate(application.appliedAt)} ·{' '}
                                <span className="font-medium text-zinc-700">
                                  {application.resumeFileName}
                                </span>
                              </p>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isUpdating || application.status === 'SHORTLISTED'}
                                  onClick={() =>
                                    handleUpdateApplicationStatus(application, 'SHORTLISTED')
                                  }
                                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none focus:ring-1 focus:ring-emerald-600/30 disabled:cursor-not-allowed ${
                                    application.status === 'SHORTLISTED'
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 opacity-75'
                                      : 'border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60'
                                  }`}
                                >
                                  {isUpdating ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Check className="h-3 w-3" />
                                  )}
                                  Shortlist
                                </button>

                                <button
                                  type="button"
                                  disabled={isUpdating || application.status === 'REJECTED'}
                                  onClick={() =>
                                    handleUpdateApplicationStatus(application, 'REJECTED')
                                  }
                                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none focus:ring-1 focus:ring-rose-600/30 disabled:cursor-not-allowed ${
                                    application.status === 'REJECTED'
                                      ? 'border-rose-200 bg-rose-50 text-rose-800 opacity-75'
                                      : 'border-zinc-300 bg-white text-zinc-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 disabled:opacity-60'
                                  }`}
                                >
                                  {isUpdating ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <X className="h-3 w-3" />
                                  )}
                                  Reject
                                </button>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>

      {isModalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/40 p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="post-job-title"
          onClick={handleCloseModal}
        >
          <div
            className="w-full max-w-lg rounded-md border border-zinc-200 bg-white shadow-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
              <div>
                <h2 id="post-job-title" className="text-sm font-semibold text-zinc-900">
                  Post Job
                </h2>
                <p className="text-xs text-zinc-500">
                  Include required skills for accurate resume screening.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={postingJob}
                className="rounded p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-50"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateJob} className="space-y-3.5 p-5">
              {postError && (
                <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                  <span>{postError}</span>
                </div>
              )}

              <div>
                <label htmlFor="job-title" className="mb-1 block text-xs font-medium text-zinc-700">
                  Job title
                </label>
                <input
                  id="job-title"
                  type="text"
                  required
                  value={jobForm.title}
                  onChange={(e) => setJobForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g., Senior Java Backend Engineer"
                  className="block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-900/15"
                />
              </div>

              <div>
                <label htmlFor="job-company" className="mb-1 block text-xs font-medium text-zinc-700">
                  Company
                </label>
                <input
                  id="job-company"
                  type="text"
                  required
                  value={jobForm.company}
                  onChange={(e) => setJobForm((prev) => ({ ...prev, company: e.target.value }))}
                  placeholder="Company name"
                  className="block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-900/15"
                />
              </div>

              <div>
                <label
                  htmlFor="job-description"
                  className="mb-1 block text-xs font-medium text-zinc-700"
                >
                  Description &amp; required skills
                </label>
                <textarea
                  id="job-description"
                  required
                  rows={6}
                  value={jobForm.description}
                  onChange={(e) =>
                    setJobForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="Responsibilities, stack (Java 17, Spring Boot, PostgreSQL, Docker...), and experience."
                  className="block w-full resize-y rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-900/15"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-zinc-100 pt-3">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={postingJob}
                  className="rounded-md border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={postingJob}
                  className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {postingJob ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Posting...
                    </>
                  ) : (
                    'Post Job'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
