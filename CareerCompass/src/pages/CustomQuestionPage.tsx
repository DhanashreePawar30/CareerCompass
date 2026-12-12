import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BrainCircuit,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Loader2,
  AlertCircle,
  GraduationCap,
  Lock,
} from 'lucide-react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { useAssessment } from '../context/AssessmentContext';
import { ProgressBar } from '../components/ProgressBar';
import { getAuthToken } from '../services/authService';
import {
  type Cca30ResponseItem,
  type EducationStage,
  type ProfileIntake,
  type PublicCca30Question,
  type RatingValue,
  saveCca30Progress,
  startOrResumeCca30Attempt,
  submitCca30Attempt,
} from '../services/cca30Service';

gsap.registerPlugin(useGSAP);

const RATING_CHOICES: Array<{ value: RatingValue; label: string }> = [
  { value: 'LIKE_A_LOT', label: 'Like it a lot' },
  { value: 'ITS_OKAY', label: "It's okay" },
  { value: 'NOT_FOR_ME', label: 'Not for me' },
  { value: 'HAVENT_TRIED', label: "Haven't tried it / not sure" },
];

const EDUCATION_STAGE_OPTIONS: Array<{ value: EducationStage; label: string }> = [
  { value: 'CLASS_9_10', label: 'Class 9–10' },
  { value: 'CLASS_11_12', label: 'Class 11–12' },
  { value: 'UNDERGRADUATE', label: 'Undergraduate' },
  { value: 'POSTGRADUATE', label: 'Postgraduate' },
  { value: 'OTHER', label: 'Other' },
];

function isQuestionAnswered(q: PublicCca30Question, resp: Cca30ResponseItem | undefined): boolean {
  if (!resp || resp.format !== q.format) return false;
  if (resp.format === 'single_choice' || resp.format === 'aptitude_mcq') {
    return Boolean(resp.selectedOptionId);
  }
  if (resp.format === 'select_two') {
    return resp.selectedOptionIds.length === 2 && resp.selectedOptionIds[0] !== resp.selectedOptionIds[1];
  }
  if (resp.format === 'select_all_with_exclusive') {
    return resp.selectedOptionIds.length >= 1;
  }
  if (resp.format === 'select_up_to_two_with_exclusive') {
    return resp.selectedOptionIds.length >= 1 && resp.selectedOptionIds.length <= 2;
  }
  if (resp.format === 'rating_grid_6') {
    const acts = q.activities ?? [];
    return acts.length > 0 && acts.every((a) => Boolean(resp.ratings[a.activityId]));
  }
  return false;
}

function checkIntakeComplete(intake: ProfileIntake | null | undefined): boolean {
  if (!intake) return false;
  return (
    intake.streamOrMainSubjects.trim().length > 0 &&
    intake.bestSubjects[0].trim().length > 0 &&
    intake.bestSubjects[1].trim().length > 0
  );
}

function computeResumeStep(
  questions: PublicCca30Question[],
  savedResponses: Record<string, Cca30ResponseItem>,
  savedIntake: ProfileIntake | null | undefined
): number {
  if (!checkIntakeComplete(savedIntake)) return 0;
  const firstUnanswered = questions.find((q) => !isQuestionAnswered(q, savedResponses[q.questionId]));
  if (firstUnanswered) return firstUnanswered.orderIndex;
  return questions.length + 1;
}

export const CustomQuestionPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const forceNewAttempt = searchParams.get('new') === '1';
  const { academicDetails, completeCustom } = useAssessment();
  const hasToken = Boolean(getAuthToken());

  const [loading, setLoading] = useState(hasToken);
  const [authRequired, setAuthRequired] = useState(!hasToken);
  const [error, setError] = useState<string | null>(null);
  const [saveWarning, setSaveWarning] = useState<string | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<PublicCca30Question[]>([]);
  const [responses, setResponses] = useState<Record<string, Cca30ResponseItem>>({});
  const [intake, setIntake] = useState<ProfileIntake>({
    educationStage: 'UNDERGRADUATE',
    streamOrMainSubjects: academicDetails.courseStream || '',
    bestSubjects: ['', ''],
  });

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationMsg, setValidationMsg] = useState<string | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hasToken) return;
    let active = true;

    startOrResumeCca30Attempt(forceNewAttempt)
      .then(({ attempt, questions: qs }) => {
        if (!active) return;
        if (forceNewAttempt) {
          navigate('/assessment/custom', { replace: true });
        }
        if (attempt.status === 'scored') {
          navigate(`/assessment/cca30-results/${attempt._id}`, { replace: true });
          return;
        }
        const savedResponses = attempt.rawResponses || {};
        setAttemptId(attempt._id);
        setQuestions(qs);
        setResponses(savedResponses);
        if (attempt.profileIntake) {
          setIntake(attempt.profileIntake);
        }
        setStep(computeResumeStep(qs, savedResponses, attempt.profileIntake));
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof Error && err.message === 'AUTH_REQUIRED') {
          setAuthRequired(true);
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load CCA30 assessment.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      window.clearTimeout(saveTimer.current);
    };
  }, [hasToken, forceNewAttempt, navigate]);

  useGSAP(
    () => {
      if (loading || authRequired || error) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.fromTo(
        '.cca30-step-card',
        { y: 12, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.28,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        }
      );
    },
    { scope: stageRef, dependencies: [step, loading, authRequired, error] }
  );

  const scheduleSave = (nextResponses: Record<string, Cca30ResponseItem>, nextIntake = intake) => {
    if (!attemptId) return;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      setSaving(true);
      setSaveWarning(null);
      saveCca30Progress(attemptId, {
        ...(checkIntakeComplete(nextIntake) ? { profileIntake: nextIntake } : {}),
        responses: Object.values(nextResponses),
      })
        .catch((err) => {
          if (err instanceof Error && err.message === 'AUTH_REQUIRED') {
            setAuthRequired(true);
          } else {
            setSaveWarning('Could not sync latest answer to server; your local progress is preserved.');
          }
        })
        .finally(() => setSaving(false));
    }, 300);
  };

  const updateResponse = (item: Cca30ResponseItem) => {
    setValidationMsg(null);
    setResponses((prev) => {
      const next = { ...prev, [item.questionId]: item };
      scheduleSave(next);
      return next;
    });
  };

  const currentQuestion = step >= 1 && step <= questions.length ? questions[step - 1] : null;
  const answeredCount = questions.filter((q) => isQuestionAnswered(q, responses[q.questionId])).length;
  const isIntakeComplete = checkIntakeComplete(intake);

  const handleNext = () => {
    setValidationMsg(null);
    if (step === 0) {
      if (!isIntakeComplete) {
        setValidationMsg('Please complete your education stage, stream/subjects, and two best subjects.');
        return;
      }
      if (attemptId) {
        window.clearTimeout(saveTimer.current);
        void saveCca30Progress(attemptId, {
          profileIntake: intake,
          responses: Object.values(responses),
        }).catch((err) => {
          if (err instanceof Error && err.message === 'AUTH_REQUIRED') {
            setAuthRequired(true);
          } else {
            setSaveWarning('Could not sync latest answer to server; your local progress is preserved.');
          }
        });
      }
    }
    if (currentQuestion && !isQuestionAnswered(currentQuestion, responses[currentQuestion.questionId])) {
      setValidationMsg('Please complete this question before continuing.');
      return;
    }
    setStep((s) => Math.min(questions.length + 1, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrevious = () => {
    setValidationMsg(null);
    setStep((s) => Math.max(0, s - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async () => {
    if (!attemptId || submitting) return;
    if (!isIntakeComplete) {
      setValidationMsg('Profile intake is incomplete.');
      setStep(0);
      return;
    }
    const missing = questions.find((q) => !isQuestionAnswered(q, responses[q.questionId]));
    if (missing) {
      setValidationMsg(`Question ${missing.questionId} is incomplete.`);
      setStep(missing.orderIndex);
      return;
    }

    setSubmitting(true);
    setValidationMsg(null);
    try {
      const result = await submitCca30Attempt(attemptId, {
        profileIntake: intake,
        responses: Object.values(responses),
      });
      completeCustom();
      navigate(`/assessment/cca30-results/${result.attempt._id}`);
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_REQUIRED') {
        setAuthRequired(true);
      } else {
        setValidationMsg(err instanceof Error ? err.message : 'Submission failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (authRequired) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-[#1E3A34] text-[#F9F8F3] flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6 text-[#C86D51]" />
        </div>
        <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1E3A34]">
          Sign In Required for CCA30 Career Assessment
        </h2>
        <p className="text-sm text-[#5A6E68]">
          Your assessment responses and career exploration results are private to your account. Please sign in or create an account to begin or resume.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link to="/login" className="btn-terracotta px-5 py-2.5 rounded-xl text-sm font-semibold">
            Sign In
          </Link>
          <Link to="/register" className="px-5 py-2.5 rounded-xl border border-[#E5E2D9] bg-white text-[#1E3A34] text-sm font-semibold">
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-[#1E3A34]">
        <Loader2 className="w-8 h-8 animate-spin text-[#C86D51]" />
        <p className="text-sm font-semibold">Loading CCA30 Career Assessment...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-[#C86D51] mx-auto" />
        <h2 className="font-editorial text-2xl font-bold text-[#1E3A34]">Could not load CCA30 Career Assessment</h2>
        <p className="text-sm text-[#5A6E68]">{error}</p>
        <button
          type="button"
          onClick={() => navigate('/assessment')}
          className="btn-terracotta px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
        >
          Back to Assessment Hub
        </button>
      </div>
    );
  }

  return (
    <div ref={stageRef} className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Header */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#1E3A34] text-[#F9F8F3] flex items-center justify-center">
              <BrainCircuit className="w-5 h-5 text-[#C86D51]" />
            </span>
            <div>
              <h1 className="font-editorial font-bold text-[#1E3A34] text-lg sm:text-xl leading-tight">
                CCA30 Career Assessment
              </h1>
              <p className="text-xs text-[#5A6E68]">
                {saving ? 'Saving progress...' : `${answeredCount} of ${questions.length} questions answered`}
              </p>
            </div>
          </div>

          {currentQuestion && (
            <span className="badge-terracotta px-3 py-1 rounded-full text-xs font-semibold">
              {currentQuestion.sectionTitle}
            </span>
          )}
        </div>

        <ProgressBar
          current={step === 0 ? 0 : Math.min(step, questions.length)}
          total={questions.length}
          label="CCA30 Career Assessment Progress"
        />
      </div>

      {saveWarning && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{saveWarning}</span>
        </div>
      )}

      {validationMsg && (
        <div className="p-3.5 rounded-xl bg-[#FBECE7] border border-[#EBC8BC] text-[#9E452B] text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{validationMsg}</span>
        </div>
      )}

      {/* Step 0: Profile Intake */}
      {step === 0 && (
        <div className="cca30-step-card editorial-card p-6 sm:p-10 bg-white border border-[#E5E2D9] space-y-6">
          <div className="flex items-center gap-3 border-b border-[#E5E2D9] pb-4">
            <GraduationCap className="w-6 h-6 text-[#C86D51]" />
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#C86D51]">
                Profile Intake (Not Scored)
              </span>
              <h2 className="font-editorial text-2xl font-bold text-[#1E3A34]">
                Your Current Educational Background
              </h2>
            </div>
          </div>
          <p className="text-sm text-[#5A6E68]">
            Used only to explain eligibility requirements and alternative educational pathways—never to permanently exclude careers.
          </p>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#1E3A34] mb-1.5">
                Current Education Stage *
              </label>
              <select
                value={intake.educationStage}
                onChange={(e) => setIntake({ ...intake, educationStage: e.target.value as EducationStage })}
                className="w-full px-4 py-2.5 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] text-sm text-[#1E3A34] focus:outline-none focus:border-[#C86D51]"
              >
                {EDUCATION_STAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#1E3A34] mb-1.5">
                Stream or Main Subjects *
              </label>
              <input
                type="text"
                value={intake.streamOrMainSubjects}
                onChange={(e) => setIntake({ ...intake, streamOrMainSubjects: e.target.value })}
                placeholder="e.g. Science (PCM), Commerce, Humanities, Computer Science"
                className="w-full px-4 py-2.5 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] text-sm text-[#1E3A34] focus:outline-none focus:border-[#C86D51]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#1E3A34] mb-1.5">
                  Best-Performing Subject 1 *
                </label>
                <input
                  type="text"
                  value={intake.bestSubjects[0]}
                  onChange={(e) => setIntake({ ...intake, bestSubjects: [e.target.value, intake.bestSubjects[1]] })}
                  placeholder="e.g. Mathematics"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] text-sm text-[#1E3A34] focus:outline-none focus:border-[#C86D51]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#1E3A34] mb-1.5">
                  Best-Performing Subject 2 *
                </label>
                <input
                  type="text"
                  value={intake.bestSubjects[1]}
                  onChange={(e) => setIntake({ ...intake, bestSubjects: [intake.bestSubjects[0], e.target.value] })}
                  placeholder="e.g. Physics"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] text-sm text-[#1E3A34] focus:outline-none focus:border-[#C86D51]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Steps 1..30: Questions */}
      {currentQuestion && (
        <div className="cca30-step-card editorial-card p-6 sm:p-10 bg-white border border-[#E5E2D9] space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono font-bold text-[#C86D51]">
              <span>QUESTION {currentQuestion.orderIndex} OF {questions.length}</span>
              <span className="text-[#5A6E68]">{currentQuestion.questionId}</span>
            </div>
            <p className="text-xs text-[#5A6E68] italic bg-[#F9F8F3] px-3.5 py-2 rounded-lg border border-[#E5E2D9]">
              {currentQuestion.sectionInstructions}
            </p>
            <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#1E3A34] leading-snug whitespace-pre-line pt-1">
              {currentQuestion.prompt}
            </h2>
          </div>

          {/* Format 1 & 6: Single Choice & Aptitude MCQ */}
          {(currentQuestion.format === 'single_choice' || currentQuestion.format === 'aptitude_mcq') && (
            <div className="space-y-3">
              {(currentQuestion.options ?? []).map((opt) => {
                const current = responses[currentQuestion.questionId];
                const isSelected =
                  (current?.format === 'single_choice' || current?.format === 'aptitude_mcq') &&
                  current.selectedOptionId === opt.optionId;
                return (
                  <button
                    key={opt.optionId}
                    type="button"
                    onClick={() =>
                      updateResponse({
                        questionId: currentQuestion.questionId,
                        format: currentQuestion.format as 'single_choice' | 'aptitude_mcq',
                        selectedOptionId: opt.optionId,
                      })
                    }
                    className={`w-full p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer active:scale-[0.99] ${
                      isSelected
                        ? 'bg-[#1E3A34] text-[#F9F8F3] border-[#1E3A34] shadow-sm'
                        : 'bg-[#F9F8F3] text-[#1E3A34] border-[#E5E2D9] hover:bg-[#F2F0E6]'
                    }`}
                  >
                    <span className="text-sm font-medium">{opt.text}</span>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-[#C86D51] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          {/* Format 2: Rating Grid (6 activities) */}
          {currentQuestion.format === 'rating_grid_6' && (
            <div className="space-y-4">
              {(currentQuestion.activities ?? []).map((act) => {
                const current = responses[currentQuestion.questionId];
                const currentRatings = current?.format === 'rating_grid_6' ? current.ratings : {};
                const selectedVal = currentRatings[act.activityId];
                return (
                  <div
                    key={act.activityId}
                    data-testid="cca30-rating-row"
                    className="p-4 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] space-y-3"
                  >
                    <p className="text-sm font-semibold text-[#1E3A34]">{act.text}</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {RATING_CHOICES.map((choice) => {
                        const active = selectedVal === choice.value;
                        return (
                          <button
                            key={choice.value}
                            type="button"
                            onClick={() =>
                              updateResponse({
                                questionId: currentQuestion.questionId,
                                format: 'rating_grid_6',
                                ratings: { ...currentRatings, [act.activityId]: choice.value },
                              })
                            }
                            className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer active:scale-[0.98] ${
                              active
                                ? 'bg-[#1E3A34] text-[#F9F8F3] border-[#1E3A34]'
                                : 'bg-white text-[#1E3A34] border-[#E5E2D9] hover:bg-[#F2F0E6]'
                            }`}
                          >
                            {choice.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Format 3: Select Exactly Two */}
          {currentQuestion.format === 'select_two' && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#C86D51]">
                Select exactly 2 options (
                {(() => {
                  const cur = responses[currentQuestion.questionId];
                  return cur?.format === 'select_two' ? cur.selectedOptionIds.length : 0;
                })()}
                /2 selected)
              </p>
              {(currentQuestion.options ?? []).map((opt) => {
                const cur = responses[currentQuestion.questionId];
                const selected = cur?.format === 'select_two' ? cur.selectedOptionIds : ([] as string[]);
                const isSelected = selected.includes(opt.optionId);
                return (
                  <button
                    key={opt.optionId}
                    type="button"
                    onClick={() => {
                      const next = isSelected
                        ? selected.filter((id) => id !== opt.optionId)
                        : selected.length < 2
                          ? [...selected, opt.optionId]
                          : [selected[1], opt.optionId];
                      if (next.length === 0) {
                        setResponses((prev) => {
                          const copy = { ...prev };
                          delete copy[currentQuestion.questionId];
                          return copy;
                        });
                      } else {
                        updateResponse({
                          questionId: currentQuestion.questionId,
                          format: 'select_two',
                          selectedOptionIds: next,
                        });
                      }
                    }}
                    className={`w-full p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer active:scale-[0.99] ${
                      isSelected
                        ? 'bg-[#1E3A34] text-[#F9F8F3] border-[#1E3A34]'
                        : 'bg-[#F9F8F3] text-[#1E3A34] border-[#E5E2D9] hover:bg-[#F2F0E6]'
                    }`}
                  >
                    <span className="text-sm font-medium">{opt.text}</span>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-[#C86D51] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          {/* Format 4 & 5: Select All / Up to Two with Exclusive Option */}
          {(currentQuestion.format === 'select_all_with_exclusive' ||
            currentQuestion.format === 'select_up_to_two_with_exclusive') && (
            <div className="space-y-2.5">
              {(currentQuestion.options ?? []).map((opt) => {
                const cur = responses[currentQuestion.questionId];
                const selected =
                  cur && (cur.format === 'select_all_with_exclusive' || cur.format === 'select_up_to_two_with_exclusive')
                    ? cur.selectedOptionIds
                    : [];
                const isSelected = selected.includes(opt.optionId);
                const maxItems = currentQuestion.format === 'select_up_to_two_with_exclusive' ? 2 : 99;
                const exclusiveIds = new Set(
                  (currentQuestion.options ?? []).filter((o) => o.isExclusive).map((o) => o.optionId)
                );

                return (
                  <button
                    key={opt.optionId}
                    type="button"
                    onClick={() => {
                      let next: string[];
                      if (opt.isExclusive) {
                        next = isSelected ? [] : [opt.optionId];
                      } else {
                        const withoutExclusive = selected.filter((id) => !exclusiveIds.has(id));
                        if (isSelected) {
                          next = withoutExclusive.filter((id) => id !== opt.optionId);
                        } else if (withoutExclusive.length < maxItems) {
                          next = [...withoutExclusive, opt.optionId];
                        } else {
                          setValidationMsg(`You can select at most ${maxItems} fields here.`);
                          return;
                        }
                      }
                      if (next.length === 0) {
                        setResponses((prev) => {
                          const copy = { ...prev };
                          delete copy[currentQuestion.questionId];
                          return copy;
                        });
                      } else {
                        updateResponse({
                          questionId: currentQuestion.questionId,
                          format: currentQuestion.format as 'select_all_with_exclusive' | 'select_up_to_two_with_exclusive',
                          selectedOptionIds: next,
                        });
                      }
                    }}
                    className={`w-full p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer active:scale-[0.99] ${
                      isSelected
                        ? 'bg-[#1E3A34] text-[#F9F8F3] border-[#1E3A34]'
                        : 'bg-[#F9F8F3] text-[#1E3A34] border-[#E5E2D9] hover:bg-[#F2F0E6]'
                    }`}
                  >
                    <span className="text-sm font-medium">{opt.text}</span>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-[#C86D51] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Step 31: Review & Submit */}
      {step === questions.length + 1 && (
        <div className="cca30-step-card editorial-card p-6 sm:p-10 bg-white border border-[#E5E2D9] space-y-6">
          <div className="flex items-center gap-3 border-b border-[#E5E2D9] pb-4">
            <ClipboardCheck className="w-6 h-6 text-[#C86D51]" />
            <div>
              <h2 className="font-editorial text-2xl font-bold text-[#1E3A34]">
                Review &amp; Submit CCA30 Career Assessment
              </h2>
              <p className="text-xs text-[#5A6E68]">
                {answeredCount} of {questions.length} questions completed. Click any question below to review.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {questions.map((q) => {
              const done = isQuestionAnswered(q, responses[q.questionId]);
              return (
                <button
                  key={q.questionId}
                  type="button"
                  onClick={() => setStep(q.orderIndex)}
                  className={`py-2 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                    done
                      ? 'bg-[#1E3A34] text-[#F9F8F3] border-[#1E3A34] hover:bg-[#C86D51] hover:border-[#C86D51]'
                      : 'bg-[#FBECE7] text-[#9E452B] border-[#EBC8BC]'
                  }`}
                >
                  {q.questionId}
                </button>
              );
            })}
          </div>

          <div className="p-4 rounded-xl bg-[#F9F8F3] border border-[#E5E2D9] text-xs text-[#5A6E68]">
            The CCA30 Career Assessment is a career-exploration screening tool. Results highlight interests, exposure, reasoning areas, and paths to explore—not a guaranteed career match.
          </div>
        </div>
      )}

      {/* Navigation Footer */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={handlePrevious}
          disabled={step === 0}
          className="px-4 py-2.5 rounded-xl border border-[#E5E2D9] bg-white text-[#1E3A34] text-sm font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer hover:bg-[#F2F0E6] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Previous</span>
        </button>

        {step <= questions.length ? (
          <div className="flex items-center gap-2">
            {answeredCount === questions.length && step > 0 && (
              <button
                type="button"
                onClick={() => setStep(questions.length + 1)}
                className="px-4 py-2.5 rounded-xl border border-[#1E3A34] text-[#1E3A34] text-sm font-semibold cursor-pointer hover:bg-[#EBF2F0] transition-colors"
              >
                Review All
              </button>
            )}
            <button
              type="button"
              onClick={handleNext}
              className="btn-terracotta px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <span>{step === questions.length ? 'Review Answers' : 'Next'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="btn-terracotta px-6 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{submitting ? 'Scoring & Generating...' : 'Confirm & Submit CCA30'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
