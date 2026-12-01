import React from 'react';

export default function ProgressBar({
  answeredCount,
  totalQuestions,
  elapsedLabel,
  onJumpToNextUnanswered,
  onOpenNavModal,
  onSubmitQuiz,
}) {
  const percent =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;
  const hasUnanswered = answeredCount < totalQuestions;

  return (
    <div className="mobile-sticky-bar" role="region" aria-label="Tiến độ làm bài">
      <div className="mobile-sticky-inner">
        <div className="progress-stats">
          <span className="stat-pill">
            Đã làm: <strong>{answeredCount}/{totalQuestions}</strong>
          </span>
          <span className="stat-pill">
            <strong>{elapsedLabel}</strong>
          </span>
        </div>

        <div className="progress-actions">
          {hasUnanswered ? (
            <button
              type="button"
              className="btn-chip"
              onClick={onJumpToNextUnanswered}
            >
              Câu chưa làm
            </button>
          ) : (
            <button
              type="button"
              className="btn-chip btn-chip-submit"
              onClick={onSubmitQuiz}
            >
              Nộp bài ({answeredCount}/{totalQuestions})
            </button>
          )}
          <button
            type="button"
            className="btn-chip btn-chip-primary"
            onClick={onOpenNavModal}
          >
            50 câu
          </button>
        </div>
      </div>

      <div className="progress-track" aria-hidden="true">
        <div className="progress-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
