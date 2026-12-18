// Meals you can customize: pick the parts (bread, meat, size...) and the nutrition adds up.
// Option = [label, [kcal, protein, carbs, fat, fiber, sugar, sodium, sat fat]]
import { NKEYS } from './food.js';
import { CHAINS, CHAIN_FOODS } from './foods-chains.js';

const byId = new Map(CHAIN_FOODS.map((r) => [r[0], r]));
const R = (id, label) => { const r = byId.get(id); if (!r) throw new Error('Unknown food ' + id); return [label || r[1], r[4]]; };
const Z = [0, 0, 0, 0, 0, 0, 0, 0];
const NONE = (label = 'None') => [label, Z];
const pick = (k, label, opts, def) => ({ k, label, opts, def: def || opts[0][0] });
const many = (k, label, opts, def = []) => ({ k, label, opts, def, many: true });
// A size multiplies the listed parts (bigger cup = more cream and sugar).
const size = (k, label, opts, def, scales) => ({ k, label, opts, def, scales });

// ---------- Dunkin' (parts worked out from the official guide: same sandwich on different breads / with different meat) ----------
const DD_BREAD = [R('dunkin/bagel-plain', 'Plain bagel'), R('dunkin/bagel-everything', 'Everything bagel'), R('dunkin/bagel-sesame', 'Sesame bagel'), R('dunkin/bagel-cinnamon', 'Cinnamon raisin bagel'), R('dunkin/bagel-multigrain', 'Multigrain bagel'), R('dunkin/english-muffin', 'English muffin'), R('dunkin/croissant', 'Croissant'), R('dunkin/biscuit', 'Biscuit')];
const DD_MEAT = [['Bacon', [80, 5, 1, 6, 0, 0, 250, 2]], ['Double bacon', [160, 10, 2, 12, 0, 0, 500, 4]], ['Sausage', [220, 7, 2, 20, 1, 0, 490, 7]], ['Turkey sausage', [120, 8, 1, 9, 0, 0, 390, 3]], NONE('No meat')];
const DD_INSIDE = [['Egg', [105, 5, 2, 9, 0, 1, 160, 2.5]], ['Cheese', [50, 3, 0.5, 4, 0, 0, 220, 2.5]]];
const ddSandwich = (bread) => [pick('bread', 'Bread', DD_BREAD, bread), pick('meat', 'Meat', DD_MEAT), many('inside', 'Egg & cheese (tap to remove)', DD_INSIDE, ['Egg', 'Cheese'])];
const ddSide = pick('side', 'Side', [R('dunkin/hash-browns', 'Hash browns'), R('dunkin/glazed', 'Glazed donut'), R('dunkin/choc-frosted', 'Chocolate frosted donut'), R('dunkin/boston', 'Boston Kreme donut'), NONE('No side')]);
const ddCoffee = [
  pick('coffee', 'Coffee', [R('dunkin/iced-coffee', 'Iced coffee'), R('dunkin/hot-coffee', 'Hot coffee'), NONE('No drink')]),
  size('size', 'Coffee size', [['Small', 0.67], ['Medium', 1], ['Large', 1.33]], 'Medium', ['milk', 'sweet']),
  pick('milk', 'Milk or cream', [NONE('Black'), ['Cream', [85, 2, 1, 9, 0, 1, 30, 4.5]], ['Whole milk', [25, 2, 2, 1.5, 0, 2, 20, 1]], ['Skim milk', [15, 2, 2, 0, 0, 2, 20, 0]], ['Oat milk', [25, 1, 5, 1, 1, 1, 25, 0]], ['Almond milk', [20, 1, 4, 0.5, 0, 3, 35, 0]]]),
  pick('sweet', 'Sugar or flavor swirl', [NONE('No sugar'), ['Sugar', [105, 0, 26, 0, 0, 26, 0, 0]], ['Caramel swirl', [165, 3, 39, 0, 0, 38, 50, 0]], ['French vanilla swirl', [165, 2, 38, 0, 0, 37, 45, 0]], ['Mocha swirl', [155, 2, 38, 0.5, 2, 34, 20, 0]], ['Butter pecan swirl', [165, 3, 38, 0, 0, 36, 195, 0]]]),
];
const DD_LATTE = [
  pick('temp', 'Hot or iced', [['Iced', Z], ['Hot', Z]]),
  size('size', 'Size', [['Small', 0.67], ['Medium', 1], ['Large', 1.33]], 'Medium', ['milk', 'sweet']),
  pick('milk', 'Milk', [['Whole milk latte', byId.get('dunkin/iced-latte-with-whole-milk')[4]], ['Skim milk latte', byId.get('dunkin/iced-latte-with-skim-milk')[4]], ['Oat milk latte', byId.get('dunkin/iced-latte-with-oatmilk')[4]], ['Almond milk latte', byId.get('dunkin/iced-latte-with-almondmilk')[4]]]),
  ddCoffee[3],
];
const DD_WRAP = [R('dunkin/wrap-bacon', 'Bacon, egg & cheese'), R('dunkin/wrap-sausage', 'Sausage, egg & cheese'), R('dunkin/wrap-turkey', 'Turkey sausage, egg & cheese'), R('dunkin/wrap-egg', 'Egg & cheese')];

// ---------- burger / chicken chains: main + side + drink + sauce ----------
const SODA = [NONE('No drink'), NONE('Water / diet soda'), R('mcdonalds/coca-cola-classic/small', 'Soda, small'), R('mcdonalds/coca-cola-classic/medium', 'Soda, medium'), R('mcdonalds/coca-cola-classic/large', 'Soda, large'), R('mcdonalds/sweet-tea/medium', 'Sweet tea, medium')];
const chainOpts = (chain, ids) => ids.map((x) => (Array.isArray(x) ? R(`${chain}/${x[0]}`, x[1]) : R(`${chain}/${x}`)));
const combo = (chain, mains, sides, sauces, drinks = SODA) => [
  pick('main', 'Main', chainOpts(chain, mains)),
  pick('side', 'Side', [...chainOpts(chain, sides), NONE('No side')]),
  pick('drink', 'Drink', drinks, drinks[1][0]),
  ...(sauces ? [many('sauce', 'Sauces', chainOpts(chain, sauces))] : []),
];

const TB_ITEMS = chainOpts('taco-bell', ['crunchy-taco', 'soft-taco-beef', 'nacho-cheese-doritos-locos-tacos', 'crunchwrap-supreme', 'cheesy-gordita-crunch', 'chalupa-supremebeef', 'chicken-quesadilla', 'beefy-5-layer-burrito', 'bean-burrito', 'burrito-supreme-beef', 'mexican-pizza', 'cantina-chicken-bowl', 'cheesy-fiesta-potatoes', 'nacho-fries/regular', 'chips-and-nacho-cheese-sauce', 'cinnamon-twists']);
const times3 = (id) => byId.get(id)[4].map((x) => x * 3);

// ---------- everyday meals ----------
const BREADS = [['2 slices wheat bread', [160, 8, 28, 2, 4, 4, 280, 0.4]], ['2 slices white bread', [150, 5, 28, 2, 1.5, 3, 280, 0.4]], ['Sub roll', [210, 8, 39, 2.5, 2, 4, 400, 0.5]], ['Wrap, 10 inch', [210, 6, 36, 5, 2, 2, 450, 2]], ['Burger bun', [150, 5, 27, 2.5, 1, 4, 260, 0.5]], NONE('No bread')];
const CHEESES = [['Cheddar', [114, 7, 0.4, 9.4, 0, 0, 180, 5.5]], ['American', [100, 5, 2, 8, 0, 1, 400, 5]], ['Swiss', [108, 8, 1.5, 8, 0, 0.4, 55, 5]], ['Provolone', [100, 7, 0.6, 7.5, 0, 0, 250, 4.8]]];
const KETCHUP = ['Ketchup, 1 tbsp', [17, 0, 4.5, 0, 0, 3.6, 155, 0]];
const MAYO = ['Mayo, 1 tbsp', [94, 0, 0, 10, 0, 0, 88, 1.6]];
const BBQ = ['BBQ sauce, 2 tbsp', [58, 0, 14, 0, 0, 11, 350, 0]];
const RANCH = ['Ranch, 2 tbsp', [129, 0, 2, 13, 0, 1.4, 270, 2]];
const SAUCES = [MAYO, ['Mustard', [5, 0, 0, 0, 0, 0, 115, 0]], KETCHUP, BBQ, RANCH];
const AVOCADO = ['Avocado, 1/4', [80, 1, 4.3, 7.4, 3.4, 0.3, 4, 1.1]];
const VEG = [['Lettuce & tomato', [10, 0.5, 2, 0, 0.7, 1.2, 5, 0]], AVOCADO];
const BACON = ['Bacon, 2 slices', [87, 6, 0.2, 6.7, 0, 0, 270, 2.2]];
const BUTTER = ['Butter, 1 tbsp', [102, 0.1, 0, 11.5, 0, 0, 90, 7.3]];
const PB = ['Peanut butter, 2 tbsp', [190, 7, 7, 16, 2, 3, 140, 3]];
const JELLY = ['Jelly, 1 tbsp', [56, 0, 14, 0, 0.2, 10, 6, 0]];
const BANANA = ['Banana', [105, 1.3, 27, 0.4, 3.1, 14, 1, 0.1]];
const BAGEL = [277, 11, 55, 1.4, 2.4, 6, 430, 0.2];
const MUFFIN = ['English muffin', [134, 4.4, 26, 1, 1.5, 1.8, 240, 0.3]];
const CARBS = [['White rice, 1 cup', [205, 4.3, 45, 0.4, 0.6, 0.1, 2, 0.1]], ['Brown rice, 1 cup', [216, 5, 45, 1.8, 3.5, 0.7, 10, 0.4]], ['Pasta, 1 cup', [220, 8, 43, 1.3, 2.5, 0.8, 1, 0.2]], ['Potato, medium', [161, 4.3, 37, 0.2, 3.8, 2, 17, 0]], ['Sweet potato, medium', [103, 2.3, 24, 0.2, 3.8, 7, 41, 0]], NONE('No carb')];
const PROTEINS = [['Chicken breast, 6 oz', [280, 53, 0, 6, 0, 0, 126, 1.7]], ['Chicken thigh, 6 oz', [355, 44, 0, 18, 0, 0, 150, 5]], ['Steak, 6 oz', [345, 51, 0, 15, 0, 0, 98, 5.7]], ['Ground beef 90/10, 6 oz', [368, 42, 0, 21, 0, 0, 120, 8]], ['Ground turkey, 6 oz', [300, 40, 0, 15, 0, 0, 135, 4]], ['Salmon, 6 oz', [350, 38, 0, 21, 0, 0, 104, 4]], ['Shrimp, 6 oz', [168, 40, 0, 1.5, 0, 0, 190, 0.3]], ['3 eggs', [216, 19, 1, 14.5, 0, 0.6, 213, 4.7]], ['Tofu, 1 cup', [362, 44, 7, 22, 6, 2, 36, 3.2]]];

export const BUILDS = [
  { id: 'dd-6', chain: 'dunkin', name: '$6 Meal Deal', aka: '6 dollar six', slots: [...ddSandwich('English muffin'), ddSide, ...ddCoffee], note: 'Change anything to match what you actually got.' },
  { id: 'dd-5', chain: 'dunkin', name: 'Two Wake-Up Wraps & Coffee', aka: 'meal deal wrap', slots: [pick('wrap1', 'First wrap', DD_WRAP), pick('wrap2', 'Second wrap', DD_WRAP), ...ddCoffee] },
  { id: 'dd-sandwich', chain: 'dunkin', name: 'Breakfast Sandwich', aka: 'bagel egg cheese bacon croissant', slots: ddSandwich('Plain bagel') },
  { id: 'dd-bagel', chain: 'dunkin', name: 'Bagel with Spread', aka: 'cream cheese', slots: [pick('bread', 'Bagel', DD_BREAD.slice(0, 6)), pick('spread', 'Spread', [R('dunkin/cc-plain', 'Plain cream cheese'), R('dunkin/cc-veggie', 'Veggie cream cheese'), R('dunkin/cc-strawberry', 'Strawberry cream cheese'), BUTTER, NONE('Nothing')])] },
  { id: 'dd-coffee', chain: 'dunkin', name: 'Coffee, your way', aka: 'iced hot cream sugar', slots: ddCoffee },
  { id: 'dd-latte', chain: 'dunkin', name: 'Latte, your way', aka: 'iced hot espresso milk swirl', slots: DD_LATTE },
  { id: 'mcd', chain: 'mcdonalds', name: 'Meal', aka: 'combo burger nuggets', slots: combo('mcdonalds', ['big-mac', 'quarter-pounder-with-cheese', 'double-quarter-pounder-with-cheese', 'mcdouble', 'cheeseburger', 'double-cheeseburger', 'mcchicken', 'crispy-chicken-sandwich', 'filet-o-fish', ['chicken-mcnuggets/4-piece', '4 McNuggets'], ['chicken-mcnuggets/6-piece', '6 McNuggets'], ['chicken-mcnuggets/10-piece', '10 McNuggets'], ['chicken-mcnuggets/20-piece', '20 McNuggets']], [['french-fries/medium', 'Medium fries'], ['french-fries/small', 'Small fries'], ['french-fries/large', 'Large fries']], ['tangy-barbeque-sauce', 'creamy-ranch-sauce', 'sweet-n-sour-sauce', 'honey-mustard-sauce']) },
  { id: 'mcd-b', chain: 'mcdonalds', name: 'Breakfast Meal', aka: 'combo mcmuffin', slots: combo('mcdonalds', ['egg-mcmuffin', 'sausage-mcmuffin-with-egg', 'sausage-mcmuffin', 'bacon-egg-cheese-biscuit/regular-size', 'bacon-egg-cheese-bagel', 'sausage-mcgriddles', 'sausage-egg-cheese-mcgriddles', 'sausage-burrito', 'hotcakes'], ['hash-brown'], null, [NONE('No drink'), NONE('Black coffee / water'), R('mcdonalds/iced-coffee/regular', 'Iced coffee'), R('mcdonalds/coca-cola-classic/medium', 'Soda, medium')]) },
  { id: 'cfa', chain: 'chick-fil-a', name: 'Meal', aka: 'combo nuggets sandwich', slots: combo('chick-fil-a', ['chicken-sandwich', 'chicken-deluxe', 'spicy-chicken-sandwich', 'spicy-deluxe', 'chargrilled-chicken-sandwich', 'chargrilled-chicken-cool-wrap', ['chicken-nuggets/8-piece', '8 Nuggets'], ['chicken-nuggets/12-piece', '12 Nuggets'], ['grilled-chicken-nuggets/8-piece', '8 Grilled Nuggets'], ['grilled-chicken-nuggets/12-piece', '12 Grilled Nuggets'], ['chick-n-strips/3-piece', '3 Strips']], [['waffle-fries-small/medium', 'Medium fries'], ['waffle-fries-small/small', 'Small fries'], ['waffle-fries-small/large', 'Large fries'], ['mac-cheese/medium', 'Mac & cheese'], ['fruit-cup/medium', 'Fruit cup'], ['kale-crunch-side', 'Kale crunch']], ['chick-fil-a-sauce', 'polynesian-sauce', 'barbecue-sauce'], [...SODA, R('chick-fil-a/lemonade-small/medium', 'Lemonade, medium')]) },
  { id: 'wen', chain: 'wendys', name: 'Meal', aka: 'combo burger biggie bag', slots: combo('wendys', ['daves-single-cheeseburger', 'daves-double-cheeseburger', 'baconator-single', 'son-of-baconator', 'jr-bacon-cheeseburger-jbc', 'double-stack', 'crispy-chicken-sandwich', 'classic-chicken-sandwich', 'spicy-chicken-fillet-sandwich', ['chicken-nuggets/4-piece', '4 Nuggets'], ['chicken-nuggets/10-piece', '10 Nuggets']], [['natural-cut-fries/medium', 'Medium fries'], ['natural-cut-fries/small', 'Small fries'], ['natural-cut-fries/large', 'Large fries'], ['chili/small', 'Small chili'], ['plain-baked-potato', 'Baked potato'], ['chocolate-frosty-small/small', 'Small Frosty']]) },
  { id: 'bk', chain: 'burger-king', name: 'Meal', aka: 'combo burger', slots: combo('burger-king', ['whopper/wo-cheese', 'whopper/w-cheese', 'double-whopper/wo-cheese', 'whopper-jr/wo-cheese', 'impossible-whopper', 'double-cheeseburger', 'royal-crispy-chicken-sandwich/regular', ['chicken-fries/8-piece', '8 Chicken Fries'], ['chicken-nuggets/8-piece', '8 Nuggets']], [['french-fries/medium', 'Medium fries'], ['french-fries/small', 'Small fries'], ['french-fries/large', 'Large fries'], ['onion-rings/medium', 'Medium onion rings']]) },
  { id: 'pop', chain: 'popeyes', name: 'Meal', aka: 'combo chicken', slots: [...combo('popeyes', ['chicken-sandwich', 'spicy-chicken-sandwich', ['chicken-mild-tenders-3pcs', '3 Tenders'], ['bonafide-mild-chicken-breast', 'Breast'], ['bonafide-mild-chicken-thigh', 'Thigh'], ['bonafide-mild-chicken-leg', 'Leg']], [['cajun-fries/regular', 'Cajun fries'], ['macaroni-cheese/regular', 'Mac & cheese'], ['red-beans-rice/regular', 'Red beans & rice'], ['mashed-potatoes/regular', 'Mashed potatoes'], ['cole-slaw/regular', 'Coleslaw']]), many('extra', 'Extras', [R('popeyes/biscuit', 'Biscuit')])] },
  { id: 'tb', chain: 'taco-bell', name: 'Order', aka: 'box combo tacos meal', slots: [pick('i1', 'Item 1', TB_ITEMS), pick('i2', 'Item 2', [NONE('Nothing else'), ...TB_ITEMS]), pick('i3', 'Item 3', [NONE('Nothing else'), ...TB_ITEMS]), pick('drink', 'Drink', [NONE('No drink'), NONE('Water / diet soda'), R('taco-bell/mountain-dew-baja-blast/medium', 'Baja Blast, medium'), R('taco-bell/mountain-dew-baja-blast/large', 'Baja Blast, large')])] },
  { id: 'chip', chain: 'chipotle', name: 'Bowl / Burrito', aka: 'chicken steak tacos', slots: [
    pick('base', 'What kind?', [NONE('Bowl'), R('chipotle/tortilla', 'Burrito'), ['3 soft tacos', times3('chipotle/taco-flour')], ['3 crispy tacos', times3('chipotle/taco-corn')]]),
    pick('meat', 'Protein', [...chainOpts('chipotle', ['chicken', 'steak', 'barbacoa', 'carnitas', 'sofritas']), NONE('No meat')]),
    size('portion', 'How much protein?', [['Regular', 1], ['Double', 2]], 'Regular', ['meat']),
    pick('rice', 'Rice', [R('chipotle/white-rice'), R('chipotle/brown-rice'), NONE('No rice')]),
    pick('beans', 'Beans', [R('chipotle/black-beans'), R('chipotle/pinto-beans'), NONE('No beans')]),
    many('top', 'Toppings', chainOpts('chipotle', ['fajita', 'tomato-salsa', 'corn-salsa', 'green-salsa', 'red-salsa', 'cheese', 'sour-cream', 'guac', 'queso', 'lettuce', 'vinaigrette']), ['Fresh Tomato Salsa', 'Cheese', 'Romaine Lettuce']),
    many('side', 'Side', [R('chipotle/chips')])] },
  { id: 'sub', chain: 'subway', name: 'Sub', aka: 'sandwich footlong hoagie', slots: [
    size('len', 'Size', [['6-inch', 1], ['Footlong', 2]], '6-inch', ['fill', 'cheese', 'sauce', 'extra']),
    pick('fill', 'Sandwich (bread and veggies included)', chainOpts('subway', [['turkey-breast/6', 'Turkey'], ['black-forest-ham/6', 'Ham'], ['roast-beef/6', 'Roast beef'], ['oven-roasted-chicken/6', 'Oven roasted chicken'], ['rotisserie-style-chicken/6', 'Rotisserie chicken'], ['steak-and-cheese/6', 'Steak & cheese'], ['tuna/6', 'Tuna'], ['meatball-marinara/6', 'Meatball'], ['italian-bmt/6', 'Italian B.M.T.'], ['spicy-italian/6', 'Spicy Italian'], ['cold-cut-combo/6', 'Cold cut combo'], ['sweet-onion-chicken-teriyaki/6', 'Chicken teriyaki'], ['veggie-delite/6', 'Veggie']])),
    pick('cheese', 'Cheese', [NONE('No extra cheese'), ['American', [40, 2, 1, 4, 0, 0, 200, 2]], ['Provolone', [50, 4, 0, 4, 0, 0, 125, 2]], ['Pepper jack', [50, 2, 0, 4, 0, 0, 140, 2.5]]]),
    many('sauce', 'Sauce', [['Mayo', [110, 0, 0, 12, 0, 0, 80, 2]], RANCH, ['Mustard', [5, 0, 0, 0, 0, 0, 115, 0]], ['Oil', [45, 0, 0, 5, 0, 0, 0, 0.5]]]),
    many('extra', 'Extras', [['Bacon', [45, 3, 0, 4, 0, 0, 190, 1.5]], ['Avocado', [70, 1, 3, 7, 2, 0, 0, 1]]])] },
  { id: 'plate', name: 'Dinner Plate', aka: 'chicken rice steak bowl meal prep homemade lunch', slots: [pick('protein', 'Protein (cooked)', PROTEINS), pick('carb', 'Carb', CARBS), many('veg', 'Veggies', [['Broccoli, 1 cup', [55, 3.7, 11, 0.6, 5.1, 2.2, 64, 0.1]], ['Green beans, 1 cup', [44, 2.4, 10, 0.4, 4, 2, 1, 0.1]], ['Mixed veggies, 1 cup', [118, 5, 24, 0.3, 8, 6, 64, 0.1]], ['Side salad', [20, 1.5, 4, 0.2, 2, 2, 25, 0]]], ['Broccoli, 1 cup']), many('fat', 'Cooked or topped with', [['Olive oil, 1 tbsp', [119, 0, 0, 13.5, 0, 0, 0, 1.9]], BUTTER, ['Cheese, 1 oz', CHEESES[0][1]], KETCHUP, BBQ, RANCH])] },
  { id: 'sandwich', name: 'Homemade Sandwich', aka: 'turkey ham deli wrap sub hoagie lunch grilled cheese blt pbj', slots: [pick('bread', 'Bread', BREADS), pick('fill', 'Filling', [['Turkey, 4 oz', [120, 20, 4, 2, 0, 2, 1000, 0.5]], ['Ham, 4 oz', [130, 19, 3, 4.5, 0, 2, 1200, 1.5]], ['Roast beef, 4 oz', [130, 22, 2, 3.5, 0, 1, 900, 1.5]], ['Grilled chicken, 4 oz', [187, 35, 0, 4, 0, 0, 84, 1.1]], ['Tuna salad, 1/2 cup', [190, 16, 9.5, 9.5, 0, 0, 410, 1.6]], ['2 fried eggs', [180, 12.5, 0.8, 13.6, 0, 0.4, 190, 4]], PB, NONE('No filling')]), many('cheese', 'Cheese, 1 oz', CHEESES), many('sauce', 'Sauce', [...SAUCES, JELLY]), many('veg', 'Extras', [...VEG, BACON], ['Lettuce & tomato'])] },
  { id: 'breakfast', name: 'Homemade Egg Sandwich', aka: 'breakfast bacon egg cheese bagel bec', slots: [pick('bread', 'Bread', [['Bagel', BAGEL], MUFFIN, ['Croissant', [231, 4.7, 26, 12, 1.5, 6, 220, 6.6]], ['Hard roll', [167, 5.6, 30, 2.5, 1.3, 1, 310, 0.3]], ...BREADS.slice(0, 4)]), pick('egg', 'Eggs', [['1 egg', [90, 6.3, 0.4, 6.8, 0, 0.2, 95, 2]], ['2 eggs', [180, 12.6, 0.8, 13.6, 0, 0.4, 190, 4]], ['Egg whites, 1/2 cup', [63, 13, 1, 0, 0, 1, 200, 0]]]), pick('meat', 'Meat', [BACON, ['Sausage patty', [180, 7, 1, 17, 0, 0, 400, 6]], ['Turkey sausage patty', [90, 8, 1, 6, 0, 0, 290, 1.5]], ['Ham, 2 oz', [65, 9.5, 1.5, 2.2, 0, 1, 600, 0.7]], NONE('No meat')]), many('cheese', 'Cheese', CHEESES, ['American']), many('sauce', 'Extras', [BUTTER, MAYO, KETCHUP, AVOCADO])] },
  { id: 'bagel', name: 'Bagel or Toast', aka: 'cream cheese butter avocado bread', slots: [pick('bread', 'Bread', [['Plain bagel', BAGEL], ['Everything bagel', [290, 11, 56, 2.5, 2.8, 6, 480, 0.3]], ['Bagel thin', [110, 5, 24, 1, 5, 3, 190, 0]], MUFFIN, ['1 slice wheat toast', [80, 4, 14, 1, 2, 2, 140, 0.2]], ['2 slices wheat toast', BREADS[0][1]]]), many('spread', 'Spread', [['Cream cheese, 2 tbsp', [100, 2, 1.6, 10, 0, 1, 90, 5.7]], ['Light cream cheese, 2 tbsp', [60, 2.4, 2.4, 4.6, 0, 1.6, 108, 2.7]], BUTTER, PB, JELLY, AVOCADO], ['Cream cheese, 2 tbsp'])] },
  { id: 'burger', name: 'Homemade Burger', aka: 'cheeseburger hamburger bbq', slots: [pick('patty', 'Patty', [['Beef 80/20, 4 oz', [230, 22, 0, 15, 0, 0, 75, 6]], ['Beef 90/10, 4 oz', [185, 22, 0, 10, 0, 0, 65, 4]], ['Two beef 80/20', [460, 44, 0, 30, 0, 0, 150, 12]], ['Turkey, 4 oz', [170, 22, 0, 9, 0, 0, 80, 2.5]], ['Veggie patty', [130, 11, 10, 5, 4, 1, 400, 0.6]]]), pick('bun', 'Bun', [BREADS[4], ['Brioche bun', [200, 6, 32, 5, 1, 7, 280, 2]], NONE('No bun')]), many('cheese', 'Cheese', CHEESES, ['American']), many('sauce', 'Sauce & extras', [...SAUCES, ...VEG, BACON], ['Ketchup, 1 tbsp'])] },
  { id: 'salad', name: 'Salad', aka: 'caesar chicken greens cobb', slots: [pick('protein', 'Protein', [['Grilled chicken, 4 oz', [187, 35, 0, 4, 0, 0, 84, 1.1]], ['Steak, 4 oz', [230, 34, 0, 10, 0, 0, 65, 3.8]], ['Salmon, 4 oz', [233, 25, 0, 14, 0, 0, 69, 2.6]], ['Crispy chicken, 4 oz', [290, 20, 16, 16, 1, 0, 600, 3]], ['2 boiled eggs', [155, 12.6, 1, 10.6, 0, 1, 124, 3.3]], NONE('No protein')]), pick('dress', 'Dressing, 2 tbsp', [['Ranch', RANCH[1]], ['Caesar', [160, 0.6, 1, 17, 0, 0.8, 360, 2.6]], ['Balsamic vinaigrette', [90, 0, 4, 8, 0, 3, 250, 1]], ['Italian', [70, 0, 4, 6, 0, 3, 290, 1]], ['Light dressing', [40, 0, 5, 2, 0, 3, 280, 0.3]], NONE('No dressing')]), many('top', 'Toppings', [['Greens & veggies', [40, 2, 8, 0.4, 3, 4, 40, 0]], ['Cheese, 1 oz', CHEESES[0][1]], ['Croutons', [60, 1.5, 9, 2, 0.7, 0.5, 140, 0.4]], AVOCADO, ['Bacon bits, 1 tbsp', [33, 2.5, 0.2, 2, 0, 0, 180, 0.6]], ['Nuts, 1 oz', [164, 6, 6, 14, 3.5, 1.2, 0, 1.1]]], ['Greens & veggies'])] },
  { id: 'shake', name: 'Protein Shake', aka: 'smoothie whey', slots: [pick('scoops', 'Protein powder', [['1 scoop', [120, 24, 3, 1.5, 0, 1, 130, 0.8]], ['2 scoops', [240, 48, 6, 3, 0, 2, 260, 1.6]], NONE('No powder')]), pick('liquid', 'Mixed with', [NONE('Water'), ['2% milk, 1 cup', [122, 8, 12, 4.8, 0, 12, 115, 3]], ['Whole milk, 1 cup', [149, 7.7, 12, 8, 0, 12, 105, 4.6]], ['Skim milk, 1 cup', [83, 8, 12, 0.2, 0, 12, 103, 0.1]], ['Almond milk, 1 cup', [30, 1, 1, 2.5, 0.5, 0, 170, 0.2]], ['Oat milk, 1 cup', [120, 3, 16, 5, 2, 7, 100, 0.5]]]), many('add', 'Add-ins', [BANANA, ['Berries, 1 cup', [70, 1, 17, 0.5, 5, 10, 1, 0]], PB, ['Oats, 1/2 cup', [150, 5, 27, 2.5, 4, 1, 0, 0.5]], ['Greek yogurt, 1/2 cup', [67, 11.5, 4, 0.4, 0, 3.5, 40, 0.1]], ['Spinach', [7, 0.9, 1, 0.1, 0.7, 0, 24, 0]]])] },
  { id: 'oats', name: 'Oatmeal or Yogurt Bowl', aka: 'parfait granola greek breakfast', slots: [pick('base', 'Base', [['Oatmeal, 1/2 cup dry', [150, 5, 27, 2.5, 4, 1, 0, 0.5]], ['Instant oatmeal, flavored packet', [160, 4, 32, 2, 3, 12, 210, 0.5]], ['Greek yogurt, 1 cup', [133, 23, 8, 0.7, 0, 7, 80, 0.3]], ['Flavored yogurt, 1 cup', [230, 10, 43, 2.5, 0, 40, 140, 1.6]]]), many('add', 'Add-ins', [BANANA, ['Berries, 1/2 cup', [35, 0.5, 8.5, 0.3, 2.5, 5, 1, 0]], ['Granola, 1/4 cup', [140, 4, 16, 7, 2.5, 6, 8, 1.2]], ['Honey, 1 tbsp', [64, 0, 17, 0, 0, 17, 1, 0]], PB, ['Protein powder, 1 scoop', [120, 24, 3, 1.5, 0, 1, 130, 0.8]], ['Milk 2%, 1/2 cup', [61, 4, 6, 2.4, 0, 6, 58, 1.5]]])] },
];

export const buildById = (id) => BUILDS.find((b) => b.id === id);

// Chosen labels per part; unknown or missing choices (after an app update) fall back to the default.
export function fillSel(b, sel = {}) {
  const has = (s, label) => s.opts.some((o) => o[0] === label);
  return Object.fromEntries(b.slots.map((s) => [s.k, s.many
    ? (Array.isArray(sel[s.k]) ? sel[s.k].filter((l) => has(s, l)) : [...s.def])
    : has(s, sel[s.k]) ? sel[s.k] : s.def]));
}

// The chosen parts added up, as a food you can log.
export function buildFood(b, sel) {
  const n = NKEYS.map(() => 0);
  const scale = {};
  for (const s of b.slots) if (s.scales) for (const k of s.scales) scale[k] = (scale[k] || 1) * s.opts.find((o) => o[0] === sel[s.k])[1];
  const parts = [];
  for (const s of b.slots) {
    if (s.scales) { if (sel[s.k] !== 'Regular' && sel.coffee !== 'No drink') parts.push(sel[s.k]); continue; }
    if ((s.k === 'milk' || s.k === 'sweet') && sel.coffee === 'No drink') continue; // no coffee: ignore its milk and sugar
    for (const o of s.opts) {
      if (!(s.many ? sel[s.k].includes(o[0]) : sel[s.k] === o[0])) continue;
      o[1].forEach((v, i) => { n[i] += v * (scale[s.k] || 1); });
      if (o[1] !== Z || ['Bowl', 'Iced', 'Hot'].includes(o[0])) parts.push(o[0]);
    }
  }
  return { name: b.name, brand: b.chain ? CHAINS[b.chain][0] : '', unit: parts.join(', ') || 'Nothing picked', grams: null, n: Object.fromEntries(NKEYS.map((k, i) => [k, Math.round(n[i] * 10) / 10])), src: 'build', build: { id: b.id, sel } };
}
