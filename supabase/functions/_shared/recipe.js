export class RecipeError extends Error {
  constructor(code, message) { super(message); this.name = 'RecipeError'; this.code = code; }
}
const fail = (code, message) => { throw new RecipeError(code, message); };
const skinTypes = new Set(['hydration', 'oily', 'sensitive', 'light_hydration', 'intensive_hydration', 'elasticity', 'brightening', 'barrier', 'acne']);
const aliases = { dry: 'hydration', normal: 'hydration', combination: 'light_hydration' };
export function determineSkinType(recipe, answers = {}) {
  const supplied = recipe.skinType ?? recipe.skin_type;
  const explicit = typeof supplied === 'string' ? supplied : '';
  if (skinTypes.has(explicit)) return explicit;
  if (Object.hasOwn(aliases, explicit)) return aliases[explicit];
  const selected = Array.isArray(answers.skin_type) ? answers.skin_type[0] : answers.skin_type;
  return skinTypes.has(selected) ? selected : Object.hasOwn(aliases, selected) ? aliases[selected] : 'hydration';
}

function text(value, field, required = true) {
  if (typeof value !== 'string' || !value.trim()) {
    if (required) fail('SCHEMA', `${field} 정보가 없는 추천입니다.`);
    return '';
  }
  if (value.length > 20000) fail('SCHEMA', '추천 데이터의 크기가 올바르지 않습니다.');
  return value.trim();
}

export function parseRecommendation(raw) {
  if (typeof raw === 'string') {
    const body = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    try { raw = JSON.parse(body); }
    catch { fail('FORMAT', '추천이 문서 형식으로 도착했습니다. 원료량을 확인할 수 있어야 레시피를 표시할 수 있습니다.'); }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.isMarkdown) {
    fail('FORMAT', '추천 데이터 형식을 확인할 수 없습니다.');
  }
  return raw;
}

function grams(ingredient) {
  if (ingredient.amountGrams !== undefined) {
    if (typeof ingredient.amountGrams !== 'number') fail('AMOUNT', '원료량은 숫자여야 합니다.');
    return ingredient.amountGrams;
  }
  if (typeof ingredient.amount !== 'string') fail('AMOUNT', '원료량과 단위(g)가 필요합니다.');
  const match = ingredient.amount.trim().match(/^(\d+(?:\.\d+)?)\s*g(?:\s*\(\s*\d+(?:\.\d+)?\s*%\s*\))?$/i);
  if (!match) fail('UNIT', '원료량은 g 단위로 확인되어야 합니다.');
  return Number(match[1]);
}

// Conservative matching for legacy recipes lacking ingredient IDs/categories.
// This does not replace the server's approved ingredient catalogue and policy.
const avoidancePatterns = {
  fragrance: /향료|아로마|라벤더|티트리|프래그런스|fragrance|parfum|lavender|tea[\s-]*tree|essential[\s-]*oil/i,
  alcohol: /알코올|에탄올|에칠알코올|alcohol|ethanol/i,
  paraben: /파라벤|paraben/i,
  silicone: /실리콘|디메치콘|디메티콘|사이클로메치콘|silicone|dimethicone|cyclomethicone|siloxane/i,
};

export function normalizeRecipe(raw, answers = {}) {
  const recipe = parseRecommendation(raw);
  if (!Array.isArray(recipe.ingredients) || !recipe.ingredients.length || recipe.ingredients.length > 100) {
    fail('INGREDIENTS', '원료 목록을 확인할 수 없습니다.');
  }
  const seen = new Set();
  const ingredients = recipe.ingredients.map(ingredient => {
    if (!ingredient || typeof ingredient !== 'object') fail('SCHEMA', '원료 정보가 올바르지 않습니다.');
    const name = text(ingredient.name, '원료 이름');
    const id = ingredient.id === undefined ? null : text(ingredient.id, '원료 ID');
    const identity = (id || name).replace(/\s/g, '').toLowerCase();
    if (seen.has(identity)) fail('DUPLICATE', '중복 원료가 포함된 추천입니다.');
    seen.add(identity);
    const amountGrams = grams(ingredient);
    if (!Number.isFinite(amountGrams) || amountGrams <= 0 || amountGrams > 100000) fail('AMOUNT', '원료량이 올바르지 않습니다.');
    const categories = Array.isArray(ingredient.categories) ? ingredient.categories.filter(c => typeof c === 'string') : [];
    for (const allergy of Array.isArray(answers.allergies) ? answers.allergies : []) {
      if (avoidancePatterns[allergy] && (categories.includes(allergy) || avoidancePatterns[allergy].test(name))) {
        fail('AVOIDANCE', `회피 성분 조건과 충돌하는 원료가 있습니다: ${name}`);
      }
    }
    return { id, name, amountGrams, description: text(ingredient.description, '원료 설명', false), categories };
  });
  const calculatedTotal = ingredients.reduce((total, item) => total + item.amountGrams, 0);
  if (recipe.totalGrams !== undefined && (typeof recipe.totalGrams !== 'number' || !Number.isFinite(recipe.totalGrams) || Math.abs(recipe.totalGrams - calculatedTotal) > 0.000001)) {
    fail('TOTAL', '목표 제조량과 원료 합계가 일치하지 않습니다.');
  }
  const totalGrams = recipe.totalGrams ?? calculatedTotal;
  if (!Array.isArray(recipe.manufacturingSteps) || !recipe.manufacturingSteps.length || recipe.manufacturingSteps.length > 100) {
    fail('STEPS', '제조방법을 확인할 수 없습니다.');
  }
  return {
    recipeTitle: text(recipe.recipeTitle, '레시피 제목'),
    skinType: determineSkinType(recipe, answers),
    totalGrams,
    totalWasExplicit: recipe.totalGrams !== undefined,
    ingredients: ingredients.map(item => ({ ...item, percentage: item.amountGrams / totalGrams * 100 })),
    manufacturingSteps: recipe.manufacturingSteps.map(step => text(step, '제조 단계')),
    summary: text(recipe.summary, '총평', false),
    precautions: text(recipe.precautions, '주의사항', false),
    storageInstructions: text(recipe.storageInstructions, '보관 방법', false),
    shelfLife: text(recipe.shelfLife, '사용기한', false),
    version: typeof recipe.version === 'string' ? recipe.version : null,
  };
}

export function formatNumber(number) {
  return new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 4 }).format(number);
}
