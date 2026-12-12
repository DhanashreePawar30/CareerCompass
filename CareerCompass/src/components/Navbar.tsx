import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Compass, CheckCircle2, ArrowRight, LogOut } from 'lucide-react';
import { useAssessment } from '../context/AssessmentContext';
import { getAuthToken } from '../services/authService';

export const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const { personalDetails, isFiroBComplete, isCustomComplete, logout } = useAssessment();
  const isAuthenticated = Boolean(getAuthToken()) || Boolean(personalDetails.email);
  const showAccountNav = isAuthenticated || isFiroBComplete || isCustomComplete;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F9F8F3]/90 backdrop-blur-md border-b border-[#E5E2D9] transition-all select-none">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-2">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 sm:gap-3 group min-w-0">
          <div className="w-9 h-9 sm:w-11 sm:h-11 shrink-0 rounded-xl bg-[#1E3A34] text-[#F9F8F3] flex items-center justify-center shadow-md group-hover:bg-[#C86D51] transition-all duration-300">
            <Compass className="w-5 h-5 sm:w-6 sm:h-6 group-hover:rotate-45 transition-transform duration-300" />
          </div>
          <div className="min-w-0">
            <span className="font-editorial text-lg sm:text-2xl font-bold tracking-tight text-[#1E3A34] block leading-none truncate">
              Career<span className="text-[#C86D51]">Compass</span>
            </span>
            <span className="text-[9px] sm:text-[10px] tracking-widest uppercase font-medium text-[#5A6E68] block mt-0.5 truncate">
              A Career Fit Engine
            </span>
          </div>
        </Link>

        {/* Primary Action & Logout */}
        <div className="flex items-center gap-2 shrink-0">
          {showAccountNav ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link
                to="/dashboard"
                className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-[#1E3A34] text-[#F9F8F3] hover:bg-[#142824] text-xs sm:text-sm font-semibold transition-all shadow-sm active:scale-[0.98]"
              >
                <CheckCircle2 className="w-4 h-4 text-[#C86D51] shrink-0" />
                <span>
                  Dashboard ({personalDetails.name ? personalDetails.name.split(' ')[0] : 'User'})
                </span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                title="Log out & reset session as new user"
                className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl border border-[#E5E2D9] bg-white text-[#5A6E68] hover:text-[#C86D51] hover:bg-[#FBECE7] hover:border-[#EBC8BC] text-xs sm:text-sm font-semibold transition-all cursor-pointer active:scale-[0.98]"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden xs:inline sm:inline">Log out</span>
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="btn-terracotta flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap"
            >
              <span>Take Assessment</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};
