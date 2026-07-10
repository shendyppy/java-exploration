/**
 * Pemetaan nama pocket → ikon Material Symbols Rounded.
 *
 * KENAPA: di awal semua pocket memakai ikon `savings` (celengan babi) walau
 * tujuannya beda-beda (Liburan, Beli Monitor, Darurat, ...). Ikon yang relevan
 * dengan kata kunci nama pocket bikin kartu lebih "scannable" dan personal.
 *
 * CARA KERJA: cocokkan substring (lowercase) nama pocket ke aturan pertama yang
 * kena, urutan aturan penting (aturan lebih spesifik didahulukan). Fallback
 * tetap `savings` agar pocket bernama unik (mis. "Dana A") tetap dapat ikon.
 *
 * Semua nama ikon di bawah divalidasi ada di set Material Symbols Rounded yang
 * dimuat di globals.css (font-family 'Material Symbols Rounded') — jika salah
 * nama, font akan merender teks ligatur apa adanya, jadi hanya pakai nama resmi.
 */

type Rule = { kw: string[]; icon: string };

// Urutan = prioritas. Aturan spesifik (mis. "monitor") sebelum umum ("beli").
const RULES: Rule[] = [
  // — Liburan / travel / pantai —
  {
    kw: [
      "liburan",
      "vacation",
      "holiday",
      "wisata",
      "pantai",
      "resort",
      "trip",
      "tour",
      "travel",
      "backpacker",
      "jalan-jalan",
      "jalan2",
    ],
    icon: "beach_access",
  },
  {
    kw: ["tiket", "ticket", "konser", "concert", "event", "festival", "bioskop", "cinema", "movie"],
    icon: "confirmation_number",
  },

  // — Darurat / keamanan —
  { kw: ["darurat", "emergency", "aman", "safety", "siaga"], icon: "safety_check" },

  // — Rumah / properti —
  {
    kw: ["rumah", "house", "home", "kavling", "tanah", "dp rumah", "cicilan rumah"],
    icon: "house",
  },
  {
    kw: ["renovasi", "renov", "bangun", "perbaikan", "reparasi", "construction", "tambal"],
    icon: "construction",
  },
  { kw: ["furniture", "mebel", "meja", "kursi", "dekor", "dekorasi", "interior"], icon: "chair" },

  // — Kendaraan —
  {
    kw: ["mobil", "car", "oto", "kendaraan", "dp motor", "jazz", "avanza"],
    icon: "directions_car",
  },
  { kw: ["motor", "motorbike", "honda", "yamaha", "vespa", "nmax", "vario"], icon: "two_wheeler" },
  { kw: ["sepeda", "bike", "bicycle", "sepeda"], icon: "pedal_bike" },

  // — Pendidikan —
  {
    kw: [
      "pendidikan",
      "sekolah",
      "school",
      "kuliah",
      "kampus",
      "uangsaku",
      "kursus",
      "training",
      "les",
      "buku",
      "book",
      "skripsi",
    ],
    icon: "school",
  },

  // — Kesehatan —
  {
    kw: [
      "kesehatan",
      "health",
      "medis",
      "dokter",
      "rumah sakit",
      "sakit",
      "obat",
      "medical",
      "klinik",
      "rawat",
    ],
    icon: "medical_services",
  },

  // — Gadget / elektronik —
  { kw: ["monitor", "layar", "display", "screen", "monitor gaming"], icon: "monitor" },
  { kw: ["laptop", "notebook", "macbook", "komputer", "pc", "cpu", "rig"], icon: "laptop" },
  {
    kw: ["hp", "handphone", "phone", "smartphone", "iphone", "android", "ponsel", "gadget"],
    icon: "smartphone",
  },
  { kw: ["tablet", "ipad", "tab "], icon: "tablet" },
  { kw: ["watch", "smartwatch", "jam tangan", "jamtangan", "applewatch", "garmin"], icon: "watch" },
  { kw: ["tv", "television", "televisi"], icon: "tv" },
  { kw: ["kamera", "camera", "dslr", "gopro", "lensa"], icon: "camera" },
  {
    kw: [
      "headphone",
      "headset",
      "earbuds",
      "earphone",
      "tidal",
      "audio",
      "speaker",
      "jbl",
      "airpods",
    ],
    icon: "headphones",
  },
  { kw: ["keyboard", "keycap", "mechanical"], icon: "keyboard" },
  {
    kw: [
      "console",
      " konsol",
      "game",
      "gaming",
      "ps5",
      "playstation",
      "nintendo",
      "switch",
      "xbox",
      "steamdeck",
      "rtx",
      "gpu",
    ],
    icon: "sports_esports",
  },

  // — Belanja / gaya hidup —
  {
    kw: [
      "belanja",
      "shopping",
      "shop",
      "baju",
      "sepatu",
      "sneaker",
      "fashion",
      "outfit",
      "tas",
      "skincare",
    ],
    icon: "shopping_bag",
  },
  {
    kw: [
      "makan",
      "food",
      "kuliner",
      "restaurant",
      "makanan",
      "resto",
      "kafe",
      "kopi",
      "coffee",
      "ngopi",
      "brunch",
    ],
    icon: "restaurant",
  },

  // — Olahraga —
  {
    kw: [
      "olahraga",
      "sport",
      "gym",
      "fitness",
      "run",
      "lari",
      "senam",
      "futsal",
      "sepakbola",
      "bola",
      "basket",
      "badminton",
      "bulutangkis",
    ],
    icon: "fitness_center",
  },

  // — Musik / seni —
  {
    kw: [
      "musik",
      "music",
      "gitar",
      "guitar",
      "piano",
      "biola",
      "drum",
      "ukulele",
      "rekaman",
      "studio",
    ],
    icon: "music_note",
  },

  // — Keluarga / personal milestone —
  { kw: ["nikah", "wedding", "pernikahan", "marriage", "lamaran", "lamar"], icon: "diamond" },
  { kw: ["bayi", "anak", "baby", "child", "kids", "balita", "si kecil"], icon: "child_care" },
  {
    kw: [
      "hadiah",
      "gift",
      "ultah",
      "ulang tahun",
      "ulangtahun",
      "birthday",
      "celebration",
      "kado",
      "party",
      "natal",
      "lebaran",
    ],
    icon: "card_giftcard",
  },
  {
    kw: ["hewan", "peliharaan", "pet", "kucing", "anjing", "kuda", "kelinci", "hamster"],
    icon: "pets",
  },

  // — Spiritual / sosial —
  {
    kw: [
      "ibadah",
      "haji",
      "umroh",
      "mosque",
      "church",
      "agama",
      "religi",
      "qurban",
      "zakat",
      "infak",
      "donasi",
      "sedekah",
      "charity",
      "donate",
      "sosial",
    ],
    icon: "volunteer_activism",
  },

  // — Utilitas / tagihan —
  {
    kw: [
      "listrik",
      "pln",
      "energi",
      "token",
      "utilitas",
      "air",
      "pdam",
      "internet",
      "wifi",
      "puls",
      "pulsa",
    ],
    icon: "bolt",
  },

  // — Investasi / bisnis —
  {
    kw: [
      "investasi",
      "invest",
      "saham",
      "reksadana",
      "crypto",
      "kripto",
      "emas",
      "gold",
      "perak",
      "bitcoin",
      "ethereum",
    ],
    icon: "trending_up",
  },
  {
    kw: ["bisnis", "business", "usaha", "modal", "warung", "tok", "startup", "freelance"],
    icon: "business_center",
  },

  // — Alam / tanaman —
  {
    kw: [
      "pohon",
      "tanaman",
      "tanam",
      "kebun",
      "garden",
      "hijau",
      "go green",
      "eco",
      "lingkungan",
      "hidroponik",
    ],
    icon: "park",
  },
];

/** Ambil ikon Material Symbols Rounded yang paling relevan untuk nama pocket. */
export function pickPocketIcon(name?: string | null): string {
  if (!name) return "savings";
  const s = ` ${name.toLowerCase()} `;
  for (const r of RULES) {
    if (r.kw.some((k) => s.includes(k))) return r.icon;
  }
  return "savings";
}
