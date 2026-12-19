// Crée les commerces de démonstration de la vidéo (Épicerie Bontemps, Fleuriste Pétale, Café Lucien, Boulangerie Foisonnée).
// Usage : SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/seed.mjs
// Mot de passe de tous les comptes démo : troc-demo-2026
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Définissez SUPABASE_URL (ou NEXT_PUBLIC_SUPABASE_URL) et SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
const sb = createClient(url, key, { auth: { persistSession: false } });
const PASSWORD = "troc-demo-2026";

const shops = [
  { email: "epicerie@troc.demo", name: "Épicerie Bontemps", emoji: "🫒", kind: "Épicerie", products: [
    ["🫒", "Huile d'olive AOP", "Alimentaire", 24, "bouteilles", "Pressée à froid, fournisseur local"],
    ["🍓", "Confiture artisanale", "Alimentaire", 40, "pots", "Fraise et abricot, petits producteurs"],
    ["🛍️", "Sacs kraft compostables", "Emballage", 300, "unités", "Format moyen, poignées plates"],
  ]},
  { email: "fleuriste@troc.demo", name: "Fleuriste Pétale", emoji: "🌸", kind: "Fleuriste", products: [
    ["💐", "Bouquets de saison", "Décoration", 15, "bouquets", "Fleurs fraîches renouvelées chaque semaine"],
    ["🏺", "Vases en grès", "Décoration", 10, "unités", "Fabrication artisanale, coloris terracotta"],
    ["🎀", "Rubans satin", "Fournitures", 50, "rouleaux", "Plusieurs coloris, 10m par rouleau"],
  ]},
  { email: "cafe@troc.demo", name: "Café Lucien", emoji: "☕", kind: "Café", products: [
    ["☕", "Grains de café torréfié", "Boissons", 30, "kg", "Torréfaction artisanale, mélange maison"],
    ["🥤", "Gobelets recyclables", "Emballage", 500, "unités", "Carton kraft, couvercles inclus"],
    ["🍯", "Sirops aromatisés", "Boissons", 18, "bouteilles", "Vanille, caramel, noisette"],
  ]},
  { email: "boulangerie@troc.demo", name: "Boulangerie Foisonnée", emoji: "🥐", kind: "Boulangerie", products: [
    ["🌾", "Farine de meule bio", "Alimentaire", 60, "kg", "Blé ancien, moulin local"],
    ["📦", "Boîtes pâtisserie", "Emballage", 200, "unités", "Format carré, fenêtre kraft"],
    ["🍞", "Levain mère", "Alimentaire", 5, "kg", "Entretenu quotidiennement"],
  ]},
];

const ids = {};
const { data: list } = await sb.auth.admin.listUsers({ perPage: 1000 });
for (const s of shops) {
  let user = list?.users.find((u) => u.email === s.email);
  if (!user) {
    const { data, error } = await sb.auth.admin.createUser({
      email: s.email, password: PASSWORD, email_confirm: true,
      user_metadata: { business_name: s.name, emoji: s.emoji, kind: s.kind },
    });
    if (error) throw error;
    user = data.user;
  }
  ids[s.email] = user.id;
  await sb.from("businesses").upsert({ id: user.id, name: s.name, emoji: s.emoji, kind: s.kind });
  const { count } = await sb.from("products").select("id", { count: "exact", head: true }).eq("business_id", user.id);
  if (!count) {
    const rows = s.products.map(([emoji, name, category, quantity, unit, description]) => ({ business_id: user.id, emoji, name, category, quantity, unit, description }));
    const { error } = await sb.from("products").insert(rows);
    if (error) throw error;
  }
  console.log(`✓ ${s.name} (${s.email})`);
}

// Deux propositions de départ, comme dans la vidéo.
const { count: exCount } = await sb.from("exchanges").select("id", { count: "exact", head: true });
if (!exCount) {
  const prod = async (email, name) =>
    (await sb.from("products").select("*").eq("business_id", ids[email]).eq("name", name).single()).data;
  const mk = async (fromEmail, offerName, offerQty, toEmail, reqName, reqQty, message) => {
    const o = await prod(fromEmail, offerName), r = await prod(toEmail, reqName);
    await sb.from("exchanges").insert({
      proposer_id: ids[fromEmail], receiver_id: ids[toEmail],
      offered_product_id: o.id, offered_qty: offerQty, offered_name: o.name, offered_emoji: o.emoji, offered_unit: o.unit,
      requested_product_id: r.id, requested_qty: reqQty, requested_name: r.name, requested_emoji: r.emoji, requested_unit: r.unit,
      message,
    });
  };
  await mk("cafe@troc.demo", "Sirops aromatisés", 2, "epicerie@troc.demo", "Huile d'olive AOP", 3, "On teste un échange pour notre carte d'automne ?");
  await mk("epicerie@troc.demo", "Sacs kraft compostables", 50, "boulangerie@troc.demo", "Boîtes pâtisserie", 50, "On a un surplus de sacs, ça vous dépanne ?");
  console.log("✓ 2 propositions d'échange créées");
}
console.log(`\nComptes démo prêts. Mot de passe : ${PASSWORD}`);
