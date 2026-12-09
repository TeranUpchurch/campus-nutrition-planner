/** Meal-building hints, never evidence for allergens or dietary certification. */
export function foodRole(food) {
  const name = food.name.toLowerCase()
  if (
    /\b(cookie|cake|brownie|pudding|doughnut|donut|pastry|candy|ice cream|sorbet|gelato)\b/.test(
      name,
    )
  )
    return 'sweet'
  if (
    /\b(coffee|espresso|tea|lemonade|soda|juice|milk|smoothie|water)\b/.test(name) &&
    !/\b(with|bowl|soup|rice|oatmeal|pudding)\b/.test(name)
  )
    return 'drink'
  if (
    !/\b(with|burger|sandwich|grilled cheese|macaroni)\b/.test(name) &&
    (/\b(salsa|pico de gallo|guacamole|sour cream|cream cheese|dressing|ketchup|mustard|mayonnaise|mayo|syrup|jam|jelly|condiment)\b/.test(
      name,
    ) ||
      /\b(sauce|cheese|oil|butter|sugar|salt|honey)$/.test(name))
  )
    return 'condiment'
  if (
    /\b(bowl|burger|sandwich|soup|stew|curry|chilaquiles|enchilada|burrito|taco|pizza|wrap|salad|toast with)\b/.test(
      name,
    )
  )
    return 'main'
  if (
    /\b(egg|eggs|tofu|tempeh|beans|lentil|lentils|chicken|pollo|beef|carne|pork|turkey|salmon|tuna|fish|soyrizo|seitan|yogurt)\b/.test(
      name,
    )
  )
    return 'protein'
  if (
    /\b(rice|pasta|bread|tortilla|tortillas|potato|potatoes|oats|oatmeal|cereal|granola|bagel|toast|pancake|pancakes|waffle|waffles|noodles)\b/.test(
      name,
    )
  )
    return 'starch'
  if (
    /\b(fruit|apple|banana|orange|berries|melon|grapes|greens|vegetable|vegetables|broccoli|carrot|carrots|cabbage|pea|peas|spinach|zucchini|onion)\b/.test(
      name,
    )
  )
    return 'produce'
  if ((food.nutrients.protein ?? 0) >= 12) return 'protein'
  return 'other'
}
export function isPrimaryFood(food, category) {
  const role = foodRole(food)
  if (category === 'snacks') return !['condiment', 'drink', 'sweet'].includes(role)
  return (
    ['main', 'protein'].includes(role) ||
    ((category === 'breakfast' ||
      (category === 'lunch' && /brunch/i.test(food.dining.mealPeriod))) &&
      role === 'starch')
  )
}
export function mealBuildingFood(food, category) {
  const role = foodRole(food)
  return category === 'snacks'
    ? role !== 'condiment'
    : !['condiment', 'drink', 'sweet'].includes(role)
}
