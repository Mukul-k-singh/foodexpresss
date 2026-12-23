import {
  Restaurant,
  Food,
  Category,
  User,
  Address,
  tx,
} from "../models/index.js";
const regions = [
  ["Sector 62 Rasoi", "Sector 62, Noida", 28.627, 77.372, 1, 12],
  ["Atta Market Slice", "Sector 18, Noida", 28.5706, 77.3218, 2, 11],
  ["Indirapuram Tiffins", "Indirapuram, Ghaziabad", 28.641, 77.371, 3, 12],
  ["Raj Nagar Buns", "Raj Nagar, Ghaziabad", 28.685, 77.442, 4, 13],
  ["Yamuna Wok", "Mayur Vihar, Delhi", 28.607, 77.296, 5, 13],
  [
    "Dilli Spice Courtyard",
    "Connaught Place, New Delhi",
    28.631,
    77.217,
    1,
    14,
  ],
  ["Pari Chowk Pizzeria", "Pari Chowk, Greater Noida", 28.466, 77.511, 2, 12],
  ["Cyber City Grill", "DLF Phase 2, Gurugram", 28.494, 77.089, 4, 12],
];
export async function seedRegions(menus) {
  await tx(async () => {
    for (let i = 0; i < menus.length; i++) {
      const owner = await User.findOne({
        email: "owner" + (i + 1) + "@demo.test",
        role: "owner",
      });
      if (!owner) continue;
      const source = await Restaurant.findOne({
        owner: owner.id,
        name: menus[i][0],
      });
      if (!source) continue;
      await Restaurant.updateOne(
        { _id: source.id, geo: { $exists: false } },
        {
          $set: {
            geo: {
              type: "Point",
              coordinates: [77.605 + i * 0.002, 12.975 + i * 0.001],
            },
            radiusKm: 12,
            demo: true,
          },
        },
      );
      for (const [name, address, lat, lng, n, radiusKm] of regions) {
        if (n !== i + 1 || (await Restaurant.exists({ name }))) continue;
        const shop = await Restaurant.create({
          owner: owner.id,
          name,
          address,
          geo: { type: "Point", coordinates: [lng, lat] },
          radiusKm,
          cost: source.cost,
          cuisine: source.cuisine,
          image: source.image,
          opens: "00:00",
          closes: "00:00",
          approval: "approved",
          demo: true,
        });
        const categories = new Map();
        for (const f of await Food.find({
          restaurant: source.id,
          foodGroup: { $exists: true },
        }).lean()) {
          if (!categories.has(f.foodGroup))
            categories.set(
              f.foodGroup,
              (
                await Category.create({
                  restaurant: shop.id,
                  name: f.foodGroup,
                })
              ).id,
            );
          const {
            name,
            image,
            price,
            description,
            veg,
            foodGroup,
            originalPrice,
            tile,
            minutes,
          } = f;
          await Food.create({
            restaurant: shop.id,
            category: categories.get(foodGroup),
            name,
            image,
            price,
            description,
            veg,
            foodGroup,
            originalPrice,
            tile,
            minutes,
          });
        }
      }
    }
    // Only enrich exact original fictional address records. Never select a default.
    for (let i = 1; i <= 10; i++) {
      const customer = await User.findOne({
        email: "customer" + i + "@demo.test",
        role: "customer",
      });
      if (customer)
        await Address.updateOne(
          {
            user: customer.id,
            address: i + " Park View, Indiranagar, Bengaluru",
            lat: { $exists: false },
          },
          {
            $set: {
              fullName: customer.name,
              mobile: "9000000000",
              house: String(i),
              street: "Park View",
              locality: "Indiranagar",
              city: "Bengaluru",
              state: "Karnataka",
              pin: "560038",
              lat: 12.9784,
              lng: 77.64,
              addressType: "Home",
              demo: true,
            },
          },
        );
    }
  });
  console.log(
    "Total restaurants",
    await Restaurant.countDocuments(),
    "foods",
    await Food.countDocuments(),
  );
}
