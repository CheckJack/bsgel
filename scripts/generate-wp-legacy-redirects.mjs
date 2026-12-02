/**
 * Rebuild lib/seo/wp-legacy-redirects.json from a GSC "Not found" CSV
 * and live Product.slug rows.
 *
 * Usage:
 *   node scripts/generate-wp-legacy-redirects.mjs [path/to/gsc-404.csv]
 *
 * CSV columns: URL, Último rastreado (or any header; first column = URL)
 */
import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const csvPath = process.argv[2] || path.join("/tmp/gsc-404.csv");
const outPath = path.join(root, "lib/seo/wp-legacy-redirects.json");

function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseCsvUrls(file) {
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split(/\r?\n/).filter(Boolean);
  const urls = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    const url = line.split(",")[0].trim();
    if (url.startsWith("http")) {
      try {
        urls.push(new URL(url).pathname);
      } catch {
        /* skip */
      }
    }
  }
  return urls;
}

const PREFIXES = [
  "verniz-gel-evo-",
  "verniz-gel-",
  "gemini-verniz-no-",
  "gemini-verniz-",
  "gemini-",
  "gel-bio-",
  "bio-bottle-colour-",
  "bio-bottle-",
  "ethos-",
  "evo-gel-",
  "evo-",
  "no-",
];
const SIZE_RE = /-(?:\d+ml|\d+-5g.*|\d+grs?|\d+g)$/;

function variants(wp) {
  wp = slugify(wp);
  const out = [wp];
  for (const pref of PREFIXES) {
    if (wp.startsWith(pref)) {
      out.push(wp.slice(pref.length));
      if (pref === "no-") out.push("no-" + wp.slice(pref.length));
    }
  }
  for (const v of [...out]) {
    out.push(v.replace(SIZE_RE, ""));
    out.push(v.replace(/-pack-\d+.*$/, ""));
    out.push(v.replace(/-14ml$/, ""));
    out.push(v.replace(/-12ml$/, ""));
    out.push(v.replace(/-4-5g.*$/, ""));
    out.push(v.replace(/-45-grs$/, ""));
  }
  const m = wp.match(/^(?:verniz-)?(?:no-)?(\d{2,4})-(.+)$/);
  if (m) {
    const [, num, rest] = m;
    out.push(
      `no-${num}-${rest}`,
      `verniz-no-${num}-${rest}`,
      `gemini-verniz-no-${num}-${rest}`,
      rest,
      `${num}-${rest}`
    );
  }
  const seen = new Set();
  const res = [];
  for (let x of out) {
    x = x.replace(/^-+|-+$/g, "");
    if (x && !seen.has(x)) {
      seen.add(x);
      res.push(x);
    }
  }
  return res;
}

const STATIC = [
  ["/categoria-produto/cores", "/colours"],
  ["/categoria-produto/cores/tons-rosas", "/colours/pinks-purples"],
  ["/categoria-produto/cores/tons-corais-laranjas-e-amarelos", "/colours/oranges-yellows"],
  ["/categoria-produto/cores/tons-cinzentos-a-pretos", "/colours"],
  ["/categoria-produto/cores/tons-azuis-a-esverdeados-verde", "/colours/blues-greens"],
  ["/categoria-produto/cores/tons-brancos-nudes-e-pasteis", "/colours/whites-nudes"],
  [
    "/categoria-produto/cores/tons-bling-brilhos-glitters-glitters-purpurinas-nacarados",
    "/colours/brights",
  ],
  ["/categoria-produto/cores/hema-free", "/colours"],
  ["/categoria-produto/hema-free", "/colours"],
  ["/categoria-produto/bio-gel", "/bio-gel"],
  ["/categoria-produto/gel-bio", "/bio-gel"],
  ["/categoria-produto/verniz-gel", "/colours"],
  ["/categoria-produto/verniz-classico-gemini", "/gemini"],
  ["/categoria-produto/gemini", "/gemini"],
  ["/categoria-produto/cuidado-das-unhas", "/natural-nail-treatments"],
  ["/categoria-produto/spa-produtos", "/spa"],
  ["/categoria-produto/promocoes", "/promocoes"],
  ["/categoria-produto/solucoes", "/products"],
  ["/categoria-produto/novos-produtos", "/products"],
  ["/categoria-produto/publicidade", "/products"],
  ["/categoria-produto/acessorios-nail-art", "/nail-art"],
  ["/categoria-produto/formacao-com-kit", "/kits-treino"],
  ["/categoria-produto/cursos", "/kits-treino"],
  ["/categoria-produto", "/products"],
  ["/contactos", "/contact"],
  ["/sobre-a-bio-sculpture", "/about"],
  ["/perguntas-frequentes", "/contact"],
  ["/colecao-ethos", "/ethos"],
  ["/colecao-nail-treatments", "/natural-nail-treatments"],
  ["/gel-bio", "/bio-gel"],
  ["/gel-evo", "/evo"],
  ["/verniz-gel-evo", "/evo"],
  ["/verniz-gel-bio-bottle", "/colours"],
  ["/categorias", "/products"],
  ["/produtos/cuidados-das-unhas", "/natural-nail-treatments"],
  ["/curso-de-iniciacao-bio", "/kits-treino"],
  ["/curso-profissional-bio", "/kits-treino"],
  ["/formacao-bs", "/kits-treino"],
  ["/formacao-para-iniciantes", "/kits-treino"],
  ["/kit-experiencia-2", "/kits-treino"],
  ["/colour-builder-gels", "/builders"],
  ["/conditioning-gel", "/bio-gel"],
  ["/apex-gel", "/bio-gel"],
  ["/african-sunset", "/colours"],
  ["/timeless-elegance", "/colours"],
  ["/tips-de-cobertura-total", "/tips"],
  ["/e-file-whisper", "/eletronicos"],
  ["/flash", "/products"],
  ["/cloudcha", "/"],
  ["/moody-jewels", "/colours"],
  ["/evo-80base-build", "/evo"],
  ["/profissionalismo-e-seguranca", "/blog/seguanca-e-profissionalismo"],
  [
    "/importancia-de-utilizar-oleos-nas-cuticulas-e-unhas",
    "/blog/import-ncia-de-utilizar-leos-nas-cut-culas-e-unhas",
  ],
  ["/covid-o-que-trouxe-para-as-nossas-unhas", "/blog"],
  [
    "/vitaminas-para-as-unhas-crescerem-saudaveis",
    "/blog/vitaminas-a-solucao-bio-sculpture-para-nutrio-direta",
  ],
  ["/category/cuidados-das-unhas", "/blog"],
];

const db = new PrismaClient();

const products = await db.product.findMany({
  where: { hidden: false },
  select: { slug: true, name: true },
});
await db.$disconnect();

const slugByExact = new Map();
const byNameSlug = new Map();
const byTokens = [];
for (const p of products) {
  const s = (p.slug || "").trim();
  if (!s) continue;
  slugByExact.set(s.toLowerCase(), s);
  const ns = slugify(p.name || "");
  if (ns && !byNameSlug.has(ns)) byNameSlug.set(ns, s);
  const ns2 = slugify(String(p.name || "").replace(/\([^)]*\)/g, ""));
  if (ns2 && !byNameSlug.has(ns2)) byNameSlug.set(ns2, s);
  byTokens.push([new Set(s.toLowerCase().split("-")), s]);
}

function matchProduct(wpSlug) {
  for (const v of variants(wpSlug)) {
    if (slugByExact.has(v)) return slugByExact.get(v);
    if (byNameSlug.has(v)) return byNameSlug.get(v);
  }
  const wpToks = new Set(slugify(wpSlug).split("-"));
  const noise = new Set([
    "verniz",
    "gel",
    "evo",
    "gemini",
    "bio",
    "bottle",
    "colour",
    "ml",
    "grs",
    "g",
    "pack",
    "unid",
    "ethos",
    "no",
    "de",
    "da",
    "do",
  ]);
  const wpCore = new Set([...wpToks].filter((t) => !noise.has(t)));
  const nums = new Set([...wpToks].filter((t) => /^\d{2,}$/.test(t)));
  let best = null;
  let bestScore = 0;
  for (const [toks, s] of byTokens) {
    const core = new Set([...toks].filter((t) => !noise.has(t)));
    if (!wpCore.size || !core.size) continue;
    if (nums.size && ![...nums].some((n) => toks.has(n))) continue;
    let inter = 0;
    for (const t of wpCore) if (core.has(t)) inter++;
    const score = inter / Math.max(wpCore.size, core.size);
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return bestScore >= 0.75 ? best : null;
}

if (!fs.existsSync(csvPath)) {
  console.error("CSV not found:", csvPath);
  process.exit(1);
}

const gsc = parseCsvUrls(csvPath);
const prodMap = new Map();
for (const pathname of gsc) {
  if (!pathname.startsWith("/produto/")) continue;
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length < 2) continue;
  const wp = parts[1];
  const source = `/produto/${wp}`;
  if (prodMap.has(source)) continue;
  const dest = matchProduct(wp);
  if (dest) prodMap.set(source, `/products/${dest}`);
}

const entries = [];
const seen = new Set();
function add(source, destination) {
  if (source === destination || seen.has(source)) return;
  seen.add(source);
  entries.push({ source, destination, permanent: true });
}

for (const [src, dst] of [...prodMap.entries()].sort((a, b) =>
  a[0].localeCompare(b[0])
)) {
  add(src, dst);
}
for (const [src, dst] of STATIC) add(src, dst);
for (const [src, dst] of STATIC) add(`${src}/:path*`, dst);

add("/produto-etiqueta", "/products");
add("/produto-etiqueta/:path*", "/products");
add("/produto", "/products");
// Preserve WP slug in the path so Google lands on the PDP, not the listing.
add("/produto/:path*", "/products/:path*");
add("/wp-content/:path*", "/");
add("/wp-admin/:path*", "/");
add("/wp-login.php", "/");
add("/amp", "/");
add("/amp/:path*", "/");
add("/course/:path*", "/kits-treino");
add("/courses/:path*", "/kits-treino");
add("/lesson/:path*", "/kits-treino");

fs.writeFileSync(outPath, JSON.stringify(entries, null, 2) + "\n");
console.log(
  `Wrote ${entries.length} redirects (${prodMap.size} product-specific) → ${outPath}`
);
