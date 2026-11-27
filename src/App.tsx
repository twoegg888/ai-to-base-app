import { useRef, useState } from 'react';
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { StartScreen } from '../components/StartScreen';
import { IntroScreen } from '../components/IntroScreen';
import { GuideScreen } from '../components/GuideScreen';
import { UserInfoForm } from '../components/UserInfoForm';
import { ReportResult } from '../components/ReportResult';

import { Part1Intro } from '../components/Part1Intro';
import { Part2Intro } from '../components/Part2Intro';
import { Part3Intro } from '../components/Part3Intro';
import { Part4Intro } from '../components/Part4Intro';
import { Part5Intro } from '../components/Part5Intro';
import { Part6Intro } from '../components/Part6Intro';
import { Part7Intro } from '../components/Part7Intro';
import { SurveyFlow } from '../components/SurveyFlow';
import { SurveyComplete } from '../components/SurveyComplete';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ReportPreview } from '../components/ReportPreview';
import { createSurvey, updateSurvey } from '../utils/supabase/survey';
import { SurveyAnswers } from '../data/surveyQuestions';

type Screen = 'start' | 'intro' | 'guide' | 'userInfo' | 'result' |
             'part1' | 'part1Questions' |
             'part2' | 'part2Questions' |
             'part3' | 'part3Questions' |
             'part4' | 'part4Questions' |
             'part5' | 'part5Questions' |
             'part6' | 'part6Questions' |
             'part7' | 'part7Questions' |
             'surveyComplete' | 'reportPreview';

interface UserInfo {
  name: string;
  age: string;
}

interface SurveyData {
  userInfo: UserInfo;
  answers: SurveyAnswers;
}

export default function App() {
  console.log('🚀 App component loaded!');
  const [currentScreen, setCurrentScreen] = useState<Screen>(() =>
    document.getElementById('root')?.dataset.connectionReview === 'true' ? 'userInfo' : 'start'
  );
  const [userInfo, setUserInfo] = useState<UserInfo>({ name: '', age: '' });
  const [surveyData, setSurveyData] = useState<SurveyData>({
    userInfo: { name: '', age: '' },
    answers: {}
  });
  const [surveyId, setSurveyId] = useState<string>('');

  const submitting = useRef(false);

  const handleStart = () => {
    setCurrentScreen('intro');
  };

  // 보고서 미리 보기: 트리플클릭으로 접근
  const handleReportPreview = () => {
    setCurrentScreen('reportPreview');
  };

  const handleIntroComplete = () => {
    setCurrentScreen('guide');
  };

  const handleGuideComplete = () => {
    setCurrentScreen('userInfo');
  };

  const handleUserInfoSubmit = async (data: UserInfo) => {
    if (submitting.current) return;
    submitting.current = true;
    try {

      // Supabase에 사용자 정보 저장
      const result = await createSurvey(data);

      if (result.success && result.surveyId) {
        setUserInfo(data);
        setSurveyId(result.surveyId);
        setCurrentScreen('result');
      } else {
        console.error('설문 생성 실패:', result.error);
        alert(`오류가 발생했습니다: ${result.error}`);
      }
    } catch (error) {
      console.error('사용자 정보 저장 중 오류:', error);
      alert('사용자 정보 저장 중 오류가 발생했습니다. 다시 시도해주세요.');
    } finally {
      submitting.current = false;
    }
  };

  const handleBack = () => {
    setCurrentScreen('guide');
  };

  const handleRestart = () => {
    // SurveyStartScreen 없이 바로 Part 1으로 이동
    setSurveyData({ userInfo, answers: {} });
    setCurrentScreen('part1');
  };

  // Part별 핸들러들
  const handlePart1Complete = () => setCurrentScreen('part1Questions');
  const handlePart1QuestionsComplete = (answers: Partial<SurveyAnswers>) => {
    setSurveyData(prev => ({ ...prev, answers: { ...prev.answers, ...answers } }));
    setCurrentScreen('part2');
  };

  const handlePart2Complete = () => setCurrentScreen('part2Questions');
  const handlePart2QuestionsComplete = (answers: Partial<SurveyAnswers>) => {
    setSurveyData(prev => ({ ...prev, answers: { ...prev.answers, ...answers } }));
    setCurrentScreen('part3');
  };

  const handlePart3Complete = () => setCurrentScreen('part3Questions');
  const handlePart3QuestionsComplete = (answers: Partial<SurveyAnswers>) => {
    setSurveyData(prev => ({ ...prev, answers: { ...prev.answers, ...answers } }));
    setCurrentScreen('part4');
  };

  const handlePart4Complete = () => setCurrentScreen('part4Questions');
  const handlePart4QuestionsComplete = (answers: Partial<SurveyAnswers>) => {
    setSurveyData(prev => ({ ...prev, answers: { ...prev.answers, ...answers } }));
    setCurrentScreen('part5');
  };

  const handlePart5Complete = () => setCurrentScreen('part5Questions');
  const handlePart5QuestionsComplete = (answers: Partial<SurveyAnswers>) => {
    setSurveyData(prev => ({ ...prev, answers: { ...prev.answers, ...answers } }));
    setCurrentScreen('part6');
  };

  const handlePart6Complete = () => setCurrentScreen('part6Questions');
  const handlePart6QuestionsComplete = (answers: Partial<SurveyAnswers>) => {
    setSurveyData(prev => ({ ...prev, answers: { ...prev.answers, ...answers } }));
    setCurrentScreen('part7');
  };

  const handlePart7Complete = () => setCurrentScreen('part7Questions');
  const handlePart7QuestionsComplete = (answers: Partial<SurveyAnswers>) => {
    // 모든 Part 완료 후 최종 처리
    const finalAnswers = { ...surveyData.answers, ...answers };
    setSurveyData(prev => ({ ...prev, answers: finalAnswers }));
    handleSurveyComplete(finalAnswers);
  };

  const handleSurveyComplete = async (answers: SurveyAnswers) => {
    if (submitting.current) return;
    submitting.current = true;
    try {
      if (!surveyId) {
        alert('설문 정보를 찾을 수 없습니다. 처음부터 다시 시작해주세요.');
        setCurrentScreen('start');
        return;
      }
      setSurveyData({ userInfo, answers });
      const result = await updateSurvey(surveyId, {
        skinType: answers.skin_type || '',
        status: 'completed',
        answers: JSON.stringify(answers)
      });
      if (result.success) {
        setCurrentScreen('surveyComplete');
      } else {
        alert(`답변을 저장하지 못했습니다. 다시 시도해주세요. ${result.error || ''}`);
      }
    } catch (error) {
      console.error('설문 답변 저장 중 오류:', error);
      alert('설문 답변 저장 중 오류가 발생했습니다. 다시 시도해주세요.');
    } finally {
      submitting.current = false;
    }
  };

  const handleSurveyRestart = () => {
    setSurveyId('');
    setSurveyData({ userInfo, answers: {} });
    setCurrentScreen('userInfo');
  };



  return (
    <ErrorBoundary>
      <div className="size-full relative overflow-auto">
        <AnimatePresence mode="wait">
        {currentScreen === 'start' && (
          <motion.div
            key="start"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{
              duration: 0.6,
              ease: [0.25, 0.46, 0.45, 0.94]
            }}
            className="absolute inset-0"
            onClick={(e) => {
              if (e.detail === 3) {
                handleReportPreview();
              }
            }}
          >
            <StartScreen onStart={handleStart} />
          </motion.div>
        )}

        {currentScreen === 'intro' && (
          <motion.div
            key="intro"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{
              duration: 0.6,
              ease: [0.25, 0.46, 0.45, 0.94]
            }}
            className="absolute inset-0"
          >
            <IntroScreen onComplete={handleIntroComplete} />
          </motion.div>
        )}

        {currentScreen === 'guide' && (
          <motion.div
            key="guide"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{
              duration: 0.6,
              ease: [0.25, 0.46, 0.45, 0.94]
            }}
            className="absolute inset-0"
          >
            <GuideScreen onComplete={handleGuideComplete} />
          </motion.div>
        )}

        {currentScreen === 'userInfo' && (
          <motion.div
            key="userInfo"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{
              duration: 0.6,
              ease: [0.25, 0.46, 0.45, 0.94]
            }}
            className="absolute inset-0"
          >
            <UserInfoForm onSubmit={handleUserInfoSubmit} onBack={handleBack} />
          </motion.div>
        )}

        {currentScreen === 'result' && (
          <motion.div
            key="result"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{
              duration: 0.6,
              ease: [0.25, 0.46, 0.45, 0.94]
            }}
            className="absolute inset-0"
          >
            <ReportResult userInfo={userInfo} onRestart={handleRestart} />
          </motion.div>
        )}



        {/* Part 1 인트로 */}
        {currentScreen === 'part1' && (
          <motion.div
            key="part1"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0"
          >
            <Part1Intro onComplete={handlePart1Complete} />
          </motion.div>
        )}

        {/* Part 1 질문들 */}
        {currentScreen === 'part1Questions' && (
          <motion.div
            key="part1Questions"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0"
          >
            <SurveyFlow
              key={`survey-part-${1}`}
              userName={userInfo.name}
              currentPart={1}
              onComplete={handlePart1QuestionsComplete}
              onBack={() => setCurrentScreen('part1')}
            />
          </motion.div>
        )}

        {/* Part 2 인트로 */}
        {currentScreen === 'part2' && (
          <motion.div
            key="part2"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0"
          >
            <Part2Intro onComplete={handlePart2Complete} />
          </motion.div>
        )}

        {/* Part 2 질문들 */}
        {currentScreen === 'part2Questions' && (
          <motion.div
            key="part2Questions"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0"
          >
            <SurveyFlow
              key={`survey-part-${2}`}
              userName={userInfo.name}
              currentPart={2}
              onComplete={handlePart2QuestionsComplete}
              onBack={() => setCurrentScreen('part2')}
            />
          </motion.div>
        )}

        {/* Part 3 인트로 */}
        {currentScreen === 'part3' && (
          <motion.div
            key="part3"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0"
          >
            <Part3Intro onComplete={handlePart3Complete} />
          </motion.div>
        )}

        {/* Part 3 질문들 */}
        {currentScreen === 'part3Questions' && (
          <motion.div
            key="part3Questions"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0"
          >
            <SurveyFlow
              key={`survey-part-${3}`}
              userName={userInfo.name}
              currentPart={3}
              onComplete={handlePart3QuestionsComplete}
              onBack={() => setCurrentScreen('part3')}
            />
          </motion.div>
        )}

        {/* Part 4 인트로 */}
        {currentScreen === 'part4' && (
          <motion.div
            key="part4"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0"
          >
            <Part4Intro onComplete={handlePart4Complete} />
          </motion.div>
        )}

        {/* Part 4 질문들 */}
        {currentScreen === 'part4Questions' && (
          <motion.div
            key="part4Questions"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0"
          >
            <SurveyFlow
              key={`survey-part-${4}`}
              userName={userInfo.name}
              currentPart={4}
              onComplete={handlePart4QuestionsComplete}
              onBack={() => setCurrentScreen('part4')}
            />
          </motion.div>
        )}

        {/* Part 5 인트로 */}
        {currentScreen === 'part5' && (
          <motion.div
            key="part5"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0"
          >
            <Part5Intro onComplete={handlePart5Complete} />
          </motion.div>
        )}

        {/* Part 5 질문들 */}
        {currentScreen === 'part5Questions' && (
          <motion.div
            key="part5Questions"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0"
          >
            <SurveyFlow
              key={`survey-part-${5}`}
              userName={userInfo.name}
              currentPart={5}
              onComplete={handlePart5QuestionsComplete}
              onBack={() => setCurrentScreen('part5')}
            />
          </motion.div>
        )}

        {/* Part 6 인트로 */}
        {currentScreen === 'part6' && (
          <motion.div
            key="part6"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0"
          >
            <Part6Intro onComplete={handlePart6Complete} />
          </motion.div>
        )}

        {/* Part 6 질문들 */}
        {currentScreen === 'part6Questions' && (
          <motion.div
            key="part6Questions"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0"
          >
            <SurveyFlow
              key={`survey-part-${6}`}
              userName={userInfo.name}
              currentPart={6}
              onComplete={handlePart6QuestionsComplete}
              onBack={() => setCurrentScreen('part6')}
            />
          </motion.div>
        )}

        {/* Part 7 인트로 */}
        {currentScreen === 'part7' && (
          <motion.div
            key="part7"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0"
          >
            <Part7Intro onComplete={handlePart7Complete} />
          </motion.div>
        )}

        {/* Part 7 질문들 */}
        {currentScreen === 'part7Questions' && (
          <motion.div
            key="part7Questions"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0"
          >
            <SurveyFlow
              key={`survey-part-${7}`}
              userName={userInfo.name}
              currentPart={7}
              onComplete={handlePart7QuestionsComplete}
              onBack={() => setCurrentScreen('part7')}
            />
          </motion.div>
        )}

        {currentScreen === 'surveyComplete' && (
          <motion.div
            key="surveyComplete"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{
              duration: 0.6,
              ease: [0.25, 0.46, 0.45, 0.94]
            }}
            className="absolute inset-0"
          >
            <SurveyComplete
              userName={userInfo.name}
              answers={surveyData.answers}
              onRestart={handleSurveyRestart}
              surveyId={surveyId}
            />
          </motion.div>
        )}



        {currentScreen === 'reportPreview' && (
          <motion.div
            key="reportPreview"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 1.04 }}
            transition={{
              duration: 0.6,
              ease: [0.25, 0.46, 0.45, 0.94]
            }}
            className="absolute inset-0"
          >
            <ReportPreview onBack={() => setCurrentScreen('start')} />
          </motion.div>
        )}
        </AnimatePresence>
      </div>
    </ErrorBoundary>
  );
}