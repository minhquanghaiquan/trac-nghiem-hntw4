import React, { useEffect, useMemo, useState } from 'react';
import QuestionCard from './QuestionCard';

export default function QuizWorkspace({
  candidate,
  questions,
  answersMap,
  answeredCount,
  activeIndex,
  submitAttempted,
  isSubmitting,
  elapsedLabel,
  onSelectOption,
  onChangeActiveIndex,
  onOpenNavModal,
  onEditCandidateInfo,
  onRequestClearAnswers,
  onSubmitQuiz,
}) {
  const [slideDirection, setSlideDirection] = useState('');

  const indexedQuestions = useMemo(
    () => questions.map((q, index) => ({ ...q, displayNumber: index + 1 })),
    [questions]
  );

  const missingItems = useMemo(
    () => indexedQuestions.filter((q) => !answersMap[q.id]),
    [indexedQuestions, answersMap]
  );

  const safeIndex = Math.min(
    Math.max(0, activeIndex),
    Math.max(0, indexedQuestions.length - 1)
  );
  const currentQuestion = indexedQuestions[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === indexedQuestions.length - 1;
  const allAnswered = answeredCount === indexedQuestions.length;

  const percent =
    questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  const goToIndex = (targetIdx) => {
    const clamped = Math.min(
      Math.max(0, targetIdx),
      indexedQuestions.length - 1
    );
    if (clamped === safeIndex) return;
    setSlideDirection(clamped > safeIndex ? 'next' : 'prev');
    onChangeActiveIndex(clamped);

    const stage = document.getElementById('flashcard-stage');
    if (stage) {
      const top = stage.getBoundingClientRect().top;
      if (top < 52) {
        window.scrollTo({
          top: Math.max(0, window.scrollY + top - 62),
          behavior: 'smooth',
        });
      }
    }
  };

  const handlePrev = () => {
    if (!isFirst) goToIndex(safeIndex - 1);
  };

  const handleNext = () => {
    if (!isLast) goToIndex(safeIndex + 1);
  };

  // Support left/right arrow keys on desktop
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight' && !isLast) {
        goToIndex(safeIndex + 1);
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        goToIndex(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!currentQuestion) return null;

  return (
    <div className="quiz-workspace">
      {/* Compact Candidate Info Strip */}
      <div className="card candidate-strip-card">
        <div className="candidate-strip-info">
          <div className="candidate-avatar" aria-hidden="true">
            {String(candidate.fullName || 'T').trim().charAt(0).toUpperCase()}
          </div>
          <div className="candidate-strip-meta">
            <div className="candidate-strip-name">
              <span>{candidate.fullName}</span>
              <span className="candidate-rank-tag">{candidate.rank}</span>
            </div>
            <div className="candidate-strip-sub">
              <span>{candidate.position}</span>
              <span>•</span>
              <span>{candidate.unit}</span>
              <span>•</span>
              <span>SĐT: {candidate.phone}</span>
            </div>
          </div>
        </div>

        <div className="candidate-strip-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={onEditCandidateInfo}
          >
            ← Sửa thông tin
          </button>
          <button
            type="button"
            className="btn btn-text btn-sm"
            onClick={onRequestClearAnswers}
          >
            Làm mới
          </button>
        </div>
      </div>

      <div className="quiz-layout-grid">
        {/* Flashcard Stage Column */}
        <form
          id="flashcard-stage"
          onSubmit={onSubmitQuiz}
          noValidate
          className="flashcard-stage-col"
        >
          {submitAttempted && missingItems.length > 0 && (
            <div className="card validation-banner" role="alert">
              <div className="validation-banner-text">
                Còn <strong>{missingItems.length}</strong> câu chưa chọn đáp án.
              </div>
              <button
                type="button"
                className="btn btn-outline-sm"
                onClick={() => goToIndex(missingItems[0].displayNumber - 1)}
              >
                Tới câu {missingItems[0].displayNumber}
              </button>
            </div>
          )}

          <QuestionCard
            question={currentQuestion}
            displayNumber={currentQuestion.displayNumber}
            totalQuestions={indexedQuestions.length}
            selectedOption={answersMap[currentQuestion.id] || ''}
            showError={submitAttempted && !answersMap[currentQuestion.id]}
            slideDirection={slideDirection}
            onSelect={onSelectOption}
            onPrev={handlePrev}
            onNext={handleNext}
          />

          {/* Thumb-Friendly Flashcard Control Bar */}
          <div className="flashcard-controls-bar">
            <button
              type="button"
              className="btn btn-outline flashcard-nav-btn"
              disabled={isFirst}
              onClick={handlePrev}
            >
              <span aria-hidden="true">←</span>
              <span>Câu trước</span>
            </button>

            <button
              type="button"
              className="flashcard-mid-pill"
              onClick={onOpenNavModal}
              title="Mở bảng chọn nhanh 50 câu"
            >
              <span>
                {currentQuestion.displayNumber} / {indexedQuestions.length}
              </span>
            </button>

            {!isLast ? (
              <button
                type="button"
                className="btn btn-primary flashcard-nav-btn"
                onClick={handleNext}
              >
                <span>Câu tiếp</span>
                <span aria-hidden="true">→</span>
              </button>
            ) : (
              <button
                type="submit"
                className="btn btn-submit-accent flashcard-nav-btn"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Đang nộp...' : 'Nộp bài thi'}
              </button>
            )}
          </div>

          {/* Extra visible submit banner whenever all 50 questions are answered before card 50 */}
          {allAnswered && !isLast && (
            <div className="card ready-submit-banner">
              <div>
                <strong>Đã hoàn thành 50/50 câu hỏi!</strong>
                <span> Bạn có thể nộp bài ngay hoặc kiểm tra lại các thẻ câu hỏi.</span>
              </div>
              <button
                type="submit"
                className="btn btn-submit-accent"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Đang nộp bài...' : 'Nộp bài ngay'}
              </button>
            </div>
          )}
        </form>

        {/* Desktop Sticky Navigator Sidebar */}
        <aside className="quiz-sidebar" aria-label="Bảng theo dõi bài thi">
          <div className="card sidebar-card">
            <div className="sidebar-top-row">
              <div>
                <div className="sidebar-label">Tiến độ hoàn thành</div>
                <div className="sidebar-count">
                  {answeredCount} <span>/ {questions.length} câu</span>
                </div>
              </div>
              <div className="sidebar-timer">
                <span>Thời gian</span>
                <strong>{elapsedLabel}</strong>
              </div>
            </div>

            <div className="sidebar-progress-track">
              <div
                className="sidebar-progress-fill"
                style={{ width: `${percent}%` }}
              />
            </div>

            <div className="sidebar-legend">
              <span>
                <i className="dot-current" /> Đang xem
              </span>
              <span>
                <i className="dot-answered" /> Đã chọn ({answeredCount})
              </span>
              <span>
                <i className="dot-unanswered" /> Trống ({missingItems.length})
              </span>
            </div>

            <div className="sidebar-grid">
              {indexedQuestions.map((q, index) => {
                const chosen = answersMap[q.id];
                const isCurrent = index === safeIndex;
                const hasErr = submitAttempted && !chosen;
                return (
                  <button
                    key={q.id}
                    type="button"
                    className={`palette-btn ${chosen ? 'answered' : ''} ${
                      isCurrent ? 'current' : ''
                    } ${hasErr ? 'missing' : ''}`}
                    onClick={() => goToIndex(index)}
                    title={
                      chosen
                        ? `Câu ${q.displayNumber}: Đã chọn ${chosen}`
                        : `Câu ${q.displayNumber}: Chưa chọn`
                    }
                  >
                    {q.displayNumber}
                  </button>
                );
              })}
            </div>

            <div className="sidebar-actions">
              {missingItems.length > 0 && (
                <button
                  type="button"
                  className="btn btn-outline sidebar-btn"
                  onClick={() => goToIndex(missingItems[0].displayNumber - 1)}
                >
                  Tới câu chưa làm ({missingItems[0].displayNumber})
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary sidebar-btn"
                disabled={isSubmitting}
                onClick={onSubmitQuiz}
              >
                {isSubmitting ? 'Đang nộp bài...' : 'Nộp bài thi'}
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
