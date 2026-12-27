import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Loader2,
  RefreshCw,
  Upload,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api, { getApiErrorMessage } from '../api/axios';
import ApplicationStatusBadge from '../components/ApplicationStatusBadge';
import Navbar from '../components/Navbar';
import ScoreBadge, { ScoreProgressBar } from '../components/ScoreBadge';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { formatRelativeDate, formatScore } from '../utils/formatters';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // Matches backend multipart limit

export default function CandidateDashboard() {
  const { user } = useAuth();
  const fileInputRef = useRef(null);

  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [lastUpload, setLastUpload] = useState(null);

  const [matches, setMatches] = useState([]);
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [matchesError, setMatchesError] = useState('');
  const [needsResume, setNeedsResume] = useState(false);
  const [applicationsByJobId, setApplicationsByJobId] = useState({});
  const [applyingJobId, setApplyingJobId] = useState(null);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [toast, setToast] = useState(null);

  const fetchMyApplications = useCallback(async () => {
    try {
      const { data } = await api.get('/applications/my');
      const map = {};
      if (Array.isArray(data)) {
        for (const app of data) {
          map[app.jobId] = app;
        }
      }
      setApplicationsByJobId(map);
    } catch {
      // Preserve current state if background lookup fails.
    }
  }, []);

  const fetchMatches = useCallback(async ({ showToastOnError = false } = {}) => {
    setLoadingMatches(true);
    setMatchesError('');
    setNeedsResume(false);

    try {
      const { data } = await api.get('/resumes/matches');
      const sorted = Array.isArray(data)
        ? [...data].sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
        : [];
      setMatches(sorted);
      if (sorted.length > 0 && sorted[0].explanation) {
        setExpandedIds(new Set([sorted[0].jobId]));
      } else {
        setExpandedIds(new Set());
      }
    } catch (err) {
      if (err?.response?.status === 404) {
        setMatches([]);
        setNeedsResume(true);
      } else {
        const msg = getApiErrorMessage(err, 'Could not load matched jobs.');
        setMatchesError(msg);
        if (showToastOnError) {
          setToast({ type: 'error', title: 'Matching failed', message: msg });
        }
      }
    } finally {
      setLoadingMatches(false);
    }
  }, []);

  useEffect(() => {
    fetchMatches();
    fetchMyApplications();
  }, [fetchMatches, fetchMyApplications]);

  const handleApply = async (job) => {
    if (!job?.jobId || applicationsByJobId[job.jobId] || applyingJobId === job.jobId) {
      return;
    }

    setApplyingJobId(job.jobId);
    try {
      const { data } = await api.post(`/applications/${job.jobId}`);
      setApplicationsByJobId((prev) => ({
        ...prev,
        [job.jobId]: data,
      }));
      setToast({
        type: 'success',
        title: 'Application submitted',
        message: `Applied to "${job.title}" at ${job.company}.`,
      });
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Could not submit your application.');
      if (err?.response?.status === 409) {
        await fetchMyApplications();
      }
      setToast({ type: 'error', title: 'Application failed', message: msg });
    } finally {
      setApplyingJobId(null);
    }
  };

  const validateFile = (file) => {
    if (!file) {
      return 'Select a PDF file.';
    }
    const isPdfName = file.name.toLowerCase().endsWith('.pdf');
    const isPdfType = !file.type || file.type === 'application/pdf';
    if (!isPdfName || !isPdfType) {
      return 'Only PDF files (.pdf) are supported.';
    }
    if (file.size === 0) {
      return 'The selected file is empty.';
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return 'File exceeds the 10 MB limit.';
    }
    return '';
  };

  const handleFileUpload = async (file) => {
    const validationError = validateFile(file);
    if (validationError) {
      setUploadError(validationError);
      setToast({ type: 'error', title: 'Invalid file', message: validationError });
      return;
    }

    setUploadError('');
    setUploading(true);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const { data } = await api.post('/resumes/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(percent);
          }
        },
      });

      setLastUpload(data);
      setUploadProgress(100);
      setToast({
        type: 'success',
        title: 'Resume uploaded',
        message: `${data.fileName} saved. Updating match scores...`,
      });
      await fetchMatches({ showToastOnError: true });
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to upload resume.');
      setUploadError(msg);
      setToast({ type: 'error', title: 'Upload failed', message: msg });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (uploading) return;
    const droppedFile = event.dataTransfer.files?.[0];
    if (droppedFile) {
      handleFileUpload(droppedFile);
    }
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!uploading) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const toggleExplanation = (jobId) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(jobId)) {
        next.delete(jobId);
      } else {
        next.add(jobId);
      }
      return next;
    });
  };

  const topScore = useMemo(() => {
    if (matches.length === 0) return null;
    return formatScore(matches[0].matchScore);
  }, [matches]);

  const appliedCount = useMemo(() => Object.keys(applicationsByJobId).length, [applicationsByJobId]);

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex flex-col gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
              Candidate Workspace
            </h1>
            <p className="mt-0.5 text-xs text-zinc-500">
              Signed in as {user?.name || 'Candidate'}. Upload a PDF resume to rank open positions and track applications.
            </p>
          </div>

          <div className="flex items-center divide-x divide-zinc-200 rounded-md border border-zinc-200 bg-white">
            <div className="px-3.5 py-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                Open Roles
              </p>
              <p className="text-sm font-semibold tabular-nums text-zinc-900">{matches.length}</p>
            </div>
            <div className="px-3.5 py-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                Top Score
              </p>
              <p className="text-sm font-semibold tabular-nums text-zinc-900">
                {topScore !== null ? `${topScore}%` : '—'}
              </p>
            </div>
            <div className="px-3.5 py-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                Applied
              </p>
              <p className="text-sm font-semibold tabular-nums text-zinc-900">{appliedCount}</p>
            </div>
          </div>
        </div>

        <section className="mb-6 rounded-md border border-zinc-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Resume</h2>
              <p className="text-xs text-zinc-500">Text-based PDF, maximum 10 MB.</p>
            </div>
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => !uploading && fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (!uploading && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed px-5 py-6 text-center transition-colors focus:outline-none focus:ring-1 focus:ring-zinc-900/20 ${
              uploading
                ? 'cursor-wait border-zinc-400 bg-zinc-50'
                : isDragging
                ? 'border-zinc-900 bg-zinc-100'
                : 'border-zinc-300 bg-zinc-50/70 hover:border-zinc-400 hover:bg-zinc-50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              disabled={uploading}
              onChange={(e) => {
                const selected = e.target.files?.[0];
                if (selected) handleFileUpload(selected);
              }}
            />

            {uploading ? (
              <div className="w-full max-w-xs">
                <div className="mb-2 flex items-center justify-center gap-2 text-xs font-medium text-zinc-900">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-600" />
                  <span>
                    {uploadProgress < 100
                      ? `Uploading ${uploadProgress}%`
                      : 'Processing resume...'}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-sm border border-zinc-200 bg-zinc-100">
                  <div
                    className={`h-full bg-zinc-900 transition-all duration-300 ${
                      uploadProgress >= 100 ? 'animate-pulse' : ''
                    }`}
                    style={{ width: `${Math.max(8, uploadProgress)}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5 sm:flex-row sm:gap-3">
                <Upload className="h-4 w-4 text-zinc-500" />
                <p className="text-xs text-zinc-600">
                  <span className="font-semibold text-zinc-900 underline underline-offset-2">
                    Select PDF
                  </span>{' '}
                  or drag and drop here to replace your current resume
                </p>
              </div>
            )}
          </div>

          {uploadError && (
            <div className="mt-3 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
              <span>{uploadError}</span>
            </div>
          )}

          {lastUpload && !uploading && (
            <div className="mt-3 flex items-start gap-2.5 rounded-md border border-emerald-200 bg-emerald-50/70 px-3 py-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-zinc-900">
                    <FileText className="h-3.5 w-3.5 text-emerald-700" />
                    {lastUpload.fileName}
                  </span>
                  <span className="text-zinc-600 tabular-nums">
                    {lastUpload.extractedCharCount?.toLocaleString()} chars extracted
                  </span>
                </div>
                {lastUpload.previewText && (
                  <p className="mt-1 line-clamp-1 text-[11px] text-zinc-600">
                    {lastUpload.previewText}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>

        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Matched Jobs</h2>
              <p className="text-xs text-zinc-500">Ranked by match score against your latest resume.</p>
            </div>

            {!needsResume && (
              <button
                type="button"
                onClick={() => {
                  fetchMatches({ showToastOnError: true });
                  fetchMyApplications();
                }}
                disabled={loadingMatches}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingMatches ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            )}
          </div>

          {loadingMatches ? (
            <div className="flex flex-col items-center justify-center rounded-md border border-zinc-200 bg-white px-6 py-12 text-center">
              <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
              <p className="mt-2.5 text-xs font-medium text-zinc-900">Calculating match scores...</p>
              <p className="mt-0.5 text-xs text-zinc-500">Comparing your resume with open roles.</p>
            </div>
          ) : matchesError ? (
            <div className="flex flex-col items-center justify-center rounded-md border border-rose-200 bg-rose-50 px-6 py-10 text-center">
              <AlertCircle className="h-5 w-5 text-rose-600" />
              <p className="mt-2 text-xs font-semibold text-rose-900">Unable to load matched jobs</p>
              <p className="mt-0.5 max-w-md text-xs text-rose-700">{matchesError}</p>
              <button
                type="button"
                onClick={() => fetchMatches()}
                className="mt-3 rounded-md bg-rose-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-800"
              >
                Retry
              </button>
            </div>
          ) : needsResume ? (
            <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
              <FileText className="mb-2 h-5 w-5 text-zinc-400" />
              <p className="text-sm font-medium text-zinc-900">No resume uploaded</p>
              <p className="mt-1 max-w-sm text-xs text-zinc-500">
                Upload a PDF above to calculate match scores and view feedback for open roles.
              </p>
            </div>
          ) : matches.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
              <Building2 className="mb-2 h-5 w-5 text-zinc-400" />
              <p className="text-sm font-medium text-zinc-900">No open roles yet</p>
              <p className="mt-1 max-w-sm text-xs text-zinc-500">
                Your resume is saved. Matched roles will appear here once posted by recruiters.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {matches.map((job, index) => {
                const isExpanded = expandedIds.has(job.jobId);
                const application = applicationsByJobId[job.jobId];
                const isApplying = applyingJobId === job.jobId;
                return (
                  <article
                    key={job.jobId}
                    className="rounded-md border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-300"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-5 min-w-[24px] items-center justify-center rounded border border-zinc-200 bg-zinc-50 px-1 text-[11px] font-medium tabular-nums text-zinc-600">
                            {index + 1}
                          </span>
                          <h3 className="truncate text-sm font-semibold text-zinc-900">
                            {job.title}
                          </h3>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-zinc-500">
                          <span className="inline-flex items-center gap-1 font-medium text-zinc-700">
                            <Building2 className="h-3.5 w-3.5 text-zinc-400" />
                            {job.company}
                          </span>
                          {job.recruiterName && (
                            <span className="inline-flex items-center gap-1">
                              <User className="h-3.5 w-3.5 text-zinc-400" />
                              {job.recruiterName}
                            </span>
                          )}
                          {job.createdAt && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-zinc-400" />
                              {formatRelativeDate(job.createdAt)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-row items-center gap-3 sm:flex-col sm:items-end sm:gap-2">
                        <div className="flex flex-col items-start gap-1.5 sm:items-end">
                          <ScoreBadge score={job.matchScore} />
                          <div className="w-28">
                            <ScoreProgressBar score={job.matchScore} />
                          </div>
                        </div>

                        {application ? (
                          <button
                            type="button"
                            disabled
                            aria-label={`Applied — status ${application.status}`}
                            className="cursor-not-allowed"
                          >
                            <ApplicationStatusBadge status={application.status} showPrefix />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleApply(job)}
                            disabled={isApplying}
                            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isApplying ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Applying...
                              </>
                            ) : (
                              'Apply'
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-3 line-clamp-2 whitespace-pre-line text-xs leading-relaxed text-zinc-600">
                      {job.description}
                    </p>

                    <div className="mt-3 border-t border-zinc-100 pt-2.5">
                      {job.explanation ? (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleExplanation(job.jobId)}
                            className="flex w-full items-center justify-between text-left text-xs font-medium text-zinc-700 transition-colors hover:text-zinc-900"
                          >
                            <span>Match Breakdown</span>
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5 text-zinc-400" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                            )}
                          </button>

                          {isExpanded && (
                            <div className="mt-2 rounded border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs leading-relaxed text-zinc-700 animate-fade-in">
                              {job.explanation}
                            </div>
                          )}
                        </>
                      ) : (
                        <p className="text-[11px] text-zinc-400">
                          Match breakdown is generated for the top 5 roles.
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
