import { projectId, publicAnonKey } from './info';

const BASE_URL = `https://${projectId}.supabase.co/functions/v1/tobase-direct`;

interface UserInfo {
  name: string;
  age: string;
}

interface SurveyData extends UserInfo {
  skinType?: string;
  [key: string]: any; // 추후 더 많은 설문 항목을 위한 확장성
}

interface ApiResponse<T = any> {
  success: boolean;
  status?: number | string;
  data?: T;
  surveyId?: string;
  message?: string;
  error?: string;
}

// 설문 데이터 생성 (사용자 정보 저장)
export async function createSurvey(userInfo: UserInfo): Promise<ApiResponse> {
  try {

    const response = await fetch(`${BASE_URL}/survey`, {
      method: 'POST',
      signal: AbortSignal.timeout(15000),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${publicAnonKey}`,
      },
      body: JSON.stringify(userInfo),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error('Survey creation failed:', result);
      throw new Error(result.error || '설문 생성에 실패했습니다.');
    }

    return result;

  } catch (error) {
    console.error('Error creating survey:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.',
    };
  }
}

// 설문 데이터 업데이트 (피부 타입 등 추가 정보)
export async function updateSurvey(surveyId: string, data: Partial<SurveyData>, signal?: AbortSignal): Promise<ApiResponse> {
  try {

    const response = await fetch(`${BASE_URL}/survey/${surveyId}`, {
      method: 'PUT',
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${publicAnonKey}`,
      },
      body: JSON.stringify(data),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error('Survey update failed:', result);
      throw new Error(result.error || '설문 업데이트에 실패했습니다.');
    }

    return result;

  } catch (error) {
    console.error('Error updating survey:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.',
    };
  }
}

// 설문 데이터 조회
export async function getSurvey(surveyId: string): Promise<ApiResponse> {
  try {
    console.log('Getting survey:', surveyId);

    const response = await fetch(`${BASE_URL}/survey/${surveyId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${publicAnonKey}`,
      },
    });

    const result = await response.json();

    if (!response.ok) {
      console.error('Survey retrieval failed:', result);
      throw new Error(result.error || '설문 조회에 실패했습니다.');
    }

    console.log('Survey retrieved successfully:', result);
    return result;

  } catch (error) {
    console.error('Error getting survey:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.',
    };
  }
}

// 모든 설문 데이터 조회 (관리자용)
export async function getAllSurveys(): Promise<ApiResponse> {
  try {
    console.log('Getting all surveys');

    const response = await fetch(`${BASE_URL}/surveys`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${publicAnonKey}`,
      },
    });

    const result = await response.json();

    if (!response.ok) {
      console.error('Surveys retrieval failed:', result);
      throw new Error(result.error || '설문 목록 조회에 실패했습니다.');
    }

    console.log('Surveys retrieved successfully:', result);
    return result;

  } catch (error) {
    console.error('Error getting surveys:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.',
    };
  }
}

// 서버 상태 확인
export async function checkServerHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${BASE_URL}/health`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${publicAnonKey}`,
      },
    });

    const result = await response.json();
    console.log('Server health check:', result);

    return response.ok && result.status === 'healthy';

  } catch (error) {
    console.error('Server health check failed:', error);
    return false;
  }
}

// 서버 헬스체크 상세 정보 조회
export async function getServerHealth(): Promise<ApiResponse> {
  try {
    const response = await fetch(`${BASE_URL}/health`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${publicAnonKey}`,
      },
    });

    const result = await response.json();
    console.log('Detailed server health:', result);

    return result;

  } catch (error) {
    console.error('Detailed health check failed:', error);
    return {
      success: false,
      error: '서버에 연결할 수 없습니다.',
      status: 'error',
      tableExists: false
    };
  }
}

// 추천 결과가 준비되면 즉시 반환하고 일시적인 오류만 재시도합니다.
export async function waitForAIRecommendation(
  surveyId: string,
  maxAttempts = 15,
  signal?: AbortSignal
): Promise<ApiResponse> {
  const deadline = AbortSignal.timeout(120000);
  const operation = signal ? AbortSignal.any([signal, deadline]) : deadline;
  const url = `${BASE_URL}/recommendation/${encodeURIComponent(surveyId)}`;
  for (let attempt = 0; attempt < maxAttempts && !operation.aborted; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${publicAnonKey}` },
        signal: AbortSignal.any([operation, AbortSignal.timeout(15000)]),
      });
      if (response.ok) {
        const result = await response.json();
        if (result.success && result.data?.recommendation) return result;
      } else if ([409, 422].includes(response.status)) {
        const result = await response.json();
        return { success: false, status: response.status, error: result.error };
      } else if (response.status < 500 && ![408, 429].includes(response.status)) {
        return { success: false, error: '설문 결과에 접근할 수 없습니다. 설문 정보를 확인해주세요.' };
      }
    } catch {
      // 네트워크 오류와 개별 요청 시간 초과는 남은 횟수 안에서 재시도합니다.
    }
    if (attempt + 1 < maxAttempts && !operation.aborted) {
      await new Promise<void>(resolve => {
        const finish = () => {
          clearTimeout(timer);
          operation.removeEventListener('abort', finish);
          resolve();
        };
        const timer = setTimeout(finish, 5000);
        operation.addEventListener('abort', finish, { once: true });
      });
    }
  }
  return { success: false, error: '레시피를 준비 중이에요. 잠시 후 다시 조회해주세요.' };
}
