import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Loader2,
  ArrowRight,
  HeartHandshake,
  ShieldAlert,
} from 'lucide-react';
import gsap from 'gsap';
import { useAssessment } from '../context/AssessmentContext';

const PROCESSING_STEPS = [
  'FIRO-B responses recorded',
  'Inclusion, Control & Affection scores calculated',
  'Interpersonal profile prepared',
];

export const ProcessingPage: React.FC = () => {
  const navigate = useNavigate();
  const { personalDetails, completeFiroB } = useAssessment();
  const [stepIndex, setStepIndex] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    completeFiroB();

    const interval = setInterval(() => {
      setStepIndex((prev) => {
        if (prev < PROCESSING_STEPS.length - 1) return prev + 1;
        clearInterval(interval);
        setIsComplete(true);
        return prev;
      });
    }, 450);

    return () => clearInterval(interval);
  }, [completeFiroB]);

  useEffect(() => {
    if (!isComplete || !containerRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('.proc-reveal', {
        y: 16,
        opacity: 0,
        duration: 0.45,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, containerRef);
    return () => ctx.revert();
  }, [isComplete]);

  const firstName = personalDetails.name?.split(' ')[0];

  return (
    <div ref={containerRef} className="min-h-[calc(100vh-64px)] bg-[#F9F8F3]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto relative">
          <div className="relative z-10 flex flex-col items-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#1E3A34] shadow-md">
              <HeartHandshake className="w-8 h-8 text-[#C86D51]" />
            </div>

            <span className="mt-4 inline-flex badge-terracotta px-3.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-[0.12em]">
              {isComplete ? 'Assessment Complete' : 'Processing FIRO-B'}
            </span>

            <h1 className="font-editorial text-3xl sm:text-[2.35rem] font-bold text-[#1E3A34] leading-tight mt-3">
              {isComplete
                ? `Your FIRO-B Results Are Ready${firstName ? `, ${firstName}` : ''}`
                : 'Preparing Your FIRO-B Results'}
            </h1>

            <p className="text-[#5A6E68] text-sm sm:text-[15px] leading-relaxed mt-3 max-w-xl mx-auto">
              {isComplete
                ? 'Your interpersonal profile has been prepared. View your dashboard to explore the key dimensions of your FIRO-B results.'
                : 'We are processing your responses and preparing your interpersonal profile.'}
            </p>
          </div>
        </div>

        {/* Completion progress */}
        <div className="mt-7 bg-white border border-[#E5E2D9] rounded-2xl p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em] font-bold text-[#C86D51]">
              Assessment progress
            </span>
            <span className="text-[11px] font-semibold text-[#1E3A34]">
              {isComplete ? '54 / 54' : 'Processing'}
            </span>
          </div>

          <div className="h-1.5 bg-[#E8E5DB] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#C86D51] rounded-full transition-all duration-500"
              style={{
                width: isComplete
                  ? '100%'
                  : `${((stepIndex + 1) / PROCESSING_STEPS.length) * 100}%`,
              }}
            />
          </div>
        </div>

        {/* What happened */}
        <section className="mt-5 bg-white border border-[#E5E2D9] rounded-2xl p-5 sm:p-6 shadow-sm">
          <div className="mb-4">
            <p className="text-[10px] font-mono uppercase tracking-[0.12em] font-bold text-[#C86D51]">
              Assessment summary
            </p>
            <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#1E3A34] mt-1">
              {isComplete ? 'Your FIRO-B profile is ready' : 'Preparing your profile'}
            </h2>
          </div>

          <div className="grid gap-2.5">
            {PROCESSING_STEPS.map((item, idx) => {
              const done = isComplete || idx < stepIndex;
              const current = !isComplete && idx === stepIndex;

              return (
                <div
                  key={item}
                  className={`flex items-center gap-3 px-3.5 py-3 rounded-xl border transition-all ${
                    done
                      ? 'bg-[#EBF2F0] border-[#D8E6E1] text-[#1E3A34]'
                      : current
                        ? 'bg-[#FDF5F1] border-[#E9C9BC] text-[#1E3A34]'
                        : 'bg-[#FAF9F5] border-[#E5E2D9] text-[#A2AAA6]'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-4.5 h-4.5 text-[#C86D51] shrink-0" />
                  ) : current ? (
                    <Loader2 className="w-4.5 h-4.5 text-[#1E3A34] animate-spin shrink-0" />
                  ) : (
                    <div className="w-4.5 h-4.5 rounded-full border border-[#D5D1C4] shrink-0" />
                  )}
                  <span className="text-xs sm:text-[13px] font-medium">{item}</span>
                </div>
              );
            })}
          </div>
        </section>

        {isComplete && (
          <>
            {/* What FIRO-B measures */}
            <section className="proc-reveal mt-5">
              <div className="text-center mb-4">
                <p className="text-[10px] font-mono uppercase tracking-[0.12em] font-bold text-[#C86D51]">
                  What your assessment measures
                </p>
                <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#1E3A34] mt-1">
                  Three interpersonal dimensions
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white border border-[#E5E2D9] rounded-xl p-4 shadow-sm">
                  <p className="font-editorial text-lg font-bold text-[#1E3A34]">Inclusion</p>
                  <p className="text-[11px] text-[#5A6E68] mt-1.5 leading-relaxed">
                    Belonging, participation and how you engage with groups.
                  </p>
                </div>

                <div className="bg-white border border-[#E5E2D9] rounded-xl p-4 shadow-sm">
                  <p className="font-editorial text-lg font-bold text-[#1E3A34]">Control</p>
                  <p className="text-[11px] text-[#5A6E68] mt-1.5 leading-relaxed">
                    Responsibility, influence and how you approach decisions.
                  </p>
                </div>

                <div className="bg-white border border-[#E5E2D9] rounded-xl p-4 shadow-sm">
                  <p className="font-editorial text-lg font-bold text-[#1E3A34]">Affection</p>
                  <p className="text-[11px] text-[#5A6E68] mt-1.5 leading-relaxed">
                    Connection, openness and interpersonal closeness.
                  </p>
                </div>
              </div>
            </section>

            <div className="proc-reveal mt-5 p-4 rounded-xl bg-[#FBECE7] border border-[#EBC8BC] text-xs text-[#7D3520] flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[#C86D51] shrink-0 mt-0.5" />
              <span>
                FIRO-B interpersonal metrics remain separate from CCA30 career rankings, and formal clinical reports remain restricted under <strong>SYNTHETIC_PROTOTYPE_ONLY</strong>.
              </span>
            </div>

            {/* CCA30 Career Assessment CTA */}
            <section className="proc-reveal mt-5 bg-[#F2F0E6] border border-[#E5E2D9] rounded-2xl p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[10px] font-mono uppercase tracking-[0.12em] font-bold text-[#C86D51]">
                    Next Assessment Step
                  </p>
                  <h3 className="font-editorial text-lg sm:text-xl font-bold text-[#1E3A34]">
                    Continue to CCA30 Career Assessment
                  </h3>
                  <p className="text-[11px] sm:text-xs text-[#5A6E68] leading-relaxed max-w-2xl">
                    Complete the 30-question CCA30 Career Assessment to explore your RIASEC interests, 11 career clusters, reasoning profile, and explainable career directions.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/assessment/custom')}
                  className="btn-forest shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold shadow-sm cursor-pointer"
                >
                  <span>Open CCA30 Career Assessment</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>

            {/* CTA */}
            <div className="proc-reveal text-center mt-6">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="btn-terracotta inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold shadow-md group cursor-pointer"
              >
                <span>Open CareerCompass Dashboard</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>

              <p className="text-[10px] text-[#7A817C] mt-2.5">
                Your dashboard displays both your CCA30 Career Assessment and FIRO-B results independently.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
