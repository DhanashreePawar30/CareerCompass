import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  HeartHandshake,
  BrainCircuit,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  Loader2,
  AlertCircle,
  ShieldAlert,
  LayoutDashboard,
} from 'lucide-react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { useAssessment } from '../context/AssessmentContext';
import { FIRO_B_QUESTIONS } from '../data/firoBQuestions';
import {
  fetchCca30Attempts,
  fetchLatestCca30Attempt,
  type Cca30AttemptRecord,
  type Cca30AttemptSummary,
} from '../services/cca30Service';
import { getAuthToken } from '../services/authService';

gsap.registerPlugin(useGSAP);

export const AssessmentHubPage: React.FC = () => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const { personalDetails, firoBAnswers, isFiroBComplete, isCustomComplete, resetAssessment } =
    useAssessment();
  const hasAuthToken = Boolean(getAuthToken());
  const [latestCca30, setLatestCca30] = useState<Cca30AttemptRecord | null>(null);
  const [cca30History, setCca30History] = useState<Cca30AttemptSummary[]>([]);
  const [cca30Loading, setCca30Loading] = useState<boolean>(hasAuthToken);
  const [cca30Error, setCca30Error] = useState<string | null>(null);

  useEffect(() => {
    if (!hasAuthToken) return;
    let active = true;

    Promise.all([fetchLatestCca30Attempt(), fetchCca30Attempts()])
      .then(([latest, history]) => {
        if (!active) return;
        setLatestCca30(latest?.attempt ?? null);
        setCca30History(history);
        setCca30Error(null);
      })
      .catch((err) => {
        if (!active) return;
        setCca30Error(
          err instanceof Error && err.message !== 'AUTH_REQUIRED'
            ? err.message
            : 'Unable to load CCA30 status.'
        );
      })
      .finally(() => {
        if (active) setCca30Loading(false);
      });

    return () => {
      active = false;
    };
  }, [hasAuthToken, personalDetails.email, isCustomComplete]);

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.from('.hub-header', {
        y: 16,
        opacity: 0,
        duration: 0.45,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
      gsap.from('.hub-card', {
        y: 22,
        opacity: 0,
        duration: 0.5,
        stagger: 0.12,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    },
    { scope: containerRef }
  );

  const effectiveLatest = hasAuthToken ? latestCca30 : null;
  const effectiveHistory = hasAuthToken ? cca30History : [];
  const effectiveLoading = hasAuthToken && cca30Loading;

  const firoBCount = Object.keys(firoBAnswers).length;
  const firoBProgress = (firoBCount / FIRO_B_QUESTIONS.length) * 100;

  const cca30AnsweredCount = effectiveLatest ? Object.keys(effectiveLatest.rawResponses || {}).length : 0;
  const cca30Progress = (cca30AnsweredCount / 30) * 100;
  const latestScoredAttempt =
    effectiveLatest?.status === 'scored'
      ? effectiveLatest
      : effectiveHistory.find((a) => a.status === 'scored') ?? null;

  const firoBAction = isFiroBComplete
    ? 'View / Retake FIRO-B'
    : firoBCount > 0
      ? 'Continue FIRO-B Assessment'
      : 'Start FIRO-B Assessment';

  return (
    <div ref={containerRef} className="min-h-[calc(100vh-80px)] bg-[#F9F8F3] py-10 sm:py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-9">
        <div className="hub-header text-center space-y-3 max-w-2xl mx-auto">
          <span className="badge-terracotta px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider inline-block">
            Assessment Hub
          </span>
          <h1 className="font-editorial text-3xl sm:text-[2.4rem] font-bold text-[#1E3A34] leading-tight">
            Your CareerCompass Assessments
          </h1>
          <p className="text-[#5A6E68] text-sm sm:text-[15px] leading-relaxed max-w-xl mx-auto">
            Complete the <strong>CCA30 Career Assessment</strong> for career exploration and the separate <strong>FIRO-B Assessment</strong> for interpersonal self-reflection.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-7 items-stretch">
          {/* CCA30 Career Assessment */}
          <div
            className={`hub-card editorial-card p-7 sm:p-8 flex flex-col justify-between relative overflow-hidden border-2 ${
              effectiveLatest?.status === 'scored'
                ? 'border-[#C86D51]/45 bg-[#FBF9F5]'
                : 'border-[#1E3A34]/15 bg-white shadow-md'
            }`}
          >
            <div className="absolute top-4 right-4 badge-forest px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide flex items-center gap-1.5">
              {effectiveLatest?.status === 'scored' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#C86D51]" />
              ) : (
                <span className="w-1.5 h-1.5 rounded-full bg-[#C86D51]" />
              )}
              <span>
                {effectiveLoading
                  ? 'Loading'
                  : effectiveLatest?.status === 'scored'
                    ? 'Completed'
                    : effectiveLatest
                      ? 'In Progress'
                      : 'Ready'}
              </span>
            </div>

            <div className="space-y-5 flex-1">
              <div className="w-12 h-12 rounded-xl bg-[#1E3A34] text-[#F9F8F3] flex items-center justify-center shadow-sm">
                <BrainCircuit className="w-6 h-6 text-[#C86D51]" />
              </div>

              <div>
                <h2 className="font-editorial text-2xl font-bold text-[#1E3A34]">
                  CCA30 Career Assessment
                </h2>
                <p className="text-xs text-[#5A6E68] font-semibold mt-1">
                  30 questions · about 15–20 minutes
                </p>
              </div>

              <p className="text-sm text-[#5A6E68] leading-relaxed">
                Explore your interests across RIASEC themes, 11 career clusters, reasoning areas, and preferred working environments to receive explainable career directions.
              </p>

              <div className="p-4 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] space-y-2">
                <div className="flex justify-between text-xs font-semibold text-[#1E3A34]">
                  <span>Saved Progress</span>
                  <span className="font-mono text-[#C86D51]">
                    {effectiveLatest?.status === 'scored' ? 30 : cca30AnsweredCount} of 30
                  </span>
                </div>
                <div className="w-full h-2 bg-[#E5E2D9] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#C86D51] rounded-full transition-all duration-300"
                    style={{
                      width: `${effectiveLatest?.status === 'scored' ? 100 : cca30Progress}%`,
                    }}
                  />
                </div>
              </div>

              {cca30Error && (
                <div className="p-3 rounded-xl bg-[#FBECE7] border border-[#EBC8BC] text-xs text-[#9E452B] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{cca30Error}</span>
                </div>
              )}

              <ul className="space-y-2 text-xs text-[#1E3A34]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#C86D51] shrink-0" />
                  <span>Interests (RIASEC) &amp; 11 Career Field Clusters</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#C86D51] shrink-0" />
                  <span>Numerical, Verbal &amp; Abstract Reasoning Check</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#C86D51] shrink-0" />
                  <span>Work Values, Setting &amp; Career Pathways</span>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 pt-6">
              {effectiveLoading ? (
                <div className="w-full py-3 rounded-xl border border-[#E5E2D9] bg-[#F9F8F3] text-xs font-semibold text-[#1E3A34] flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#C86D51]" />
                  <span>Checking your saved attempt...</span>
                </div>
              ) : (
                <>
                  {latestScoredAttempt && (
                    <Link
                      to={`/assessment/cca30-results/${latestScoredAttempt._id}`}
                      className="btn-terracotta w-full py-3 rounded-xl text-sm font-semibold gap-2"
                    >
                      <span>View CCA30 Results</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  )}

                  {effectiveLatest?.status === 'scored' ? (
                    <Link
                      to="/assessment/custom?new=1"
                      className="w-full py-3 rounded-xl border border-[#E5E2D9] bg-white hover:bg-[#F2F0E6] text-[#1E3A34] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                    >
                      <RotateCcw className="w-4 h-4 text-[#C86D51]" />
                      <span>Start New CCA30 Attempt</span>
                    </Link>
                  ) : (
                    <Link
                      to="/assessment/custom"
                      className="btn-forest w-full py-3 rounded-xl text-sm font-semibold gap-2"
                    >
                      <span>
                        {effectiveLatest
                          ? 'Resume CCA30 Career Assessment'
                          : 'Start CCA30 Career Assessment'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>

          {/* FIRO-B Assessment */}
          <div
            className={`hub-card editorial-card p-7 sm:p-8 flex flex-col justify-between relative overflow-hidden border-2 ${
              isFiroBComplete
                ? 'border-[#1E3A34]/35 bg-[#FBF9F5]'
                : 'border-[#E5E2D9] bg-white shadow-md'
            }`}
          >
            <div className="absolute top-4 right-4 badge-terracotta px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide flex items-center gap-1.5">
              {isFiroBComplete ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <span className="w-1.5 h-1.5 rounded-full bg-[#C86D51]" />
              )}
              <span>
                {isFiroBComplete ? 'Completed' : firoBCount > 0 ? 'In Progress' : 'Ready'}
              </span>
            </div>

            <div className="space-y-5 flex-1">
              <div className="w-12 h-12 rounded-xl bg-[#F2F0E6] border border-[#E5E2D9] text-[#1E3A34] flex items-center justify-center shadow-xs">
                <HeartHandshake className="w-6 h-6 text-[#C86D51]" />
              </div>

              <div>
                <h2 className="font-editorial text-2xl font-bold text-[#1E3A34]">
                  FIRO-B Assessment
                </h2>
                <p className="text-xs text-[#5A6E68] font-semibold mt-1">
                  54 questions · about 10 minutes
                </p>
              </div>

              <p className="text-sm text-[#5A6E68] leading-relaxed">
                Reflect on how you naturally connect, lead, and collaborate with peers across Inclusion, Control, and Affection dimensions.
              </p>

              <div className="p-4 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] space-y-2">
                <div className="flex justify-between text-xs font-semibold text-[#1E3A34]">
                  <span>Saved Progress</span>
                  <span className="font-mono text-[#1E3A34]">
                    {firoBCount} of {FIRO_B_QUESTIONS.length}
                  </span>
                </div>
                <div className="w-full h-2 bg-[#E5E2D9] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1E3A34] rounded-full transition-all duration-300"
                    style={{ width: `${firoBProgress}%` }}
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FBECE7]/60 border border-[#EBC8BC] text-xs text-[#7D3520] flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-[#C86D51] shrink-0 mt-0.5" />
                <span>
                  Kept strictly separate from CCA30 career rankings. Official 0–9 clinical participant reports remain restricted under <strong>SYNTHETIC_PROTOTYPE_ONLY</strong>.
                </span>
              </div>

              <ul className="space-y-2 text-xs text-[#1E3A34]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1E3A34] shrink-0" />
                  <span>Inclusion, Control &amp; Affection dimensions</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1E3A34] shrink-0" />
                  <span>Expressed vs. Wanted behavior comparisons</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1E3A34] shrink-0" />
                  <span>Keyboard shortcuts (keys 1–6) supported</span>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 pt-6">
              <Link
                to="/assessment/firo-b"
                className="btn-terracotta w-full py-3 rounded-xl text-sm font-semibold gap-2"
              >
                <span>{firoBAction}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              {isFiroBComplete && (
                <Link
                  to="/dashboard"
                  className="w-full py-3 rounded-xl border border-[#E5E2D9] bg-white hover:bg-[#F2F0E6] text-[#1E3A34] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4 text-[#C86D51]" />
                  <span>Open Dashboard Overview</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Footer Action Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[#E5E2D9]">
          <Link
            to="/dashboard"
            className="text-xs font-semibold text-[#1E3A34] hover:text-[#C86D51] flex items-center gap-1.5 transition-colors"
          >
            <LayoutDashboard className="w-4 h-4 text-[#C86D51]" />
            <span>Go to Unified Dashboard &amp; History</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              if (window.confirm('Reset local FIRO-B session responses and start fresh?')) {
                resetAssessment();
                navigate('/');
              }
            }}
            className="text-xs text-[#5A6E68] hover:text-[#C86D51] flex items-center gap-1.5 font-medium transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Local Session</span>
          </button>
        </div>
      </div>
    </div>
  );
};
