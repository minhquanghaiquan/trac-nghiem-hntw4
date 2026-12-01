import React, { useRef, useState } from 'react';

const OPTION_KEYS = ['A', 'B', 'C'];

export default function QuestionCard({
  question,
  displayNumber,
  totalQuestions,
  selectedOption,
  showError,
  slideDirection,
  onSelect,
  onPrev,
  onNext,
}) {
  const shownNumber = displayNumber ?? question.id;
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const touchStateRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    lockedAxis: null, // 'x' | 'y' | null
  });

  const canGoPrev = shownNumber > 1;
  const canGoNext = shownNumber < totalQuestions;

  const handleTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    touchStateRef.current = {
      active: true,
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: Date.now(),
      lockedAxis: null,
    };
    setIsDragging(false);
  };

  const handleTouchMove = (e) => {
    const state = touchStateRef.current;
    if (!state.active || e.touches.length !== 1) return;

    const touch = e.touches[0];
    const dx = touch.clientX - state.startX;
    const dy = touch.clientY - state.startY;

    if (!state.lockedAxis) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      state.lockedAxis = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
    }

    if (state.lockedAxis === 'y') {
      return;
    }

    // Apply gentle rubber-band resistance at deck edges
    let offset = dx;
    if ((dx > 0 && !canGoPrev) || (dx < 0 && !canGoNext)) {
      offset = dx * 0.25;
    }
    setIsDragging(true);
    setDragOffset(offset);
  };

  const handleTouchEnd = (e) => {
    const state = touchStateRef.current;
    if (!state.active) return;

    const changedTouch = e.changedTouches && e.changedTouches[0];
    const finalDx = changedTouch ? changedTouch.clientX - state.startX : dragOffset;
    const dt = Date.now() - state.startTime;

    const didSwipe =
      state.lockedAxis === 'x' &&
      (Math.abs(finalDx) > 55 || (Math.abs(finalDx) > 30 && dt < 240));

    state.active = false;
    state.lockedAxis = null;
    setIsDragging(false);
    setDragOffset(0);

    if (!didSwipe) return;

    if (finalDx < 0 && canGoNext) {
      onNext();
    } else if (finalDx > 0 && canGoPrev) {
      onPrev();
    }
  };

  const cardStyle =
    dragOffset !== 0
      ? {
          transform: `translate3d(${dragOffset}px, 0, 0) rotate(${dragOffset * 0.012}deg)`,
          transition: isDragging ? 'none' : 'transform 0.22s ease',
        }
      : undefined;

  const animClass =
    slideDirection === 'next'
      ? 'flashcard-enter-next'
      : slideDirection === 'prev'
      ? 'flashcard-enter-prev'
      : '';

  return (
    <div className="flashcard-deck-shell">
      {/* Subtle stacked-deck back layers */}
      <div className="flashcard-stack-layer layer-2" aria-hidden="true" />
      <div className="flashcard-stack-layer layer-1" aria-hidden="true" />

      <article
        key={question.id}
        id={`question-card-${question.id}`}
        style={cardStyle}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className={`card flashcard ${animClass} ${
          selectedOption ? 'is-answered' : ''
        } ${showError ? 'has-error' : ''}`}
      >
        <div className="flashcard-header">
          <div className="flashcard-counter-wrap">
            <span className="q-badge">
              Câu {String(shownNumber).padStart(2, '0')} / {totalQuestions}
            </span>
          </div>

          {selectedOption ? (
            <span className="q-status q-status-done">Đã chọn: {selectedOption}</span>
          ) : (
            <span className="q-status q-status-pending">Chưa chọn</span>
          )}
        </div>

        <div className="flashcard-body">
          <h3 className="question-text">{question.question}</h3>

          <div
            role="radiogroup"
            aria-label={`Câu ${shownNumber}`}
            className="options-list"
          >
            {OPTION_KEYS.map((optKey) => {
              const optionText = question.options[optKey];
              const isSelected = selectedOption === optKey;
              const inputId = `q-${question.id}-${optKey}`;

              return (
                <label
                  key={optKey}
                  htmlFor={inputId}
                  className={`option-row ${isSelected ? 'selected' : ''}`}
                >
                  <input
                    id={inputId}
                    type="radio"
                    name={`question-${question.id}`}
                    value={optKey}
                    checked={isSelected}
                    onChange={() => onSelect(question.id, optKey)}
                    className="sr-only-radio"
                  />
                  <span className="option-key-pill" aria-hidden="true">
                    {optKey}
                  </span>
                  <span className="option-label-text">{optionText}</span>
                  <span className="custom-radio" aria-hidden="true">
                    <span className="custom-radio-dot" />
                  </span>
                </label>
              );
            })}
          </div>

          {showError && (
            <div role="alert" className="field-error-msg">
              <span>Vui lòng chọn một phương án trả lời (A, B hoặc C) cho câu hỏi này.</span>
            </div>
          )}
        </div>

        <div className="flashcard-swipe-hint">
          <span aria-hidden="true">⇄</span>
          <span>Vuốt sang trái / phải để chuyển câu hỏi</span>
        </div>
      </article>
    </div>
  );
}
