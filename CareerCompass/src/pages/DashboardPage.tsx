import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  CartesianGrid,
} from 'recharts';
import {
  ArrowRight,
  Users,
  SlidersHorizontal,
  Heart,
  Loader2,
  Lightbulb,
  UserCheck,
  CheckCircle2,
  BrainCircuit,
  Compass,
  Clock,
  ShieldAlert,
  AlertCircle,
  RotateCcw,
  GraduationCap,
  Briefcase,
  User,
} from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { useAssessment } from '../context/AssessmentContext';
import { FIRO_B_QUESTIONS } from '../data/firoBQuestions';
import {
  fetchCca30Attempts,
  fetchCca30Results,
  fetchLatestCca30Attempt,
  type Cca30AttemptRecord,
  type Cca30AttemptSummary,
  type Cca30ScoredResult,
} from '../services/cca30Service';
import { getAuthToken } from '../services/authService';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export const DashboardPage: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    personalDetails,
    academicDetails,
    firoBAnswers,
    firoBNormalizedScores,
    firoBDisplayScores,
    isFiroBComplete,
    firoBAiInsight,
    isLoadingAi,
    generateFiroBAiInsight,
  } = useAssessment();

  const hasAuthToken = Boolean(getAuthToken());
  const [latestCca30, setLatestCca30] = useState<Cca30AttemptRecord | null>(null);
  const [scoredCca30, setScoredCca30] = useState<{
    attemptId: string;
    results: Cca30ScoredResult;
  } | null>(null);
  const [cca30History, setCca30History] = useState<Cca30AttemptSummary[]>([]);
  const [cca30Loading, setCca30Loading] = useState<boolean>(hasAuthToken);
  const [cca30Error, setCca30Error] = useState<string | null>(null);
  const [showFiroBReleaseNotice, setShowFiroBReleaseNotice] = useState<boolean>(false);

  useEffect(() => {
    if (!hasAuthToken) return;

    let active = true;
    Promise.all([fetchLatestCca30Attempt(), fetchCca30Attempts()])
      .then(async ([latestRes, history]) => {
        if (!active) return;
        const latest = latestRes?.attempt ?? null;
        setLatestCca30(latest);
        setCca30History(history);
        setCca30Error(null);

        if (latest?.status === 'scored' && latest.results) {
          setScoredCca30({ attemptId: latest._id, results: latest.results });
          return;
        }

        const latestScoredSummary = history.find((item) => item.status === 'scored');
        if (latestScoredSummary) {
          const full = await fetchCca30Results(latestScoredSummary._id);
          if (active) {
            setScoredCca30({ attemptId: full.attemptId, results: full.results });
          }
        } else {
          setScoredCca30(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        setCca30Error(
          err instanceof Error && err.message !== 'AUTH_REQUIRED'
            ? err.message
            : 'Please sign in to load your CCA30 Career Assessment data.'
        );
      })
      .finally(() => {
        if (active) setCca30Loading(false);
      });

    return () => {
      active = false;
    };
  }, [hasAuthToken, personalDetails.email]);

  useEffect(() => {
    if (isFiroBComplete && !firoBAiInsight && !isLoadingAi) {
      generateFiroBAiInsight();
    }
  }, [isFiroBComplete, firoBAiInsight, isLoadingAi, generateFiroBAiInsight]);

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.from('.dash-hero', {
        y: 16,
        opacity: 0,
        duration: 0.45,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
      gsap.from('.dash-stagger', {
        y: 18,
        opacity: 0,
        duration: 0.42,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    },
    { scope: containerRef }
  );

  useGSAP(
    () => {
      if (!scoredCca30) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.from('.dash-rec-card', {
        y: 14,
        opacity: 0,
        duration: 0.35,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    },
    { scope: containerRef, dependencies: [Boolean(scoredCca30)] }
  );

  const effectiveLatestCca30 = hasAuthToken ? latestCca30 : null;
  const effectiveScoredCca30 = hasAuthToken ? scoredCca30 : null;
  const effectiveHistory = hasAuthToken ? cca30History : [];
  const effectiveLoading = hasAuthToken && cca30Loading;

  const firoBAnsweredCount = Object.keys(firoBAnswers).length;
  const firoBProgressPct = Math.round((firoBAnsweredCount / FIRO_B_QUESTIONS.length) * 100);
  const firoBStatusLabel = isFiroBComplete
    ? 'Completed'
    : firoBAnsweredCount > 0
      ? `In Progress (${firoBAnsweredCount}/${FIRO_B_QUESTIONS.length})`
      : 'Not Started';

  const cca30AnsweredCount = effectiveLatestCca30
    ? Object.keys(effectiveLatestCca30.rawResponses || {}).length
    : 0;
  const cca30ProgressPct =
    effectiveLatestCca30?.status === 'scored'
      ? 100
      : Math.round((cca30AnsweredCount / 30) * 100);
  const cca30StatusLabel = effectiveLoading
    ? 'Loading...'
    : effectiveLatestCca30?.status === 'scored'
      ? 'Completed (30/30)'
      : effectiveLatestCca30
        ? `In Progress (${cca30AnsweredCount}/30)`
        : 'Not Started';

  const firoBBarData = [
    { name: 'Expressed Inc.', score: firoBDisplayScores.EI, fill: '#1E3A34' },
    { name: 'Wanted Inc.', score: firoBDisplayScores.WI, fill: '#2C524A' },
    { name: 'Expressed Ctrl', score: firoBDisplayScores.EC, fill: '#C86D51' },
    { name: 'Wanted Ctrl', score: firoBDisplayScores.WC, fill: '#D9856C' },
    { name: 'Expressed Aff.', score: firoBDisplayScores.EA, fill: '#4A6B5D' },
    { name: 'Wanted Aff.', score: firoBDisplayScores.WA, fill: '#5F8576' },
  ];

  const dimensions = [
    {
      title: 'Inclusion',
      expressed: firoBDisplayScores.EI,
      wanted: firoBDisplayScores.WI,
      expressedBandScore: firoBNormalizedScores.EI,
      wantedBandScore: firoBNormalizedScores.WI,
      icon: Users,
      description:
        'Your tendency to initiate social involvement and the amount of inclusion you prefer from others.',
    },
    {
      title: 'Control',
      expressed: firoBDisplayScores.EC,
      wanted: firoBDisplayScores.WC,
      expressedBandScore: firoBNormalizedScores.EC,
      wantedBandScore: firoBNormalizedScores.WC,
      icon: SlidersHorizontal,
      description:
        'How comfortable you feel taking charge and how much structure or direction you prefer from others.',
    },
    {
      title: 'Affection',
      expressed: firoBDisplayScores.EA,
      wanted: firoBDisplayScores.WA,
      expressedBandScore: firoBNormalizedScores.EA,
      wantedBandScore: firoBNormalizedScores.WA,
      icon: Heart,
      description:
        'How openly you build warmth and closeness in teams and how much personal warmth you prefer in return.',
    },
  ];

  const getBandLabel = (score: number) => {
    if (score >= 67) return 'High';
    if (score >= 34) return 'Medium';
    return 'Low';
  };

  const highestExpressed = dimensions.reduce((prev, curr) =>
    curr.expressed > prev.expressed ? curr : prev
  );
  const highestWanted = dimensions.reduce((prev, curr) =>
    curr.wanted > prev.wanted ? curr : prev
  );
  const firoBSummary = `Your highest expressed area is ${highestExpressed.title} (${highestExpressed.expressed.toFixed(1)}/9), and your highest wanted area is ${highestWanted.title} (${highestWanted.wanted.toFixed(1)}/9).`;

  const riasecTopDimensions = effectiveScoredCca30
    ? effectiveScoredCca30.results.riasec.rankedOrder
        .slice(0, 6)
        .map((code) => effectiveScoredCca30.results.riasec.dimensions[code])
    : [];

  const riasecChartData = riasecTopDimensions.map((dim, idx) => ({
    name: dim.code,
    fullLabel: dim.label,
    score: dim.relativeRankingIndex ?? 0,
    fill: idx < 3 ? '#C86D51' : '#8BA49C',
  }));

  const firstName = personalDetails.name?.split(' ')[0] || 'Student';

  return (
    <div ref={containerRef} className="min-h-screen bg-[#F9F8F3] py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* WELCOME & PROFILE HERO */}
        <section className="dash-hero rounded-2xl bg-[#1E3A34] text-[#F9F8F3] p-6 sm:p-8 shadow-md border border-[#2C524A]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[10px] font-mono font-bold uppercase tracking-wider text-[#D98970]">
                <span>Unified Student Workspace</span>
              </div>
              <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-white leading-tight">
                Welcome back, {firstName}
              </h1>
              <p className="text-sm text-[#D8E2DE] leading-relaxed">
                Track your <strong>CCA30 Career Assessment</strong> and your separate{' '}
                <strong>FIRO-B Assessment</strong> side by side. Each assessment is scored and displayed independently.
              </p>

              {/* Profile Details Pills */}
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#142824] border border-[#2C524A] text-[#F9F8F3]">
                  <User className="w-3.5 h-3.5 text-[#C86D51]" />
                  <span>{personalDetails.email || 'Authenticated Session'}</span>
                </span>
                {academicDetails?.educationLevel && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#142824] border border-[#2C524A] text-[#F9F8F3]">
                    <GraduationCap className="w-3.5 h-3.5 text-[#C86D51]" />
                    <span>{academicDetails.educationLevel}</span>
                  </span>
                )}
                {academicDetails?.courseStream && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#142824] border border-[#2C524A] text-[#F9F8F3]">
                    <Briefcase className="w-3.5 h-3.5 text-[#C86D51]" />
                    <span>{academicDetails.courseStream}</span>
                  </span>
                )}
                {academicDetails.skillTags.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#142824] border border-[#2C524A] text-[#F9F8F3]">
                    <span>{academicDetails.skillTags.length} Skills Recorded</span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/profile"
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-colors"
              >
                Edit Profile
              </Link>
              <Link
                to="/assessment"
                className="btn-terracotta px-5 py-2.5 rounded-xl text-xs font-semibold gap-2"
              >
                <span>Open Assessment Hub</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Dual Assessment Summary Strip */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 pt-6 border-t border-white/15">
            <div className="p-4 rounded-xl bg-[#142824] border border-[#2C524A] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#C86D51]/20 border border-[#C86D51]/40 flex items-center justify-center shrink-0">
                  <Compass className="w-5 h-5 text-[#C86D51]" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#A2B5AF]">CCA30 Career Assessment</p>
                  <p className="text-sm font-bold text-white truncate">{cca30StatusLabel}</p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-[#D98970] shrink-0">
                {cca30ProgressPct}%
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[#142824] border border-[#2C524A] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
                  <BrainCircuit className="w-5 h-5 text-[#D98970]" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#A2B5AF]">FIRO-B Assessment</p>
                  <p className="text-sm font-bold text-white truncate">{firoBStatusLabel}</p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-[#D98970] shrink-0">
                {firoBProgressPct}%
              </span>
            </div>
          </div>
        </section>

        {/* SECTION 1: CCA30 CAREER ASSESSMENT (INDEPENDENT) */}
        <section className="dash-stagger space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#C86D51]">
                Career Exploration Battery
              </span>
              <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1E3A34] mt-1">
                CCA30 Career Assessment
              </h2>
              <p className="text-xs sm:text-sm text-[#5A6E68] mt-1">
                Interests (RIASEC), 11 career clusters, reasoning summary, and explainable career directions.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {effectiveScoredCca30 && (
                <Link
                  to={`/assessment/cca30-results/${effectiveScoredCca30.attemptId}`}
                  className="btn-terracotta px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  <span>View Full CCA30 Results</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
              <Link
                to={
                  effectiveLatestCca30?.status === 'scored'
                    ? '/assessment/custom?new=1'
                    : '/assessment/custom'
                }
                className="px-4 py-2.5 rounded-xl border border-[#E5E2D9] bg-white text-[#1E3A34] hover:bg-[#F2F0E6] text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                {effectiveLatestCca30?.status === 'scored' ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5 text-[#C86D51]" />
                    <span>Start New Attempt</span>
                  </>
                ) : (
                  <>
                    <span>
                      {effectiveLatestCca30
                        ? 'Resume CCA30 Career Assessment'
                        : 'Start CCA30 Career Assessment'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#C86D51]" />
                  </>
                )}
              </Link>
            </div>
          </div>

          {effectiveLoading && (
            <div className="editorial-card p-8 bg-white border border-[#E5E2D9] flex items-center justify-center gap-3">
              <Loader2 className="w-5 h-5 animate-spin text-[#C86D51]" />
              <span className="text-sm font-semibold text-[#1E3A34]">
                Loading CCA30 Career Assessment data...
              </span>
            </div>
          )}

          {!effectiveLoading && cca30Error && (
            <div className="p-4 rounded-xl bg-[#FBECE7] border border-[#EBC8BC] text-[#7D3520] text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{cca30Error}</span>
            </div>
          )}

          {!effectiveLoading && !cca30Error && (
            <div className="editorial-card p-6 sm:p-7 bg-white border border-[#E5E2D9] space-y-6">
              {/* Status & Progress Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E5E2D9]">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#1E3A34] text-[#F9F8F3] flex items-center justify-center shrink-0">
                    <Compass className="w-5 h-5 text-[#C86D51]" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#1E3A34]">Assessment Status:</span>
                      <span className="badge-forest px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                        {cca30StatusLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[#5A6E68] mt-0.5">
                      {effectiveScoredCca30
                        ? 'Your latest scored career exploration results are available below.'
                        : effectiveLatestCca30
                          ? 'Your in-progress responses are saved automatically. Resume anytime.'
                          : 'Complete the 30-question assessment to unlock RIASEC, aptitude, and career insights.'}
                    </p>
                  </div>
                </div>

                <div className="w-full sm:w-56 space-y-1.5">
                  <div className="flex justify-between text-xs font-mono font-semibold text-[#5A6E68]">
                    <span>Questions</span>
                    <span>
                      {effectiveLatestCca30?.status === 'scored'
                        ? '30/30'
                        : `${cca30AnsweredCount}/30`}
                    </span>
                  </div>
                  <div className="h-2 bg-[#E5E2D9] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#C86D51] rounded-full transition-all duration-300"
                      style={{ width: `${cca30ProgressPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {effectiveScoredCca30 ? (
                <div className="space-y-6">
                  {/* RIASEC Chart + Aptitude */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-7 p-5 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-editorial text-xl font-bold text-[#1E3A34]">
                            RIASEC Interest Profile
                          </h3>
                          <p className="text-xs text-[#5A6E68]">
                            Relative ranking index across all 6 interest themes
                          </p>
                        </div>
                        <span className="px-3 py-1 rounded-lg bg-[#1E3A34] text-[#F9F8F3] text-xs font-mono font-bold">
                          Top-3: {effectiveScoredCca30.results.riasec.topThreeCode}
                        </span>
                      </div>

                      <div className="h-[210px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={riasecChartData}
                            margin={{ top: 8, right: 12, left: -18, bottom: 4 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#E5E2D9" vertical={false} />
                            <XAxis
                              dataKey="name"
                              tick={{ fill: '#1E3A34', fontSize: 12, fontWeight: 700 }}
                              axisLine={{ stroke: '#D5D1C4' }}
                              tickLine={false}
                            />
                            <YAxis
                              domain={[0, 100]}
                              tick={{ fill: '#5A6E68', fontSize: 11 }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#FFFFFF',
                                borderColor: '#E5E2D9',
                                borderRadius: '10px',
                                fontSize: '12px',
                              }}
                              formatter={(value, _name, item) => [
                                `${value ?? 0} idx`,
                                (item?.payload as { fullLabel?: string })?.fullLabel ?? 'Dimension',
                              ]}
                            />
                            <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                              {riasecChartData.map((entry, idx) => (
                                <Cell key={idx} fill={entry.fill} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {riasecTopDimensions.slice(0, 3).map((dim) => (
                          <div
                            key={dim.code}
                            className="p-2.5 rounded-lg bg-white border border-[#E5E2D9]"
                          >
                            <div className="flex items-center justify-between text-xs font-bold text-[#1E3A34]">
                              <span>{dim.label}</span>
                              <span className="font-mono text-[#C86D51]">{dim.code}</span>
                            </div>
                            <p className="text-[11px] text-[#5A6E68] mt-0.5">{dim.absoluteLevel}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="lg:col-span-5 p-5 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] flex flex-col justify-between space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h3 className="font-editorial text-xl font-bold text-[#1E3A34]">
                            Aptitude &amp; Reasoning
                          </h3>
                          <p className="text-xs text-[#5A6E68]">10-item reasoning summary</p>
                        </div>
                        <span className="badge-terracotta px-3 py-1 rounded-lg text-sm font-mono font-bold">
                          {effectiveScoredCca30.results.aptitude.totalScore}/
                          {effectiveScoredCca30.results.aptitude.maxTotalScore}
                        </span>
                      </div>

                      <div className="space-y-2.5 flex-1">
                        {Object.values(effectiveScoredCca30.results.aptitude.categories).map(
                          (cat) => (
                            <div
                              key={cat.area}
                              className="p-3 rounded-xl bg-white border border-[#E5E2D9] flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#1E3A34] truncate">
                                  {cat.area}
                                </p>
                                <p className="text-[11px] text-[#5A6E68]">
                                  Provisional Band: {cat.band}
                                </p>
                              </div>
                              <span className="font-mono text-sm font-bold text-[#C86D51] shrink-0">
                                {cat.score}/{cat.maxScore}
                              </span>
                            </div>
                          )
                        )}
                      </div>

                      <p className="text-[11px] text-[#7A817C] leading-relaxed">
                        Aptitude bands offer exploratory context and never permanently close career paths.
                      </p>
                    </div>
                  </div>

                  {/* Field Insights & Top Career Recommendations */}
                  <div className="p-5 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="font-editorial text-xl font-bold text-[#1E3A34]">
                          Career Field Insights &amp; Top Recommendations
                        </h3>
                        <p className="text-xs text-[#5A6E68]">
                          Top field clusters and career directions from your CCA30 Career Assessment
                        </p>
                      </div>
                      <Link
                        to={`/assessment/cca30-results/${effectiveScoredCca30.attemptId}`}
                        className="text-xs font-semibold text-[#C86D51] hover:underline flex items-center gap-1"
                      >
                        <span>Inspect Full Breakdown</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {effectiveScoredCca30.results.fieldClusters.rankedClusters
                        .slice(0, 4)
                        .map((cluster) => (
                          <span
                            key={cluster.code}
                            className="px-3 py-1.5 rounded-lg bg-white border border-[#E5E2D9] text-xs font-semibold text-[#1E3A34]"
                          >
                            {cluster.name}{' '}
                            <span className="font-mono text-[#C86D51]">({cluster.fieldScore})</span>
                          </span>
                        ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                      {effectiveScoredCca30.results.recommendations.slice(0, 3).map((rec) => (
                        <div
                          key={rec.careerId}
                          className="dash-rec-card p-4 rounded-xl bg-white border border-[#E5E2D9] space-y-2 flex flex-col justify-between"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-bold text-sm text-[#1E3A34]">
                                {rec.careerName}
                              </span>
                              <span className="badge-forest px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0">
                                {rec.confidenceLabel}
                              </span>
                            </div>
                            <p className="text-xs text-[#5A6E68] line-clamp-2 leading-relaxed">
                              {rec.explanation}
                            </p>
                          </div>
                          <p className="text-[10px] text-[#7A817C] pt-1">
                            {rec.metadataReviewStatus === 'EXPERT_APPROVED'
                              ? 'Expert approved'
                              : 'Prototype metadata (pending expert review)'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[#1E3A34]">
                      {effectiveLatestCca30
                        ? 'Your CCA30 Career Assessment is in progress'
                        : 'No completed CCA30 Career Assessment yet'}
                    </p>
                    <p className="text-xs text-[#5A6E68]">
                      Complete all 30 questions across interests, career fields, reasoning, and work preferences to unlock your personalized career guidance report.
                    </p>
                  </div>
                  <Link
                    to="/assessment/custom"
                    className="btn-terracotta px-5 py-2.5 rounded-xl text-xs font-semibold gap-1.5 shrink-0"
                  >
                    <span>{effectiveLatestCca30 ? 'Resume Assessment' : 'Start Assessment'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          )}
        </section>

        {/* SECTION 2: FIRO-B ASSESSMENT (INDEPENDENT) */}
        <section className="dash-stagger space-y-5 pt-4 border-t border-[#E5E2D9]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#C86D51]">
                Interpersonal Self-Reflection (Independent of Career Ranking)
              </span>
              <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1E3A34] mt-1">
                FIRO-B Assessment
              </h2>
              <p className="text-xs sm:text-sm text-[#5A6E68] mt-1">
                Inclusion, Control, and Affection patterns across expressed and wanted behaviors.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFiroBReleaseNotice((prev) => !prev)}
                className="px-4 py-2.5 rounded-xl border border-[#E5E2D9] bg-white text-[#1E3A34] hover:bg-[#F2F0E6] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-[#C86D51]" />
                <span>View Report &amp; Policy Status</span>
              </button>
              <Link
                to="/assessment/firo-b"
                className="btn-forest px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                <span>
                  {isFiroBComplete
                    ? 'Retake FIRO-B'
                    : firoBAnsweredCount > 0
                      ? 'Continue FIRO-B'
                      : 'Take FIRO-B Assessment'}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#C86D51]" />
              </Link>
            </div>
          </div>

          {showFiroBReleaseNotice && (
            <div className="p-4 rounded-xl bg-[#FBECE7] border border-[#EBC8BC] text-xs text-[#7D3520] space-y-1">
              <p className="font-bold">
                FIRO-B Participant Report Release Restricted (SYNTHETIC_PROTOTYPE_ONLY)
              </p>
              <p>
                Formal 0–9 FIRO-B rule-matched reports remain restricted pending clinical review and release-policy approval. Your dashboard displays non-diagnostic interpersonal reflection dimensions only when the FIRO-B questionnaire is completed.
              </p>
            </div>
          )}

          {!isFiroBComplete ? (
            <div className="editorial-card p-6 bg-white border border-[#E5E2D9] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <BrainCircuit className="w-5 h-5 text-[#C86D51] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[#1E3A34]">FIRO-B Status:</span>
                    <span className="badge-terracotta px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                      {firoBStatusLabel}
                    </span>
                  </div>
                  <p className="text-xs text-[#5A6E68]">
                    Complete all 54 items to inspect your Inclusion, Control, and Affection interpersonal patterns.
                  </p>
                </div>
              </div>
              <Link
                to="/assessment/firo-b"
                className="btn-terracotta px-5 py-2.5 rounded-xl text-xs font-semibold gap-1.5 shrink-0"
              >
                <span>{firoBAnsweredCount > 0 ? 'Continue FIRO-B' : 'Start FIRO-B'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Bar Chart */}
                <div className="lg:col-span-5 editorial-card p-5 sm:p-6 bg-white border border-[#E5E2D9] flex flex-col justify-between space-y-4">
                  <div className="flex items-center justify-between border-b border-[#E5E2D9] pb-3">
                    <div>
                      <h3 className="font-editorial text-xl font-bold text-[#1E3A34]">
                        Interpersonal Matrix
                      </h3>
                      <p className="text-xs text-[#5A6E68]">Expressed vs. Wanted (0–9 scale)</p>
                    </div>
                    <span className="badge-forest px-2.5 py-1 rounded-full text-[11px] font-semibold">
                      Completed
                    </span>
                  </div>

                  <div className="h-[240px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={firoBBarData}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 16, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E2D9" horizontal={false} />
                        <XAxis
                          type="number"
                          domain={[0, 9]}
                          tick={{ fill: '#5A6E68', fontSize: 11 }}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          tick={{ fill: '#1E3A34', fontSize: 11, fontWeight: 600 }}
                          width={100}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#FFFFFF',
                            borderColor: '#E5E2D9',
                            borderRadius: '10px',
                            fontSize: '12px',
                          }}
                          formatter={(value) => [`${Number(value).toFixed(1)} / 9`, 'Score']}
                        />
                        <Bar dataKey="score" radius={[0, 6, 6, 0]}>
                          {firoBBarData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 3 Dimension Cards */}
                <div className="lg:col-span-7 grid grid-cols-1 gap-4">
                  {dimensions.map((d) => {
                    const IconComp = d.icon;
                    return (
                      <div
                        key={d.title}
                        className="editorial-card p-5 bg-white border border-[#E5E2D9] space-y-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-xl bg-[#F2F0E6] border border-[#E5E2D9] flex items-center justify-center shrink-0">
                            <IconComp className="w-5 h-5 text-[#C86D51]" />
                          </div>
                          <div>
                            <h3 className="font-editorial text-lg font-bold text-[#1E3A34]">
                              {d.title}
                            </h3>
                            <p className="text-xs text-[#5A6E68]">{d.description}</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <div className="p-3 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] flex items-center justify-between">
                            <div>
                              <p className="text-[9px] uppercase tracking-wider font-bold text-[#5A6E68]">
                                Expressed
                              </p>
                              <p className="font-editorial text-xl font-bold text-[#1E3A34] mt-0.5">
                                {d.expressed.toFixed(1)} / 9
                              </p>
                            </div>
                            <span className="badge-forest px-2 py-0.5 rounded text-[10px] font-semibold">
                              {getBandLabel(d.expressedBandScore)}
                            </span>
                          </div>

                          <div className="p-3 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] flex items-center justify-between">
                            <div>
                              <p className="text-[9px] uppercase tracking-wider font-bold text-[#5A6E68]">
                                Wanted
                              </p>
                              <p className="font-editorial text-xl font-bold text-[#C86D51] mt-0.5">
                                {d.wanted.toFixed(1)} / 9
                              </p>
                            </div>
                            <span className="badge-terracotta px-2 py-0.5 rounded text-[10px] font-semibold">
                              {getBandLabel(d.wantedBandScore)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Snapshot */}
              <div className="editorial-card p-5 sm:p-6 bg-white border border-[#E5E2D9] shadow-sm space-y-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#C86D51]">
                  Expressed vs. Wanted Summary
                </span>
                <p className="text-sm text-[#5A6E68] leading-relaxed">{firoBSummary}</p>
                <p className="text-[10px] text-[#8A948F]">
                  Non-diagnostic reflection only; formal FIRO-B reporting remains restricted under SYNTHETIC_PROTOTYPE_ONLY.
                </p>
              </div>

              {isLoadingAi && (
                <div className="bg-white p-6 rounded-2xl border border-[#E5E2D9] flex items-center justify-center gap-3">
                  <Loader2 className="w-5 h-5 text-[#C86D51] animate-spin" />
                  <p className="text-xs font-semibold text-[#1E3A34]">
                    Loading interpersonal narrative...
                  </p>
                </div>
              )}

              {firoBAiInsight && !isLoadingAi && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="bg-[#1E3A34] text-[#F9F8F3] p-6 rounded-2xl space-y-3 shadow-sm">
                    <h4 className="font-editorial text-lg font-bold flex items-center gap-2 text-white">
                      <UserCheck className="w-5 h-5 text-[#C86D51]" />
                      <span>Work Environment Fit</span>
                    </h4>
                    <p className="text-xs text-[#A2B5AF] leading-relaxed">
                      {firoBAiInsight.workEnvironmentFit.preferredEnvironment}
                    </p>
                  </div>
                  <div className="bg-[#FBF9F5] p-6 rounded-2xl border border-[#E5E2D9] shadow-sm">
                    <h4 className="font-editorial text-lg font-bold text-[#1E3A34] flex items-center gap-2 mb-3">
                      <Lightbulb className="w-5 h-5 text-[#C86D51]" />
                      <span>Interpersonal Reflection Suggestions</span>
                    </h4>
                    <ul className="space-y-2 text-xs text-[#1E3A34]">
                      {firoBAiInsight.actionableSuggestions.slice(0, 3).map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#C86D51] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* SECTION 3: UNIFIED ASSESSMENT HISTORY */}
        <section className="dash-stagger space-y-4 pt-4 border-t border-[#E5E2D9]">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-[#C86D51]" />
            <div>
              <h2 className="font-editorial text-2xl font-bold text-[#1E3A34]">
                Unified Assessment History
              </h2>
              <p className="text-xs text-[#5A6E68]">
                Historical attempts across both CCA30 Career Assessment and FIRO-B Assessment.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {effectiveHistory.length === 0 && (
              <div className="editorial-card p-5 bg-white border border-[#E5E2D9] text-xs text-[#5A6E68]">
                No saved CCA30 Career Assessment attempts found yet. Start one from the Assessment Hub to build your history.
              </div>
            )}

            {effectiveHistory.map((item, idx) => (
              <div
                key={item._id}
                className="editorial-card p-4 sm:p-5 bg-white border border-[#E5E2D9] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[#1E3A34]">
                      CCA30 Career Assessment #{effectiveHistory.length - idx}
                    </span>
                    <span className="badge-forest px-2 py-0.5 rounded-full text-[10px] font-semibold">
                      {item.status === 'scored' ? 'Completed' : 'In Progress'}
                    </span>
                    {item.topThreeCode && (
                      <span className="text-[11px] font-mono text-[#C86D51] font-bold">
                        RIASEC: {item.topThreeCode}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5A6E68]">
                    {item.answeredCount}/30 answered · Updated{' '}
                    {new Date(item.submittedAt || item.updatedAt).toLocaleDateString()}
                    {item.topRecommendations[0]
                      ? ` · Top path: ${item.topRecommendations[0].careerName}`
                      : ''}
                  </p>
                </div>

                {item.status === 'scored' ? (
                  <Link
                    to={`/assessment/cca30-results/${item._id}`}
                    className="btn-terracotta px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                  >
                    <span>View Results</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <Link
                    to="/assessment/custom"
                    className="px-4 py-2 rounded-xl border border-[#E5E2D9] bg-[#F9F8F3] text-[#1E3A34] hover:bg-[#F2F0E6] text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <span>Resume</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            ))}

            {/* FIRO-B entry in unified history */}
            <div className="editorial-card p-4 sm:p-5 bg-white border border-[#E5E2D9] flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-[#1E3A34]">FIRO-B Assessment</span>
                  <span className="badge-terracotta px-2 py-0.5 rounded-full text-[10px] font-semibold">
                    {firoBStatusLabel}
                  </span>
                </div>
                <p className="text-xs text-[#5A6E68]">
                  {firoBAnsweredCount}/{FIRO_B_QUESTIONS.length} questions answered · Formal report release restricted (`SYNTHETIC_PROTOTYPE_ONLY`)
                </p>
              </div>
              <Link
                to="/assessment/firo-b"
                className="px-4 py-2 rounded-xl border border-[#E5E2D9] bg-[#F9F8F3] text-[#1E3A34] hover:bg-[#F2F0E6] text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <span>{isFiroBComplete ? 'Review' : 'Open FIRO-B'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
