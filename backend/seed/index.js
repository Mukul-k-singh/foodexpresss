import { seedRegions } from "./regions.js";
import "dotenv/config";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import {
  connect,
  User,
  Partner,
  Restaurant,
  Food,
  Category,
  Order,
  Payment,
  Coupon,
  Address,
  Review,
  tx,
  steps,
  Assignment,
} from "../models/index.js";
import { expand } from "./expand.js";
const menus = [
  [
    "Mirchi House",
    "North Indian",
    2,
    "Butter Chicken*,Paneer Tikka,Chicken Korma*,Dal Makhani,Kadai Paneer,Malai Kofta,Chole Rice,Chicken Curry*,Palak Paneer,Paneer Lababdar",
    [2, 12, 15, 12, 12, 15, 15, 2, 12, 12],
  ],
  [
    "Dough & Basil",
    "Pizza",
    3,
    "Margherita,Corn Delight,Double Cheese,Chicken Supreme*,Garden Pizza,Chilli Paneer,Olive Trio,Pepperoni*,Tandoori Chicken*,Basil Bianca",
    [3, 11],
  ],
  [
    "Tiffin Junction",
    "South Indian",
    4,
    "Idli Sambar,Masala Dosa,Rava Idli,Podi Dosa,Medu Vada,Curd Rice,Mini Idli,Onion Uttapam,Ghee Roast,Filter Coffee",
    [4],
  ],
  [
    "Bun Bazaar",
    "Burgers",
    5,
    "Smoky Chicken*,Aloo Crunch,Double Lamb*,Paneer Stack,Classic Veg,Chicken Melt*,Cheese Burst,Bean Burger,Spicy Chicken*,Corn Patty",
    [5, 14],
  ],
  [
    "Wok Stories",
    "Asian",
    8,
    "Garlic Ramen,Chicken Noodles*,Soba Salad,Chilli Tofu,Thai Bowl,Green Salad,Teriyaki Chicken*,Hakka Noodles,Sesame Bowl,Chicken Rice*",
    [8, 8, 10, 9, 16, 10, 16, 8, 9, 16],
  ],
];
if (process.env.NODE_ENV !== "development" || !process.env.DEMO_PASSWORD)
  throw Error("Use development .env");
await connect();
const password = await bcrypt.hash(process.env.DEMO_PASSWORD, 12);
await tx(async () => {
  if (await User.exists({})) return;
  const people = {};
  for (const [role, n] of Object.entries({
    admin: 1,
    customer: 10,
    owner: 5,
    partner: 5,
  })) {
    people[role] = [];
    for (let i = 1; i <= n; i++) {
      const u = await User.create({
        role,
        name:
          [
            "Isha",
            "Aman",
            "Neha",
            "Dev",
            "Ravi",
            "Simran",
            "Maya",
            "Ira",
            "Tara",
            "Kabir",
          ][i - 1] +
          " · " +
          role,
        email: role + (role === "admin" ? "" : i) + "@demo.test",
        password,
        approval: "approved",
      });
      people[role].push(u.id);
      if (role === "customer")
        await Address.create({
          user: u.id,
          address: i + " Park View, Indiranagar, Bengaluru",
        });
      if (role === "partner")
        await Partner.create({ user: u.id, online: true, earnings: 78 });
    }
  }
  for (const [i, [name, cuisine, image, names, photos]] of menus.entries()) {
    const owner = people.owner[i],
      address = 22 + i + " Church Street, Bengaluru",
      cost = [240, 260, 110, 165, 195][i];
    const s = await Restaurant.create({
      owner,
      name,
      cuisine,
      address,
      image: "/photos/" + image + ".jpg",
      opens: "00:00",
      closes: "00:00",
      approval: "approved",
      rating: [4.5, 5, 4.5, 4, 4.5][i],
      cost,
    });
    let category;
    for (const [j, dish] of names.split(",").entries()) {
      if (j % 5 === 0)
        category = await Category.create({
          restaurant: s.id,
          name: j ? "House specials" : "Bestsellers",
        });
      const f = await Food.create({
        name: dish.replace("*", ""),
        restaurant: s.id,
        category: category.id,
        veg: !dish.includes("*"),
        price: cost + j * 10,
        image: "/photos/" + photos[j % photos.length] + ".jpg",
      });
      if (j > 1) continue;
      const user = people.customer[i * 2 + j],
        partner = people.partner[i],
        createdAt = new Date(Date.now() - (i * 2 + j + 1) * 86400000),
        tax = Math.round(f.price * 0.05);
      const o = await Order.create({
        user,
        restaurant: s.id,
        partner,
        assignment: "Completed",
        lines: [{ item: f.id, qty: 1, price: f.price, name: f.name }],
        status: "DELIVERED",
        history: steps.slice(0, 7).map((status, k) => ({
          status,
          by: k === 0 ? user : k <= 3 ? owner : partner,
          at: new Date(+createdAt + k * 300000),
        })),
        subtotal: f.price,
        tax,
        fee: 39,
        total: f.price + tax + 39,
        discount: 0,
        paid: true,
        method: "COD",
        address: i * 2 + j + 1 + " Park View, Indiranagar, Bengaluru",
        pickup: name + " · " + address,
        key: "demo" + j,
        createdAt,
      });
      await Assignment.create({ order: o.id, partner, status: "Completed" });
      await Payment.create({
        order: o.id,
        user,
        key: o.key,
        amount: o.total,
        status: "Paid",
        method: "COD",
        createdAt,
      });
      await Review.create({
        user,
        restaurant: s.id,
        order: o.id,
        rating: j ? Math.ceil(s.rating) : Math.floor(s.rating),
        message: j
          ? "Packed well and arrived hot."
          : "Loved the " + f.name + "!",
      });
    }
  }
  await Coupon.create({ code: "TASTE20", percent: 20 });
  await Coupon.create({ code: "FIRST10", percent: 10 });
});
await expand(menus);
await seedRegions(menus);
console.log("Demo data ready");
await mongoose.disconnect();
