"""Display fill colors by crop name, for the layout and calendar.

Each is the color most people picture for the plant: the fruit or root where that is the best known
part (Tomato is red, Carrot is orange), the leaf for greens, the flower for ornamentals. Varieties
inherit it and override it when the store gives them a color of their own. Hex values are Radix 9 steps.
"""
RED, TOMATO, ORANGE, AMBER, YELLOW, LIME = '#E5484D', '#E54D2E', '#F76B15', '#FFC53D', '#FFE629', '#BDEE63'
GRASS, GREEN, TEAL, MINT, SKY, BLUE = '#46A758', '#30A46C', '#12A594', '#86EAD4', '#7CE2FE', '#0090FF'
VIOLET, PURPLE, PLUM, PINK, CRIMSON = '#6E56CF', '#8E4EC6', '#AB4ABA', '#D6409F', '#E93D82'
BROWN, BRONZE, GOLD, SAND, GRAY, WHITE = '#AD7F58', '#A18072', '#978365', '#A2A2A2', '#8D8D8D', '#F2F2F2'
OLIVE, SAGE = '#898E87', '#868E8B'
D = {
    # Vegetables
    'Amaranth': CRIMSON, 'Artichoke': '#7A9E5A', 'Arugula': GRASS, 'Asparagus': GREEN, 'Beet': '#B0285A',
    'Bean': GRASS, 'Broccoli': GREEN, 'Broccoli Raab': GREEN, 'Brussels Sprouts': GRASS, 'Cabbage': '#7FB36B',
    'Carrot': ORANGE, 'Cauliflower': '#E8E2C8', 'Celery': LIME, 'Corn': AMBER, 'Corn Salad': GRASS,
    'Cucumber': GREEN, 'Eggplant': PURPLE, 'Endive': LIME, 'Fennel': '#A8C97F', 'Gai Lan': GREEN,
    'Garlic': '#E8DCC0', 'Kale': '#3D7F5A', 'Kohlrabi': '#A8C97F', 'Leek': '#7FB36B', 'Lettuce': LIME,
    'Melon': '#F2B04D', 'Mesclun': LIME, 'Mustard Greens': GRASS, 'New Zealand Spinach': GRASS, 'Okra': GREEN,
    'Onion': '#E0B24D', 'Pac Choi': GRASS, 'Parsnip': '#E8DCC0', 'Pea': LIME, 'Pepper': RED,
    'Potato': BROWN, 'Squash': AMBER, 'Radish': CRIMSON, 'Rhubarb': '#C8324A', 'Rutabaga': '#C9A8D0',
    'Sesame': '#E8DCC0', 'Spinach': '#2E8B57', 'Swiss Chard': '#C8324A', 'Tomatillo': LIME, 'Tomato': RED,
    'Turnip': '#C9A8D0', 'Frizzy Joe': LIME, 'Frizzy Lizzy': LIME, 'Garden Huckleberry': '#3C3C6E',
    'Red Tah Tsai': '#8C4A5A', 'Sai Sai Purple': PURPLE, 'Thriller F1': GREEN,
    'Zucchini': GREEN, 'Pumpkin': ORANGE, 'Pole Bean': GRASS, 'Bush Bean': GRASS, 'Runner Bean': RED,
    'Drying Bean': BROWN,
    # Herbs
    'Basil': '#2E8B57', 'Bergamot': PINK, 'Borage': BLUE, 'Caraway': '#C9B27D', 'Catnip': '#8FB38F',
    'Chamomile': WHITE, 'Chervil': '#8FBF7F', 'Chives': GREEN, 'Cilantro': GRASS, 'Cumin': '#C9B27D',
    'Dill': '#A8C97F', 'Fenugreek': '#A8C97F', 'Lavender': PURPLE, 'Lemon Balm': LIME, 'Lemongrass': '#A8C97F',
    'Liquorice': '#6B4E3D', 'Lovage': GREEN, 'Marjoram': '#8FB38F', 'Mexican Tarragon': YELLOW,
    'Mint': '#3DAA6D', 'Oregano': '#6FA070', 'Parsley': GREEN, 'Rosemary': '#5E8C7B', 'Sage': '#8FA89A',
    'Savory': '#6FA070', 'Shiso': PLUM, 'Stevia': '#8FBF7F', 'Stinging Nettle': '#3D7F5A', 'Thyme': '#6F9A7B',
    'Sweet Thai Basil Organic': '#2E8B57',
    # Fruit
    'Goji Berry': RED, 'Strawberry': RED,
    # Cover crops
    'Alsike Clover': PINK, 'Barley': '#C9B27D', 'Buckwheat': WHITE, 'Crimson Clover': CRIMSON, 'Fall Rye': '#C9B27D',
    'Fava Bean': '#5E8C7B', 'Hairy Vetch': PURPLE, 'Ladino Clover': GRASS, 'Oats': '#C9B27D',
    'Perennial Ryegrass': GRASS, 'Sweet Alyssum': WHITE, 'White Dutch Clover': GRASS, 'Winter Field Pea': '#5E8C7B',
    'Winter Wheat': '#C9B27D', 'Fall Soil Builder Blend': OLIVE,
    # Flowers
    'Agastache': PURPLE, 'Alyssum': WHITE, 'Aurinia': YELLOW, 'Blue-Eyed Grass': BLUE, 'Bunny Tail Grass': '#E8DCC0',
    'Calendula': ORANGE, 'California Poppy': ORANGE, 'Catmint': VIOLET, 'Celosia': CRIMSON, 'Cerinthe': '#4F5BA8',
    'China Aster': PURPLE, 'Clarkia': PINK, 'Cleome': PINK, 'Collinsia': PURPLE, 'Columbine': VIOLET,
    'Coreopsis': YELLOW, 'Cornflower': BLUE, 'Cosmos': PINK, 'Cynoglossum': BLUE, 'Daisy': WHITE,
    'Delphinium': BLUE, 'Dianthus': PINK, 'Didiscus': SKY, 'Echinacea': PLUM, 'Eryngium': '#4F6BA8',
    'Eucalyptus': '#6F9A9A', 'Evening Primrose': YELLOW, 'Flax': BLUE, 'Foxglove': PLUM, 'Gaillardia': ORANGE,
    'Gilia': BLUE, 'Gomphrena': PURPLE, 'Gypsophila': WHITE, 'Helenium': AMBER, 'Hollyhock': PINK,
    'Iberis': WHITE, 'Lavatera': PINK, 'Lobelia': BLUE, 'Lunaria': PURPLE, 'Lupin': VIOLET,
    'Marigold': ORANGE, 'Milkweed': PINK, 'Morning Glory': BLUE, 'Nasturtium': ORANGE,
    'Native Wildflower Seed Bomb': AMBER, 'Nemophila': SKY, 'Nicotiana': WHITE, 'Nigella': SKY,
    'Ornamental Millet': PURPLE, 'Pampas Grass': '#E8DCC0', 'Phacelia': VIOLET, 'Phlox': PINK, 'Poppy': RED,
    'Prunella': PURPLE, 'Ruby Grass': CRIMSON, 'Rudbeckia': AMBER, 'Salvia': BLUE, 'Scabiosa': VIOLET,
    'Sheep Fescue': '#8FA89A', 'Snapdragon': PINK, 'Soapwort': PINK, 'Statice': PURPLE, 'Stock': PINK,
    'Strawflower': AMBER, 'Sunflower': YELLOW, 'Sweet Pea': PINK, 'Tithonia': ORANGE, 'Viola': PURPLE,
    'Wildflower Blend': AMBER, 'Yarrow': '#E8DC8C', 'Zinnia': CRIMSON,
    'Dreams Appleblossom Pelleted': PINK, 'Dreams Waterfall Mixture Pelleted': PINK, 'Green Tails': LIME,
    'Hot Biscuits': AMBER, 'Love-Lies-Bleeding': CRIMSON, 'Pierrot Red': RED, 'Pink Dandelion': PINK,
    'Pumpkin on a Stick': ORANGE, 'Purple Kisses': PURPLE, 'Sparkle White': WHITE, 'Flower Bulb': PINK,
}
