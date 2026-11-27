import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { SurveyAnswers } from '../data/surveyQuestions';
import { ReportPreview } from './ReportPreview';
import { buildReportData } from '../utils/reportData';
import { updateSurvey, waitForAIRecommendation } from '../utils/supabase/survey';

interface SurveyCompleteProps {
  userName: string;
  answers: SurveyAnswers;
  onRestart: () => void;
  surveyId?: string;
}

export function SurveyComplete({ userName, answers, onRestart, surveyId }: SurveyCompleteProps) {
  const [showInitialMessage, setShowInitialMessage] = useState(true);
  const [report, setReport] = useState<ReturnType<typeof buildReportData>>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [currentStep, setCurrentStep] = useState(0);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const steps = [
    '설문 데이터를 분석하고 있어요',
    '피부 타입과 선호도를 검토하고 있어요',
    '맞춤 레시피를 찾고 있어요',
    '회피 성분을 확인하고 있어요',
    '거의 완성되었어요'
  ];

  useEffect(() => {
    const controller = new AbortController();
    const intro = setTimeout(() => setShowInitialMessage(false), 2000);
    const started = Date.now();
    const progress = setInterval(() => {
      const elapsed = Date.now() - started;
      setCurrentStep(Math.min(Math.floor(elapsed / 3500), 4));
      setLoadingProgress(Math.min(elapsed / 200, 80));
    }, 100);

    async function load() {
      try {
        if (!surveyId) throw new Error('설문 ID를 찾을 수 없습니다.');
        if (attempt > 0) {
          const retry = await updateSurvey(surveyId, { answers: JSON.stringify(answers) }, controller.signal);
          if (!retry.success) throw new Error(retry.error || '추천을 다시 요청하지 못했습니다.');
        }
        const result = await waitForAIRecommendation(surveyId, 24, controller.signal);
        if (!result.success) throw new Error(result.error || '레시피를 불러오지 못했습니다.');
        const data = buildReportData(result.data?.recommendation, userName, answers);
        if (!controller.signal.aborted) setReport(data);
      } catch (failure) {
        if (!controller.signal.aborted) {
          setError(failure instanceof Error ? failure.message : '레시피를 불러오지 못했습니다.');
        }
      } finally {
        clearInterval(progress);
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(intro);
      clearInterval(progress);
    };
  }, [surveyId, userName, answers, attempt]);

  if (report && !showInitialMessage) return <ReportPreview onBack={onRestart} report={report} />;
  if (error && !showInitialMessage) {
    return (
      <div className="bg-white relative size-full flex flex-col items-center justify-center px-6">
        <p role="alert" className="text-gray-900 mb-6">{error}</p>
        <button className="text-[#102A71]" onClick={() => { setError(''); setAttempt(value => value + 1); }}>
          다시 시도하기
        </button>
        <button className="text-gray-600 mt-4" onClick={onRestart}>설문 다시 시작하기</button>
      </div>
    );
  }

  // 초기 완료 메시지 (토스 스타일)
  if (showInitialMessage) {
    return (
      <div className="bg-white relative size-full flex flex-col items-center justify-center px-6">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="text-center max-w-sm"
        >
          {/* 토스 스타일 체크 아이콘 */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.3 }}
            className="w-12 h-12 bg-[#102A71] rounded-full flex items-center justify-center mx-auto mb-6"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path
                d="M6 10l3 3 5-6"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.3 }}
          >
            <h2 className="text-xl text-gray-900 mb-3">
              설문이 완료되었어요
            </h2>

            <p className="text-gray-600">
              {userName}님의 답변을 바탕으로<br />
              맞춤 레시피를 준비하고 있어요
            </p>
          </motion.div>
        </motion.div>
      </div>
    );
  }

  // 처리 중 화면 (토스 스타일)
  return (
    <div className="bg-white relative size-full flex flex-col items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="text-center max-w-sm w-full"
      >
        {/* 토스 스타일 심플 로딩 */}
        <div className="w-10 h-10 mx-auto mb-6">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
            className="w-full h-full border-2 border-gray-200 border-t-[#102A71] rounded-full"
          />
        </div>

        {/* 현재 단계 메시지 */}
        <motion.h2
          key={currentStep}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="text-lg text-gray-900 mb-2"
        >
          {steps[currentStep] || '처리 중이에요'}
        </motion.h2>

        <p className="text-sm text-gray-500 mb-8">
          잠시만 기다려주세요
        </p>

        {/* 토스 스타일 심플 프로그레스 바 */}
        <div className="w-full bg-gray-100 rounded-full h-1 mb-3">
          <motion.div
            className="bg-[#102A71] h-1 rounded-full"
            style={{ width: `${loadingProgress}%` }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          />
        </div>

        {/* 프로그레스 퍼센트 */}
        <p className="text-xs text-gray-400">
          {Math.round(loadingProgress)}%
        </p>
      </motion.div>
    </div>
  );
}