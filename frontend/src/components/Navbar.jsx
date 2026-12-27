import { LogOut } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { getHomePathForRole, useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const isRecruiter = user?.role === 'RECRUITER';

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link
          to={getHomePathForRole(user?.role)}
          className="flex items-center gap-2.5 text-zinc-900 transition-opacity hover:opacity-80"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded bg-[#336791]">
            <img src="/postgresql.svg" alt="PostgreSQL logo" className="h-4 w-4" />
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-semibold tracking-tight text-zinc-900">SmartResume</span>
            <span className="hidden text-xs text-zinc-400 sm:inline">Resume Screening</span>
          </div>
        </Link>

        {user && (
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2.5 sm:flex">
              <div className="text-right leading-tight">
                <p className="text-xs font-semibold text-zinc-900">{user.name}</p>
                <p className="text-[11px] text-zinc-500">{user.email}</p>
              </div>
              <span className="inline-flex items-center rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                {isRecruiter ? 'Recruiter' : 'Candidate'}
              </span>
            </div>

            <span className="inline-flex items-center rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700 sm:hidden">
              {isRecruiter ? 'Recruiter' : 'Candidate'}
            </span>

            <div className="hidden h-5 w-px bg-zinc-200 sm:block" />

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
