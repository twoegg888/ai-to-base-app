import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QuestionCard } from './QuestionCard';

import {
  surveyQuestions,
  surveyParts,
  SurveyAnswers,
  conditionalQuestions,
  generateDynamicQuestions
} from '../data/surveyQuestions';

interface SurveyFlowProps {
  userName: string;
  currentPart?: number; // 현재 Part 번호 (1-7)
  onComplete: (answers: SurveyAnswers | Partial<SurveyAnswers>) => void;
  onBack?: () => void;
}

export function SurveyFlow({ userName, currentPart, onComplete, onBack }: SurveyFlowProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<SurveyAnswers>({});
  const [isTransitioning, setIsTransitioning] = useState(false);

  function getQuestions(currentAnswers: SurveyAnswers) {
    const questions = generateDynamicQuestions(currentAnswers);
    const part = surveyParts.find(item => item.partNumber === currentPart);
    if (!part) return questions;
    const baseIds = new Set(surveyQuestions.slice(part.startIndex, part.endIndex + 1).map(question => question.id));
    for (const question of conditionalQuestions) {
      if (baseIds.has(question.condition.questionId)) baseIds.add(question.id);
    }
    return questions.filter(question => baseIds.has(question.id));
  }

  const dynamicQuestions = getQuestions(answers);
  const currentQuestion = dynamicQuestions[currentQuestionIndex];
  const progress = (currentQuestionIndex + 1) / dynamicQuestions.length * 100;

  const handleAnswer = (questionId: string, answer: string | string[]) => {
    if (isTransitioning) return;
    const newAnswers = { ...answers, [questionId]: answer };
    const updatedQuestions = getQuestions(newAnswers);
    const activeIds = new Set(updatedQuestions.map(question => question.id));
    for (const key of Object.keys(newAnswers)) {
      if (!activeIds.has(key)) delete newAnswers[key];
    }
    setAnswers(newAnswers);
    if (currentQuestionIndex === updatedQuestions.length - 1) {
      onComplete(newAnswers);
      return;
    }
    setIsTransitioning(true);
    setTimeout(() => {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      setIsTransitioning(false);
    }, 300);
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setIsTransitioning(true);

      setTimeout(() => {
        setCurrentQuestionIndex(currentQuestionIndex - 1);
        setIsTransitioning(false);
      }, 300);
    } else if (onBack) {
      onBack();
    }
  };

  // 현재 질문이 유효하지 않으면 에러 상태 표시
  if (!currentQuestion) {
    console.error('❌ currentQuestion이 없음!', {
      currentQuestionIndex,
      dynamicQuestionsLength: dynamicQuestions.length,
      dynamicQuestions: dynamicQuestions,
      firstQuestionDetails: dynamicQuestions[0]
    });

    return (
      <div className="bg-white relative size-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-[#102A71] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
            <div className="w-2 h-2 bg-[#102A71] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
            <div className="w-2 h-2 bg-[#102A71] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
          </div>
          <div className="text-xs text-red-500 text-center">
            질문을 불러오는 중...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white relative min-h-full overflow-auto">
      {/* 진행률 표시 - 모바일 최적화 */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="absolute top-3 left-1/2 transform -translate-x-1/2 bg-white/95 backdrop-blur-sm px-3 py-1.5 rounded-full shadow-sm z-20"
      >
        <div className="flex items-center gap-2.5">
          {currentPart && (
            <span className="text-[13px] font-medium text-[#102A71]">
              part{currentPart}
            </span>
          )}
          <div className="w-16 h-[3px] bg-slate-200 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-[#102A71] rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.6, ease: "easeOut" }}
            />
          </div>
          <span className="text-[11px] text-slate-600 font-medium">
            {currentQuestionIndex + 1}/{dynamicQuestions.length}
          </span>
        </div>
      </motion.div>

      {/* 질문 카드 - 전체 화면 사용 */}
      <AnimatePresence mode="wait">
        {!isTransitioning && (
          <motion.div
            key={`question-${currentQuestionIndex}`}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0"
          >
            <QuestionCard
              question={currentQuestion}
              onAnswer={handleAnswer}
              currentAnswer={answers[currentQuestion?.id]}
              userName={userName}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}