import React, { useEffect, useMemo, useState } from 'react';
import { CANDIDATE_FIELDS, EXAM_CONFIG } from './config';
import { QUESTIONS } from './data/questions';
import PortalHeader from './components/PortalHeader';
import CandidateInfoSection from './components/CandidateInfoSection';
import QuizWorkspace from './components/QuizWorkspace';
import ProgressBar from './components/ProgressBar';
import QuestionNavModal from './components/QuestionNavModal';
import ConfirmModal from './components/ConfirmModal';
import ResultView from './components/ResultView';
import SubmittingOverlay from './components/SubmittingOverlay';
import {
  buildSubmissionPayload,
  createShuffledQuestionOrder,
  formatDuration,
  isValidAppsScriptUrl,
  normalizePhone,
  orderQuestionsByIds,
  submitQuizToAppsScript,
  validateCandidate,
} from './utils/quizHelpers';

const DRAFT_STORAGE_KEY = 'hntw4_quiz_draft_v3';
const URL_STORAGE_KEY = 'hntw4_gas_url_v1';

const EMPTY_CANDIDATE = {
  fullName: '',
  rank: '',
  position: '',
  unit: '',
  phone: '',
};

function loadInitialDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const candidate = { ...EMPTY_CANDIDATE, ...(parsed.candidate || {}) };
    const candidateErrors = validateCandidate(candidate);
    const canResumeQuiz =
      parsed.step === 'quiz' && Object.keys(candidateErrors).length === 0;

    const validOrder =
      Array.isArray(parsed.questionOrder) &&
      parsed.questionOrder.length === QUESTIONS.length
        ? parsed.questionOrder
        : createShuffledQuestionOrder(QUESTIONS);

    const savedIndex = Number.isInteger(parsed.activeQuestionIndex)
      ? Math.min(Math.max(0, parsed.activeQuestionIndex), QUESTIONS.length - 1)
      : 0;

    return {
      candidate,
      answersMap: parsed.answersMap || {},
      questionOrder: validOrder,
      activeQuestionIndex: savedIndex,
      step: canResumeQuiz ? 'quiz' : 'info',
      quizStartedAt: canResumeQuiz ? parsed.quizStartedAt || Date.now() : null,
    };
  } catch {
    return null;
  }
}

function loadCustomUrl() {
  try {
    return localStorage.getItem(URL_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export default function App() {
  const initialDraft = useMemo(() => loadInitialDraft(), []);

  const [step, setStep] = useState(() => initialDraft?.step || 'info');
  const [candidate, setCandidate] = useState(
    () => initialDraft?.candidate || { ...EMPTY_CANDIDATE }
  );
  const [answersMap, setAnswersMap] = useState(
    () => initialDraft?.answersMap || {}
  );
  const [questionOrder, setQuestionOrder] = useState(
    () => initialDraft?.questionOrder || createShuffledQuestionOrder(QUESTIONS)
  );
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(
    () => initialDraft?.activeQuestionIndex || 0
  );
  const [quizStartedAt, setQuizStartedAt] = useState(
    () => initialDraft?.quizStartedAt || null
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    initialDraft?.quizStartedAt
      ? Math.max(0, Math.floor((Date.now() - initialDraft.quizStartedAt) / 1000))
      : 0
  );

  const [touchedFields, setTouchedFields] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const [customUrl, setCustomUrl] = useState(() => loadCustomUrl());
  const activeAppsScriptUrl = (customUrl || EXAM_CONFIG.appsScriptUrl || '').trim();

  const [isNavOpen, setIsNavOpen] = useState(false);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);

  const [submittedPayload, setSubmittedPayload] = useState(null);
  const [syncState, setSyncState] = useState({ status: 'idle', message: '' });

  const orderedQuestions = useMemo(
    () => orderQuestionsByIds(QUESTIONS, questionOrder),
    [questionOrder]
  );

  // Live timer while user is in quiz step
  useEffect(() => {
    if (step !== 'quiz' || !quizStartedAt) return undefined;
    const updateElapsed = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - quizStartedAt) / 1000)));
    };
    updateElapsed();
    const timer = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(timer);
  }, [step, quizStartedAt]);

  // Warn user if attempting to close/leave tab while submission is in flight
  useEffect(() => {
    if (syncState.status !== 'syncing') return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [syncState.status]);

  // Persist draft automatically while in info/quiz steps
  useEffect(() => {
    if (step === 'result') return;
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          step,
          candidate,
          answersMap,
          questionOrder,
          activeQuestionIndex,
          quizStartedAt,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [step, candidate, answersMap, questionOrder, activeQuestionIndex, quizStartedAt]);

  const candidateErrors = useMemo(
    () => validateCandidate(candidate),
    [candidate]
  );

  const answeredCount = useMemo(
    () => orderedQuestions.filter((q) => Boolean(answersMap[q.id])).length,
    [orderedQuestions, answersMap]
  );

  const firstMissingIndex = useMemo(
    () => orderedQuestions.findIndex((q) => !answersMap[q.id]),
    [orderedQuestions, answersMap]
  );

  const scrollToElement = (elementId) => {
    const el = document.getElementById(elementId);
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - 76;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  };

  const handleCandidateChange = (key, value) => {
    setCandidate((prev) => ({ ...prev, [key]: value }));
  };

  const handleCandidateBlur = (key) => {
    setTouchedFields((prev) => ({ ...prev, [key]: true }));
  };

  const handleStartQuiz = () => {
    const allTouched = {};
    for (const f of CANDIDATE_FIELDS) {
      allTouched[f.key] = true;
    }
    setTouchedFields(allTouched);

    const firstInvalidField = CANDIDATE_FIELDS.find((f) => candidateErrors[f.key]);
    if (firstInvalidField) {
      scrollToElement(`field-card-${firstInvalidField.key}`);
      const input = document.getElementById(`input-${firstInvalidField.key}`);
      if (input) input.focus({ preventScroll: true });
      return;
    }

    setCandidate((prev) => ({
      ...prev,
      phone: normalizePhone(prev.phone),
    }));

    if (!quizStartedAt) {
      setQuestionOrder(createShuffledQuestionOrder(QUESTIONS));
      setActiveQuestionIndex(0);
      setQuizStartedAt(Date.now());
      setElapsedSeconds(0);
    }
    setSubmitAttempted(false);
    setStep('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectOption = (questionId, optionKey) => {
    setAnswersMap((prev) => ({ ...prev, [questionId]: optionKey }));
  };

  const handleSaveCustomUrl = (newUrl) => {
    const cleaned = (newUrl || '').trim();
    setCustomUrl(cleaned);
    try {
      if (cleaned) {
        localStorage.setItem(URL_STORAGE_KEY, cleaned);
      } else {
        localStorage.removeItem(URL_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const performSync = async (url, payload) => {
    if (!isValidAppsScriptUrl(url)) {
      setSyncState({
        status: 'unconfigured',
        message:
          'Chưa thiết lập đường dẫn Web App Google Apps Script. Điểm số đã được chấm ở trên; bạn có thể dán URL Web App vào ô dưới đây để gửi ngay.',
      });
      return;
    }

    setSyncState({ status: 'syncing', message: '' });
    try {
      const serverResponse = await submitQuizToAppsScript(url, payload);
      setSyncState({
        status: 'success',
        message: 'Đã lưu kết quả thành công',
        serverResponse,
      });
    } catch (err) {
      setSyncState({
        status: 'error',
        message:
          err?.message ||
          'Không thể kết nối tới Google Apps Script. Vui lòng kiểm tra mạng và thử gửi lại.',
      });
    }
  };

  const handleSubmitQuiz = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (syncState.status === 'syncing') return;
    setSubmitAttempted(true);

    if (firstMissingIndex !== -1) {
      setActiveQuestionIndex(firstMissingIndex);
      return;
    }

    const durationSec = quizStartedAt
      ? Math.max(0, Math.floor((Date.now() - quizStartedAt) / 1000))
      : elapsedSeconds;

    const payload = buildSubmissionPayload({
      candidate,
      answersMap,
      questions: orderedQuestions,
      submittedAt: new Date(),
      durationSeconds: durationSec,
    });

    setSubmittedPayload(payload);

    // Wait for Google Sheets POST to complete under the full-screen loading overlay
    // before transitioning to the Result screen.
    await performSync(activeAppsScriptUrl, payload);

    setStep('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveUrlAndRetry = async (newUrl) => {
    const cleaned = (newUrl || '').trim();
    handleSaveCustomUrl(cleaned);
    if (submittedPayload) {
      await performSync(cleaned, submittedPayload);
    }
  };

  const handleClearAnswers = () => {
    setAnswersMap({});
    setQuestionOrder(createShuffledQuestionOrder(QUESTIONS));
    setActiveQuestionIndex(0);
    setSubmitAttempted(false);
    setIsClearConfirmOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRetakeKeepInfo = () => {
    setSubmittedPayload(null);
    setSyncState({ status: 'idle', message: '' });
    setAnswersMap({});
    setQuestionOrder(createShuffledQuestionOrder(QUESTIONS));
    setActiveQuestionIndex(0);
    setSubmitAttempted(false);
    setQuizStartedAt(Date.now());
    setElapsedSeconds(0);
    setStep('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartFresh = () => {
    setSubmittedPayload(null);
    setSyncState({ status: 'idle', message: '' });
    setCandidate({ ...EMPTY_CANDIDATE });
    setAnswersMap({});
    setQuestionOrder(createShuffledQuestionOrder(QUESTIONS));
    setActiveQuestionIndex(0);
    setTouchedFields({});
    setSubmitAttempted(false);
    setQuizStartedAt(null);
    setElapsedSeconds(0);
    setStep('info');
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const elapsedLabel = formatDuration(elapsedSeconds);

  return (
    <div className="app-shell">
      <PortalHeader currentStep={step} />

      {step === 'quiz' && (
        <ProgressBar
          answeredCount={answeredCount}
          totalQuestions={orderedQuestions.length}
          elapsedLabel={elapsedLabel}
          onJumpToNextUnanswered={() => {
            if (firstMissingIndex !== -1) {
              setActiveQuestionIndex(firstMissingIndex);
            }
          }}
          onOpenNavModal={() => setIsNavOpen(true)}
          onSubmitQuiz={handleSubmitQuiz}
        />
      )}

      <main className="page-container">
        {step === 'info' && (
          <CandidateInfoSection
            candidate={candidate}
            errors={candidateErrors}
            touched={touchedFields}
            hasStartedQuiz={answeredCount > 0}
            onChange={handleCandidateChange}
            onBlur={handleCandidateBlur}
            onStartQuiz={handleStartQuiz}
          />
        )}

        {step === 'quiz' && (
          <QuizWorkspace
            candidate={candidate}
            questions={orderedQuestions}
            answersMap={answersMap}
            answeredCount={answeredCount}
            activeIndex={activeQuestionIndex}
            submitAttempted={submitAttempted}
            isSubmitting={syncState.status === 'syncing'}
            elapsedLabel={elapsedLabel}
            onSelectOption={handleSelectOption}
            onChangeActiveIndex={setActiveQuestionIndex}
            onOpenNavModal={() => setIsNavOpen(true)}
            onEditCandidateInfo={() => {
              setStep('info');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onRequestClearAnswers={() => setIsClearConfirmOpen(true)}
            onSubmitQuiz={handleSubmitQuiz}
          />
        )}

        {step === 'result' && submittedPayload && (
          <ResultView
            payload={submittedPayload}
            syncState={syncState}
            activeUrl={activeAppsScriptUrl}
            onRetrySync={() => performSync(activeAppsScriptUrl, submittedPayload)}
            onSaveUrlAndRetry={handleSaveUrlAndRetry}
            onRetakeKeepInfo={handleRetakeKeepInfo}
            onStartFresh={handleStartFresh}
          />
        )}
      </main>

      <QuestionNavModal
        isOpen={isNavOpen}
        questions={orderedQuestions}
        answersMap={answersMap}
        activeIndex={activeQuestionIndex}
        onSelectIndex={(idx) => setActiveQuestionIndex(idx)}
        onClose={() => setIsNavOpen(false)}
      />

      <ConfirmModal
        isOpen={isClearConfirmOpen}
        title="Làm mới các phương án đã chọn?"
        message="Thao tác này sẽ bỏ chọn toàn bộ đáp án và xáo trộn lại thứ tự 50 câu hỏi (thông tin thí sinh vẫn được giữ nguyên)."
        confirmLabel="Làm mới"
        cancelLabel="Quay lại"
        onConfirm={handleClearAnswers}
        onCancel={() => setIsClearConfirmOpen(false)}
      />

      <SubmittingOverlay isVisible={syncState.status === 'syncing'} />
    </div>
  );
}
