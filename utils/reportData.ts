import { formatNumber, normalizeRecipe, parseRecommendation } from './recipe.js';
import { surveyQuestions, type SurveyAnswers } from '../data/surveyQuestions';

function parseStoredRecommendation(raw: unknown) {
  try {
    return parseRecommendation(raw);
  } catch (error) {
    if (typeof raw !== 'string') throw error;
    const body = raw.trim().replace(/^\x60{3}(?:json)?\s*/i, '');
    // Some stored results end mid-string after the complete recipe and steps.
    const tail = /,\s*"summary"\s*:\s*"(?:[^"\\]|\\[\s\S])*(?:\\)?$/.exec(body);
    if (!tail || !body.startsWith('{')) throw error;
    const data = parseRecommendation(body.slice(0, tail.index) + '}');
    if (!Array.isArray(data.ingredients) || !Array.isArray(data.manufacturingSteps)) throw error;
    return data;
  }
}

function parseMarkdownReport(raw: string) {
  const sections = raw.split(/^\s*#{1,6}\s+(?=\d+\.\s)/m).slice(1);
  const entries = new Map(sections.map(section => {
    const [heading, ...body] = section.split(/\r?\n/);
    return [Number(heading.split('.')[0]), body.map(line => line.trim()).filter(Boolean)] as const;
  }));
  const get = (index: number) => entries.get(index) ?? [];
  const clean = (value: string) => value.replace(/\*\*/g, '').trim();
  const table = get(1).filter(line => line.startsWith('|'));
  if (table.length < 3) throw new Error('문서에서 원료 표를 확인할 수 없습니다.');
  const ingredients = table.slice(2).map(line => {
    const [, name, amount] = line.split('|');
    const match = amount?.trim().match(/^(\d+(?:\.\d+)?)\s*g\s*\(\s*(\d+(?:\.\d+)?)\s*%\s*\)$/i);
    if (!name?.trim() || !match) throw new Error('문서에서 원료량과 비율을 확인할 수 없습니다.');
    const ingredientName = clean(name);
    const description = get(2).map(line => clean(line).replace(/^[•*-]\s*/, ''))
      .find(line => line.split(':', 1)[0].trim() === ingredientName);
    return { name: ingredientName, amountGrams: Number(match[1]), percentage: Number(match[2]),
      description: description?.slice(description.indexOf(':') + 1).trim() };
  });
  const total = ingredients.reduce((sum, item) => sum + item.amountGrams, 0);
  if (total <= 0 || ingredients.some(item => Math.abs(item.amountGrams / total * 100 - item.percentage) > 0.05)) {
    throw new Error('문서의 원료량과 배합 비율이 일치하지 않습니다.');
  }
  return {
    recipeTitle: '맞춤 화장품 레시피',
    displaySkinType: clean(get(0).join(' ')),
    ingredients,
    manufacturingSteps: get(4).filter(line => /^\d+\.[ \t]/.test(line)).map(line => line.replace(/^\d+\.\s*/, '')),
    summary: clean(get(5).join('\n')),
    storageInstructions: clean(get(6).join('\n')),
  };
}

export function buildReportData(raw: unknown, userName: string, answers: SurveyAnswers) {
  const data = typeof raw === 'string' && /^\s*#{1,6}\s+\d+\./m.test(raw) &&
    !/^\s*(?:\{|\x60{3}(?:json)?\s*\{)/i.test(raw)
    ? parseMarkdownReport(raw) : parseStoredRecommendation(raw);
  const skinTypeId = data.skinType ?? data.skin_type ?? answers.skin_type;
  const skinType = data.displaySkinType || (typeof data.skinTypeCard === 'string' && data.skinTypeCard.trim()) ||
    (surveyQuestions.find(question => question.id === 'skin_type')
    ?.options.find(option => option.id === skinTypeId)?.label ?? '피부 타입 정보 없음');
  const lines = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && !!item.trim()) : [];

  const legacy = Array.isArray(data.recipe) && !Array.isArray(data.ingredients);
  const recipe = legacy ? null : normalizeRecipe(data, answers);
  const recipeName = recipe?.recipeTitle ?? (typeof data.recipeTitle === 'string' ? data.recipeTitle : '맞춤 레시피');
  const items: { name: string; percentage: number; amountGrams?: number; description?: string }[] =
    recipe?.ingredients ?? data.recipe.map((item: { name?: unknown; percentage?: unknown }) => {
      if (typeof item?.name !== 'string' || !item.name.trim() ||
          typeof item.percentage !== 'number' || !Number.isFinite(item.percentage) ||
          item.percentage <= 0 || item.percentage > 100) {
        throw new Error('원료명과 배합 비율을 확인할 수 없습니다.');
      }
      return { name: item.name.trim(), percentage: item.percentage, description: data.descriptions?.[item.name] };
    });

  if (!items.length || new Set(items.map(item => item.name.replace(/\s/g, '').toLowerCase())).size !== items.length ||
      Math.abs(items.reduce((sum, item) => sum + item.percentage, 0) - 100) > 0.1) {
    throw new Error('원료 목록 또는 배합 비율의 합계를 확인할 수 없습니다.');
  }
  const steps = recipe?.manufacturingSteps ?? lines(data.steps);
  if (!steps.length) throw new Error('제조 단계를 확인할 수 없습니다.');

  return {
    user: { name: userName, skinType },
    recipe: {
      name: recipeName,
      totalAmount: recipe ? formatNumber(recipe.totalGrams) + 'g' : '제조량 정보 없음',
      ingredients: items.map((item, index) => ({
        name: item.name,
        grams: item.amountGrams === undefined ? '—' : formatNumber(item.amountGrams) + 'g',
        percentage: Number(item.percentage.toFixed(4)),
        color: index % 2 === 0 ? '#102A71' : 'slate-500'
      })),
    },
    personalMessage: recipe?.summary ?? (typeof data.summary === 'string' ? data.summary : ''),
    ingredientDescriptions: items.flatMap(item =>
      typeof item.description === 'string' && item.description.trim() ? [item.name + ' • ' + item.description] : []
    ),
    mixingInstructions: steps,
    storage: {
      period: recipe?.shelfLife || '정보 없음',
      location: recipe?.storageInstructions || (typeof data.storage === 'string' ? data.storage : '') || '정보 없음',
      cautions: recipe?.precautions ? [recipe.precautions] : lines(data.cautions),
    },
  };
}
