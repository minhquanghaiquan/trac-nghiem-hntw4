import React, { useEffect } from 'react';

export default function QuestionNavModal({
  isOpen,
  questions,
  answersMap,
  activeIndex,
  onSelectIndex,
  onClose,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const answeredCount = questions.filter((q) => Boolean(answersMap[q.id])).length;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nav-modal-title"
      onClick={onClose}
    >
      <div className="modal-panel nav-modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 id="nav-modal-title" className="modal-title">
              Danh sách câu hỏi ({answeredCount}/{questions.length})
            </h3>
            <p className="modal-subtitle">
              Chạm số câu để chuyển nhanh tới thẻ câu hỏi tương ứng.
            </p>
          </div>
          <button
            type="button"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Đóng bảng câu hỏi"
          >
            ✕
          </button>
        </div>

        <div className="nav-legend">
          <span className="legend-item">
            <span className="legend-dot current" /> Đang xem
          </span>
          <span className="legend-item">
            <span className="legend-dot answered" /> Đã chọn
          </span>
          <span className="legend-item">
            <span className="legend-dot unanswered" /> Chưa trả lời
          </span>
        </div>

        <div className="question-nav-grid">
          {questions.map((q, index) => {
            const displayNumber = index + 1;
            const chosen = answersMap[q.id];
            const isCurrent = index === activeIndex;
            return (
              <button
                key={q.id}
                type="button"
                className={`nav-grid-btn ${chosen ? 'answered' : 'unanswered'} ${
                  isCurrent ? 'current' : ''
                }`}
                onClick={() => {
                  onSelectIndex(index);
                  onClose();
                }}
              >
                <span className="nav-q-num">{displayNumber}</span>
                {chosen && <span className="nav-q-opt">{chosen}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
