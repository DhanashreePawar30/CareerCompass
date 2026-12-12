import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeft,
  Brain,
  Compass,
  Layers,
  Loader2,
  Sliders,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  type Cca30ScoredResult,
  fetchCca30Results,
  type ProfileIntake,
} from '../services/cca30Service';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export const Cca30ResultsPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(Boolean(attemptId));
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Cca30ScoredResult | null>(null);
  const [intake, setIntake] = useState<ProfileIntake | undefined>(undefined);

  useEffect(() => {
    if (!attemptId) return;
    fetchCca30Results(attemptId)
      .then((data) => {
        setResults(data.results);
        setIntake(data.profileIntake);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Unable to load CCA30 results.')
      )
      .finally(() => setLoading(false));
  }, [attemptId]);

  useGSAP(
    () => {
      if (!results) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      gsap.from('.cca30-res-header', {
        y: 16,
        opacity: 0,
        duration: 0.45,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('.cca30-res-section', {
        y: 20,
        opacity: 0,
        duration: 0.45,
        stagger: 0.1,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('.cca30-rec-card', {
        y: 18,
        opacity: 0,
        duration: 0.4,
        stagger: 0.08,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: '.cca30-rec-grid',
          start: 'top 90%',
          once: true,
        },
        clearProps: 'transform,opacity',
      });
    },
    { scope: containerRef, dependencies: [Boolean(results)] }
  );

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-[#1E3A34] bg-[#F9F8F3]">
        <Loader2 className="w-8 h-8 animate-spin text-[#C86D51]" />
        <p className="text-sm font-semibold">Loading your CCA30 Career Assessment results...</p>
      </div>
    );
  }

  if (error || !results) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-[#C86D51] mx-auto" />
        <h2 className="font-editorial text-2xl font-bold text-[#1E3A34]">Results Unavailable</h2>
        <p className="text-sm text-[#5A6E68]">
          {error || 'Could not locate scored CCA30 results.'}
        </p>
        <Link
          to="/assessment"
          className="btn-terracotta inline-flex px-5 py-2.5 rounded-xl text-sm font-semibold"
        >
          Back to Assessment Hub
        </Link>
      </div>
    );
  }

  const riasecOrdered = results.riasec.rankedOrder.map((code) => results.riasec.dimensions[code]);
  const riasecChartData = riasecOrdered.map((dim, idx) => ({
    code: dim.code,
    label: dim.label,
    score: dim.relativeRankingIndex ?? 0,
    fill: idx < 3 ? '#C86D51' : '#8BA49C',
  }));

  const clusterChartData = results.fieldClusters.rankedClusters.slice(0, 6).map((c, idx) => ({
    name: c.name.length > 20 ? `${c.name.slice(0, 18)}…` : c.name,
    fullName: c.name,
    score: c.fieldScore,
    fill: c.disliked ? '#9E452B' : idx < 3 ? '#1E3A34' : '#7A8E88',
  }));

  return (
    <div ref={containerRef} className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="cca30-res-header flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-4 mb-2">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A6E68] hover:text-[#1E3A34]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
            </Link>
            <Link
              to="/assessment"
              className="text-xs font-semibold text-[#5A6E68] hover:text-[#1E3A34]"
            >
              Assessment Hub
            </Link>
            <Link
              to="/assessment/custom?new=1"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#C86D51] hover:underline"
            >
              <RotateCcw className="w-3 h-3" /> Start New Attempt
            </Link>
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#1E3A34]">
            CCA30 Career Assessment Results
          </h1>
          <p className="text-sm text-[#5A6E68] mt-1">
            Version: <span className="font-mono">{results.questionBankVersion}</span> · Algorithm:{' '}
            <span className="font-mono">{results.scoringAlgorithmVersion}</span>
            {intake ? ` · Stage: ${intake.educationStage} (${intake.streamOrMainSubjects})` : ''}
          </p>
        </div>

        <div className="px-5 py-2.5 rounded-xl bg-[#1E3A34] text-[#F9F8F3] text-center shadow-sm">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#D98970]">
            Top-3 RIASEC
          </p>
          <p className="font-editorial text-2xl font-bold tracking-widest">
            {results.riasec.topThreeCode}
          </p>
        </div>
      </div>

      {/* Data Quality / Limitations Notice */}
      {(results.riasec.dataQualityFlags.notes.length > 0 || results.fieldClusters.lowOverallExposure) && (
        <div className="cca30-res-section p-4 rounded-xl bg-[#FBECE7] border border-[#EBC8BC] text-[#7D3520] text-xs space-y-1">
          <p className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" /> Exposure &amp; Data-Quality Notes
          </p>
          {results.fieldClusters.lowOverallExposure && (
            <p>
              You selected &quot;None of these yet&quot; for recent experiences. Low scores reflect limited exposure rather than lack of potential.
            </p>
          )}
          {results.riasec.dataQualityFlags.notes.map((n, i) => (
            <p key={i}>{n}</p>
          ))}
        </div>
      )}

      {/* A. Interest Profile (RIASEC) */}
      <section className="cca30-res-section editorial-card p-6 sm:p-8 bg-white border border-[#E5E2D9] space-y-5">
        <div className="flex items-center gap-2.5">
          <Compass className="w-5 h-5 text-[#C86D51]" />
          <h2 className="font-editorial text-2xl font-bold text-[#1E3A34]">
            A. RIASEC Interest Profile
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 p-4 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] space-y-3">
            <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6E68]">
              Relative Ranking Index (0–100)
            </p>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={riasecChartData} margin={{ top: 8, right: 8, left: -20, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E2D9" vertical={false} />
                  <XAxis
                    dataKey="code"
                    tick={{ fill: '#1E3A34', fontSize: 12, fontWeight: 700 }}
                    axisLine={{ stroke: '#D5D1C4' }}
                    tickLine={false}
                  />
                  <YAxis domain={[0, 100]} tick={{ fill: '#5A6E68', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#F9F8F3',
                      borderColor: '#E5E2D9',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                    formatter={(value, _name, item) => [
                      `${value ?? 0} idx`,
                      (item?.payload as { label?: string })?.label ?? 'RIASEC',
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
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-4">
            {riasecOrdered.map((dim) => (
              <div
                key={dim.code}
                className="p-4 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[#1E3A34]">
                    {dim.label} ({dim.code})
                  </span>
                  <span className="badge-forest px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                    {dim.absoluteLevel}
                  </span>
                </div>
                <div className="w-full h-2 bg-[#E5E2D9] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#C86D51] rounded-full"
                    style={{ width: `${dim.relativeRankingIndex ?? 0}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#5A6E68]">
                  Relative ranking index: {dim.relativeRankingIndex ?? 'N/A'} · Pick-one: {dim.pickOnePoints}/6
                  {dim.insufficientExposure ? ' · Insufficient rating exposure (<3 rated)' : ''}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* B. Career Field Interests (11 Clusters) */}
      <section className="cca30-res-section editorial-card p-6 sm:p-8 bg-white border border-[#E5E2D9] space-y-5">
        <div className="flex items-center gap-2.5">
          <Layers className="w-5 h-5 text-[#C86D51]" />
          <h2 className="font-editorial text-2xl font-bold text-[#1E3A34]">
            B. Career Field Interests (11 Clusters)
          </h2>
        </div>

        <div className="p-4 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9]">
          <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6E68] mb-3">
            Top 6 Ranked Field Clusters (Score Range: -2 to +7)
          </p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={clusterChartData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E2D9" horizontal={false} />
                <XAxis type="number" domain={[-2, 7]} tick={{ fill: '#5A6E68', fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={145}
                  tick={{ fill: '#1E3A34', fontSize: 11, fontWeight: 600 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#F9F8F3',
                    borderColor: '#E5E2D9',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  formatter={(value, _name, item) => [
                    `Score: ${value ?? 0}`,
                    (item?.payload as { fullName?: string })?.fullName ?? 'Cluster',
                  ]}
                />
                <Bar dataKey="score" radius={[0, 6, 6, 0]}>
                  {clusterChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {results.fieldClusters.rankedClusters.map((c) => (
            <div
              key={c.code}
              className={`p-4 rounded-xl border space-y-1.5 ${
                c.disliked
                  ? 'bg-[#FBECE7] border-[#EBC8BC]'
                  : 'bg-[#F9F8F3] border-[#E5E2D9]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm text-[#1E3A34]">{c.name}</span>
                <span className="font-mono text-xs font-bold text-[#C86D51]">{c.fieldScore}</span>
              </div>
              <p className="text-xs font-semibold text-[#1E3A34]">{c.evidenceLabel}</p>
              <p className="text-[11px] text-[#5A6E68]">
                Experience ticks: {c.experienceCount} {c.disliked ? '· Marked disliked (downgraded)' : ''}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* C. Aptitude Summary & D. Work Preferences */}
      <div className="cca30-res-section grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="editorial-card p-6 sm:p-8 bg-white border border-[#E5E2D9] space-y-4">
          <div className="flex items-center gap-2.5">
            <Brain className="w-5 h-5 text-[#C86D51]" />
            <h2 className="font-editorial text-2xl font-bold text-[#1E3A34]">
              C. Reasoning Summary
            </h2>
          </div>
          <div className="space-y-3">
            {Object.values(results.aptitude.categories).map((cat) => (
              <div
                key={cat.area}
                className="p-4 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[#1E3A34]">{cat.area}</span>
                  <span className="badge-terracotta px-2.5 py-0.5 rounded-full text-xs font-semibold">
                    {cat.band} ({cat.score}/{cat.maxScore})
                  </span>
                </div>
                <p className="text-xs text-[#5A6E68]">{cat.supportiveMessage}</p>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#7A817C]">{results.aptitude.disclaimer}</p>
        </section>

        <section className="editorial-card p-6 sm:p-8 bg-white border border-[#E5E2D9] space-y-4">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-[#C86D51]" />
            <h2 className="font-editorial text-2xl font-bold text-[#1E3A34]">
              D. Work Preferences
            </h2>
          </div>
          <div className="space-y-3 text-sm">
            <div className="p-4 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9]">
              <p className="text-xs font-bold uppercase text-[#C86D51] mb-1">
                Two Selected Work Values
              </p>
              <ul className="list-disc list-inside text-[#1E3A34] font-medium">
                {results.workPreferences.selectedValueLabels.map((v) => (
                  <li key={v}>{v}</li>
                ))}
              </ul>
            </div>
            <div className="p-4 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9]">
              <p className="text-xs font-bold uppercase text-[#C86D51] mb-1">
                Preferred Work Setting
              </p>
              <p className="text-[#1E3A34] font-medium">{results.workPreferences.workSettingLabel}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9]">
              <p className="text-xs font-bold uppercase text-[#C86D51] mb-1">
                Training Horizon
              </p>
              <p className="text-[#1E3A34] font-medium">
                {results.workPreferences.trainingHorizonLabel}
              </p>
              {results.workPreferences.isTrainingUndecided && (
                <p className="text-xs text-[#5A6E68] mt-1">
                  Marked as Undecided—longer pathways remain visible with duration notes.
                </p>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* E. Career Recommendations */}
      <section className="cca30-res-section editorial-card p-6 sm:p-8 bg-white border border-[#E5E2D9] space-y-5">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-5 h-5 text-[#C86D51]" />
          <div>
            <h2 className="font-editorial text-2xl font-bold text-[#1E3A34]">
              E. Careers to Explore
            </h2>
            <p className="text-xs text-[#5A6E68]">
              Explainable starting points based on your CCA30 Career Assessment responses (FIRO-B is not mixed into this initial ranking).
            </p>
          </div>
        </div>

        <div className="cca30-rec-grid grid grid-cols-1 md:grid-cols-2 gap-5">
          {results.recommendations.map((rec) => (
            <div
              key={rec.careerId}
              className="cca30-rec-card p-5 rounded-2xl bg-[#F9F8F3] border border-[#E5E2D9] space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-editorial text-xl font-bold text-[#1E3A34] break-words">
                    {rec.careerName}
                  </h3>
                  <p className="text-xs text-[#5A6E68]">
                    {rec.primaryClusterName}
                    {rec.secondaryClusterNames && rec.secondaryClusterNames.length > 0
                      ? ` · Secondary: ${rec.secondaryClusterNames.join(', ')}`
                      : rec.secondaryClusterName
                        ? ` · Secondary: ${rec.secondaryClusterName}`
                        : ''}
                  </p>
                </div>
                <div className="flex flex-col sm:items-end gap-1">
                  <span className="badge-forest px-2.5 py-1 rounded-full text-[11px] font-semibold">
                    {rec.confidenceLabel} Confidence
                  </span>
                  {rec.metadataReviewStatus === 'EXPERT_APPROVED' ? (
                    <span className="text-[10px] font-semibold text-emerald-700">
                      Expert-reviewed
                    </span>
                  ) : (
                    <span className="text-[10px] font-medium text-[#7A817C]">
                      Prototype metadata (pending expert review)
                    </span>
                  )}
                </div>
              </div>

              <p className="text-xs text-[#1E3A34] leading-relaxed">{rec.explanation}</p>

              {rec.hasUnverifiedSources && (
                <p className="text-[10px] text-[#7A817C] italic">
                  Qualification/regulatory references on this career require official verification before final release.
                </p>
              )}

              {rec.evidenceBreakdown && rec.evidenceBreakdown.negativeInterestEvidence.length > 0 && (
                <p className="text-[11px] font-semibold text-[#9E452B] bg-[#FBECE7] px-3 py-1.5 rounded-lg">
                  Conflicting / negative evidence: {rec.evidenceBreakdown.negativeInterestEvidence.join('; ')}
                </p>
              )}

              {rec.trainingHorizonNote && (
                <p className="text-[11px] font-semibold text-[#9E452B] bg-[#FBECE7] px-3 py-1.5 rounded-lg">
                  {rec.trainingHorizonNote}
                </p>
              )}

              <div className="text-[11px] text-[#5A6E68] space-y-1">
                <p>
                  <strong>Training Duration:</strong> {rec.typicalTrainingDuration} ({rec.jurisdictionContext})
                </p>
                <p>
                  <strong>Eligibility:</strong> {rec.eligibilityNote}
                </p>
                <p>
                  <strong>Skills to Develop:</strong> {rec.skillsToDevelop.join(', ')}
                </p>
                <p>
                  <strong>Alternative Pathways:</strong> {rec.alternativePathways.join('; ')}
                </p>
                {rec.evidenceBreakdown && rec.evidenceBreakdown.missingInformation.length > 0 && (
                  <p>
                    <strong>Not evaluated (missing data):</strong> {rec.evidenceBreakdown.missingInformation.join(', ')}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        <p className="text-xs text-[#7A817C] border-t border-[#E5E2D9] pt-4">
          {results.limitations}
        </p>
      </section>
    </div>
  );
};
