import {
  Category,
  Food,
  Restaurant,
  User,
  Order,
  tx,
} from "../models/index.js";

// Restaurant number, collection, then dish | rupees | local image | description.
// A trailing * marks a non-vegetarian dish. Assets 20–28 are the menu photo sheet.
const additions = [
  [
    1,
    "Biryani",
    `Chicken Biryani*|259|20|Dum-cooked chicken, saffron basmati, fried onions and mint raita.
Paneer Dum Biryani|229|20|Clay-pot basmati layered with paneer, mint and caramelised onion.
Mutton Biryani*|349|20|Slow-braised mutton with fragrant rice and mirchi salan.
Egg Biryani*|199|20|Masala eggs tucked into spiced rice with cooling curd.
Vegetable Tehri|159|20|Turmeric rice cooked with potatoes, green peas and whole spices.`,
  ],
  [
    1,
    "North Indian",
    `Paneer Butter Masala|239|12|Soft paneer in a silky tomato gravy finished with kasuri methi.
Chole Bhature|149|6|Tangy Punjabi chickpeas, two puffed bhature and pickled onion.
Rajma Chawal|139|15|Red kidney beans simmered in a homestyle masala over steamed rice.`,
  ],
  [
    1,
    "Thali",
    `Punjabi Thali|269|21|Dal makhani, shahi paneer, jeera rice, rotis and a sweet.
Mini Lunch Thali|149|21|Dal, seasonal sabzi, rice, two rotis and pickle.
Chicken Thali*|299|21|Chicken curry with dal, basmati, two rotis and salad.`,
  ],
  [
    2,
    "Pizza",
    `Margherita Pizza|199|3|A personal thin crust with tomato passata, mozzarella and fresh basil.
Mushroom Truffle Pizza|319|11|Roasted mushrooms, garlic, mozzarella and a drizzle of truffle oil.
Smoked Paprika Pizza|289|11|Fire-roasted peppers and sweet corn with smoked paprika.`,
  ],
  [
    2,
    "Desserts",
    `Chocolate Brownie|119|24|A fudgy dark chocolate square with a crackly crust, baked without eggs.
Walnut Brownie|139|24|Eggless cocoa brownie studded with toasted walnuts.
Hazelnut Chocolate Slice|159|24|Eggless chocolate sponge with roasted hazelnut ganache.`,
  ],
  [
    3,
    "South Indian",
    `Mysore Masala Dosa|139|26|A crisp rice crêpe spread with red chutney and filled with potato.
Set Dosa|109|26|Three soft dosas with coconut chutney and vegetable saagu.`,
  ],
  [
    3,
    "Street Food",
    `Pani Puri|69|27|Six crisp shells with potato, tamarind and chilled mint water.
Dahi Puri|89|27|Crunchy puris filled with curd, chutneys, potato and fine sev.
Samosa Chaat|99|6|Crushed potato samosa topped with chana, yogurt and coriander.
Bhel Puri|79|27|Puffed rice tossed with cucumber, onion, lime and tamarind.`,
  ],
  [
    3,
    "Desserts",
    `Gulab Jamun|79|23|Two soft khoya dumplings soaked in cardamom syrup.
Kala Jamun|89|23|Deep caramelised milk dumplings with a pistachio garnish.
Mini Jamun Bowl|99|23|Bite-sized milk sweets in a warm rose syrup.`,
  ],
  [
    3,
    "Beverages",
    `Mango Lassi|99|25|Thick chilled yogurt blended with Alphonso mango pulp.
Kesar Badam Lassi|119|25|Sweet yogurt with saffron strands and crushed almonds.
Mango Shake|109|25|Ripe mango blended with chilled milk and a touch of vanilla.`,
  ],
  [
    4,
    "Burgers",
    `Aloo Tikki Burger|99|5|Golden potato patty, crunchy onion and mint mayo in a toasted bun.
Paneer Crunch Burger|169|14|Crumbed paneer, shredded cabbage and a smoky chilli sauce.`,
  ],
  [
    4,
    "Rolls and Wraps",
    `Paneer Kathi Roll|149|22|Charred paneer and pickled onions rolled in a flaky paratha.
Chicken Tikka Wrap*|179|22|Tandoori chicken, lettuce and mint yogurt in a toasted wrap.
Aloo Masala Roll|109|22|Spiced potato, cabbage and green chutney in a warm roti.
Egg Kathi Roll*|119|22|A masala omelette with lime, chilli and onion in a paratha.`,
  ],
  [
    5,
    "Chinese",
    `Veg Hakka Noodles|149|28|Wok-tossed noodles with crunchy cabbage, carrot and spring onion.
Schezwan Noodles|169|28|Red chilli and garlic noodles with peppers and scallions.
Chicken Chow Mein*|199|28|Sliced chicken, noodles and capsicum tossed with light soy.`,
  ],
  [
    5,
    "Healthy Food",
    `Quinoa Power Bowl|199|9|Herbed quinoa with roasted vegetables, chickpeas and lemon dressing.
Garden Chickpea Salad|149|10|Cucumber, tomato and chickpeas with a fresh coriander vinaigrette.
Grilled Chicken Bowl*|229|16|Pepper grilled chicken, steamed rice and seasonal greens.`,
  ],
];
const collections = [
  "North Indian",
  "Pizza",
  "South Indian",
  "Burgers",
  "Chinese",
];
const notes = [
  "Tomato butter gravy with fenugreek|Tandoor-charred cubes with mint chutney|Slow-cooked in cashew and onion gravy|Black lentils simmered overnight with cream|Pepper and coriander masala with capsicum|Soft dumplings in a rich nut gravy|Chickpeas over fragrant steamed rice|Homestyle onion gravy with warming spices|Fresh spinach purée tempered with garlic|Crumbled paneer in a bright tomato gravy",
  "Mozzarella and basil on a classic hand-stretched base|Sweet corn with melted cheese and oregano|Mozzarella and cheddar on tomato sauce|Roasted chicken, capsicum and red onion|Bell peppers, tomato and garden herbs|Spicy paneer cubes with chilli flakes|Green and black olives with basil|Smoked pepperoni with melted mozzarella|Tandoori-spiced chicken with onion|Fresh basil and garlic on a creamy white base",
  "Steamed rice cakes in lentil stew|Crisp golden crêpe filled with potato masala|Semolina cakes with mustard seeds and cashews|Roasted lentil spice powder and ghee|Crisp lentil fritters with coconut chutney|Tempered yogurt rice with curry leaves|Bite-sized idlis with hot sambar|Rice pancake with onion and green chilli|A crisp dosa brushed with fragrant ghee|Slow-dripped chicory coffee with hot milk",
  "Grilled chicken with smoked chilli mayo|Crispy potato patty with shredded lettuce|Two lamb patties with caramelised onion|Grilled paneer and tangy slaw|Mixed vegetable patty with tomato relish|Seasoned chicken and melted cheddar|Molten cheese centre in a crunchy veg patty|Black bean patty with jalapeño relish|Fiery chicken with cooling coleslaw|Sweet corn and potato with pepper mayo",
  "Garlic broth, wheat noodles and scallions|Wok-seared chicken, greens and noodles|Buckwheat noodles with sesame dressing|Crispy tofu in chilli garlic sauce|Coconut curry with vegetables and rice|Leafy greens with lime dressing|Glazed chicken with rice and sesame|Thin noodles tossed with crunchy vegetables|Roasted vegetables with toasted sesame dressing|Ginger chicken and fragrant rice",
];
const photoGroups = [
  [
    30,
    [
      "Vegetable Tehri",
      "Paneer Dum Biryani",
      "Egg Biryani",
      "Chole Rice",
      "Curd Rice",
    ],
  ],
  [
    31,
    [
      "Aloo Tikki Burger",
      "Paneer Crunch Burger",
      "Aloo Crunch",
      "Paneer Stack",
      "Classic Veg",
      "Cheese Burst",
      "Bean Burger",
      "Corn Patty",
    ],
  ],
  [32, ["Filter Coffee"]],
  [33, ["Chole Bhature"]],
  [34, ["Idli Sambar", "Rava Idli", "Mini Idli"]],
  [35, ["Medu Vada"]],
  [36, ["Hazelnut Chocolate Slice"]],
  [37, ["Samosa Chaat"]],
  [38, ["Palak Paneer"]],
  [26, ["Ghee Roast", "Podi Dosa", "Onion Uttapam"]],
  [28, ["Hakka Noodles"]],
];
export async function expand(menus) {
  await tx(async () => {
    for (const [i, [name, , , names]] of menus.entries()) {
      const owner = await User.findOne({
        email: "owner" + (i + 1) + "@demo.test",
        role: "owner",
      });
      const shop =
        owner && (await Restaurant.findOne({ name, owner: owner.id }));
      if (!shop) continue;
      const restaurant = shop._id;
      for (const [j, label] of names.split(",").entries()) {
        const dish = label.replace("*", "");
        await Food.updateOne(
          { restaurant, name: dish, description: { $exists: false } },
          {
            $set: {
              description: notes[i].split("|")[j] + ".",
              foodGroup:
                dish === "Filter Coffee" ? "Beverages" : collections[i],
              minutes: 20 + i * 3 + (j % 4),
              ...(dish === "Masala Dosa" ? { tile: 26 } : {}),
            },
          },
        );
      }
      for (const [n, group, rows] of additions) {
        if (n !== i + 1) continue;
        const category = await Category.findOneAndUpdate(
          { restaurant, name: group },
          { $setOnInsert: { restaurant, name: group } },
          { upsert: true, new: true, timestamps: false },
        );
        for (const [j, row] of rows.split("\n").entries()) {
          const [label, cost, asset, description] = row.split("|"),
            name = label.replace("*", ""),
            price = Number(cost),
            image = Number(asset);
          if (await Food.exists({ restaurant, name })) continue;
          await Food.create({
            restaurant,
            category: category.id,
            name,
            price,
            description,
            veg: !label.endsWith("*"),
            foodGroup: group,
            minutes: 20 + i * 3 + j,
            image:
              image >= 20 ? "/photos/atlas.jpg" : "/photos/" + image + ".jpg",
            tile: image >= 20 ? image : undefined,
            originalPrice: j === 0 ? price + 40 : undefined,
          });
        }
      }
      for (const [tile, names] of photoGroups) {
        const image =
          tile >= 30 ? "/photos/vegetarian.jpg" : "/photos/atlas.jpg";
        await Food.updateMany(
          {
            restaurant,
            name: { $in: names },
            image: /^\/photos\//,
            tile: { $ne: tile },
          },
          { $set: { tile, image } },
        );
      }
    }
  });
  for (const m of [User, Order, Restaurant, Food])
    console.log(m.modelName, await m.countDocuments());
}
