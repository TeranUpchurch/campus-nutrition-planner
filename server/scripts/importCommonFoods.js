const { readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { diningNutrients } = require('../../shared/foodLog.js')

// FoodData Central IDs. Match the dashboard's DFE for folate and RAE for vitamin A.
const nutrientIds = {
  1003: 'protein',
  1004: 'fat',
  1005: 'carbs',
  1008: 'calories',
  1087: 'calcium',
  1089: 'iron',
  1090: 'magnesium',
  1091: 'phosphorus',
  1092: 'potassium',
  1093: 'sodium',
  1095: 'zinc',
  1098: 'copper',
  1103: 'selenium',
  1106: 'vitaminA',
  1109: 'vitaminE',
  1114: 'vitaminD',
  1162: 'vitaminC',
  1165: 'vitaminB1',
  1166: 'vitaminB2',
  1167: 'vitaminB3',
  1175: 'vitaminB6',
  1178: 'vitaminB12',
  1185: 'vitaminK',
  1190: 'vitaminB9',
}

function readPortions(food) {
  const portions = []
  const pizza = food.wweiaFoodCategory?.wweiaFoodCategoryDescription === 'Pizza'
  const typical = food.foodPortions.find(
    (row) => row.portionDescription === 'Quantity not specified',
  )
  for (const row of food.foodPortions.toSorted((a, b) => a.sequenceNumber - b.sequenceNumber)) {
    const grams = row.gramWeight
    const description = row.portionDescription
    if (
      !Number.isFinite(grams) ||
      grams <= 0 ||
      !description ||
      description === 'Quantity not specified'
    )
      continue
    let label = description.replace(/, NFS\b/g, '').replace(/, NS as to shape\b/g, '')
    if (pizza) label = label.replace(/^1 piece\b/, '1 slice')
    if (
      label.length > 100 ||
      portions.some((portion) => portion.label === label && portion.grams === grams)
    )
      continue
    portions.push({ label, grams })
  }
  // For pizza the survey's typical amount can represent multiple slices.
  if (!pizza) {
    const preferred = portions.findIndex((portion) => portion.grams === typical?.gramWeight)
    if (preferred > 0) portions.unshift(portions.splice(preferred, 1)[0])
  }
  portions.push({ label: '100 g', grams: 100 })
  return portions
}

const input = process.argv[2]
if (!input) throw new Error('Pass the extracted USDA surveyDownload.json file.')
const { SurveyFoods } = JSON.parse(readFileSync(input, 'utf8'))
const catalog = []
for (const food of SurveyFoods) {
  const nutrients = diningNutrients({
    nutrition: food.foodNutrients.map(({ nutrient, amount }) => ({
      id: nutrientIds[nutrient.id],
      unit: nutrient.unitName,
      value: amount,
    })),
  })
  if (nutrients.calories === undefined) continue
  catalog.push({
    id: food.fdcId,
    name: food.description,
    portions: readPortions(food),
    nutrients,
  })
}
if (!catalog.length) throw new Error('The USDA download contained no foods with nutrition.')
writeFileSync(
  join(__dirname, '../src/data/commonFoods.ndjson'),
  catalog.map((food) => JSON.stringify(food)).join('\n') + '\n',
)
console.log(`Imported ${catalog.length} USDA foods.`)
