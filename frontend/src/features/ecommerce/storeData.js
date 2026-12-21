/* =====================================================================
   CC Computer – store content & template product catalog.
   ===================================================================== */
export const STORE = {
  marquee:
    'COMPUTER STORE - មានលក់កុំព្យូទ័រថ្មី មួយទឹក | ទំនុកចិត្តខ្ពស់ សេវាកម្ម គុណភាព | YOUR TRUSTED TECHNOLOGY PARTNER, HIGH QUALITY PRODUCT, AFTER SALES SUPPORT',

  /* ---------- Hero banner images (put your image path or Cloudinary URL in `img`) ---------- */
  autoplayMs: 5000,
  hero: [
    {
      title: 'Gaming PC & RGB Setup',
      img: 'https://images.unsplash.com/photo-1696710257827-75e2e5954059?fm=jpg&q=80&w=1600&auto=format&fit=crop',
      href: '',
    },
    {
      title: 'MacBook & Pro Workspace',
      img: 'https://images.unsplash.com/photo-1499951360447-b19be8fe80f5?auto=format&fit=crop&w=1600&q=80',
      href: '',
    },
    {
      title: 'Dual-Monitor Gaming Rig',
      img: 'https://images.unsplash.com/photo-1598550476439-6847785fcea6?auto=format&fit=crop&w=1600&q=80',
      href: '',
    },
    {
      title: 'Modern Multi-Screen Setup',
      img: 'https://images.unsplash.com/photo-1779452525134-bb7c08326179?fm=jpg&q=80&w=1600&auto=format&fit=crop',
      href: '',
    },
  ],

  defaultBrand: 'ASUS',
  brands: [
    'ASUS',
    'TUF',
    'ROG',
    'MSI',
    'ACER',
    'APPLE',
    'DELL',
    'ALIENWARE',
    'LENOVO',
    'LEGION',
    'PREDATOR',
    'RAZER',
    'HP',
  ],
  series: {
    ASUS: ['Vivobook', 'ZenBook', 'ROG GAMING', 'TUF GAMING', 'Zephyrus', 'ASUS Commercial'],
    TUF: ['TUF Gaming A15', 'TUF Gaming F15'],
    ROG: ['Strix', 'Zephyrus', 'Flow', 'Scar'],
    MSI: ['Katana', 'Modern', 'Prestige', 'Cyborg', 'Raider'],
    ACER: ['Aspire', 'Swift', 'Nitro', 'Predator'],
    APPLE: ['MacBook Air', 'MacBook Pro'],
    DELL: ['Inspiron', 'XPS', 'Latitude', 'Alienware'],
    ALIENWARE: ['m16', 'm18', 'x16'],
    LENOVO: ['IdeaPad', 'ThinkPad', 'LOQ', 'Legion', 'Yoga'],
    LEGION: ['Legion 5', 'Legion 7', 'Legion Pro'],
    PREDATOR: ['Helios', 'Triton'],
    RAZER: ['Blade 14', 'Blade 16'],
    HP: ['Pavilion', 'Victus', 'Omen', 'EliteBook'],
  },
};

const P = (brands, series, logo, sub, name, model, old, price, badge, tone, s, free) => ({
  brands,
  series,
  logo,
  sub,
  name,
  model,
  old,
  price,
  badge,
  tone,
  specs: {
    cpu: s[0],
    ram: s[1],
    ssd: s[2],
    display: s[3],
    gpu: s[4],
    os: s[5],
    extra: s[6],
    code: s[7],
  },
  free,
});

const FREE1 = ['Backpack, Wireless Mouse', 'Cleaning Kit, MousePad'];
const FREE2 = ['Backpack, Wireless Mouse'];

export const PRODUCTS = [
  P(['ASUS'], ['ASUS Commercial'], 'ASUS', 'BUSINESS', 'Asus Expert-Book P1503CVAY', 'P1503CVAY', 739, 539, 'default', 'blue',
    ['Intel Core 3-100U Processor', '8GB DDR4', '256GB PCIe', '15.6" FHD (1920 × 1080)', 'Intel Graphics', 'DOS', 'Weight : 1.68Kg | Color : Misty Grey', 'L001-P1503CVA1'], FREE1),
  P(['ASUS'], ['ASUS Commercial'], 'ASUS', 'BUSINESS', 'Asus Expert-Book P1503CVAY', 'P1503CVAY', 719, 619, 'vip', 'blue',
    ['Intel Core 3-100U Processor', '16GB DDR4', '256GB PCIe', '15.6" FHD (1920 × 1080)', 'Intel Graphics', 'DOS', 'Weight : 1.68Kg | Color : Misty Grey', 'L001-P1503CVA2'], FREE1),
  P(['ASUS'], ['ASUS Commercial'], 'ASUS', 'BUSINESS', 'Asus Expert-Book P1503CVAY', 'P1503CVAY', 849, 649, 'vip', 'blue',
    ['Intel Core 3-100U Processor', '16GB DDR4', '512GB PCIe', '15.6" FHD (1920 × 1080)', 'Intel Graphics', 'DOS', 'Weight : 1.68Kg | Color : Misty Grey', 'L001-P1503CVA3'], FREE1),
  P(['ASUS'], ['ASUS Commercial'], 'ASUS', 'BUSINESS', 'Asus Expert-Book P1503CVAY', 'P1503CVAY', 939, 739, 'vip', 'blue',
    ['Intel Core 3-100U Processor', '16GB DDR4', '1TB PCIe', '15.6" FHD (1920 × 1080)', 'Intel Graphics', 'DOS', 'Weight : 1.68Kg | Color : Misty Grey', 'L001-P1503CVA4'], FREE1),

  P(['ASUS'], ['Vivobook'], 'ASUS', 'VIVOBOOK', 'Asus Vivobook 15 X1504VA', 'X1504VA', 699, 649, 'default', 'blue',
    ['Intel Core i5-1335U', '16GB DDR4', '512GB PCIe', '15.6" FHD (1920 × 1080)', 'Intel Iris Xe', 'Windows 11', 'Weight : 1.7Kg | Color : Quiet Blue', 'L002-X1504VA1'], FREE2),
  P(['ASUS'], ['ZenBook'], 'ASUS', 'ZENBOOK', 'Asus Zenbook 14 OLED UX3405MA', 'UX3405MA', 1399, 1299, 'vip', 'violet',
    ['Intel Core Ultra 7 155H', '16GB LPDDR5X', '1TB PCIe', '14" 3K OLED 120Hz', 'Intel Arc Graphics', 'Windows 11', 'Weight : 1.2Kg | Color : Ponder Blue', 'L003-UX3405MA1'], FREE1),
  P(['ASUS', 'ROG'], ['ROG GAMING', 'Strix'], 'ROG', 'STRIX G16', 'Asus ROG Strix G16 G614JV', 'G614JV', 1499, 1399, 'vip', 'red',
    ['Intel Core i7-13650HX', '16GB DDR5', '1TB PCIe', '16" FHD+ 165Hz', 'NVIDIA RTX 4060 8GB', 'Windows 11', 'Weight : 2.5Kg | Color : Eclipse Gray', 'L004-G614JV1'], FREE1),
  P(['ASUS', 'TUF'], ['TUF GAMING', 'TUF Gaming F15'], 'TUF', 'GAMING F15', 'Asus TUF Gaming F15 FX507ZC4', 'FX507ZC4', 999, 899, 'default', 'red',
    ['Intel Core i7-12700H', '16GB DDR4', '512GB PCIe', '15.6" FHD 144Hz', 'NVIDIA RTX 3050 4GB', 'Windows 11', 'Weight : 2.2Kg | Color : Jaeger Gray', 'L005-FX507ZC41'], FREE1),
  P(['ASUS', 'ROG'], ['Zephyrus'], 'ROG', 'ZEPHYRUS G14', 'Asus ROG Zephyrus G14 GA403UV', 'GA403UV', 1799, 1699, 'vip', 'violet',
    ['AMD Ryzen 9 8945HS', '16GB LPDDR5X', '1TB PCIe', '14" 3K OLED 120Hz', 'NVIDIA RTX 4060 8GB', 'Windows 11', 'Weight : 1.5Kg | Color : Eclipse Gray', 'L006-GA403UV1'], FREE1),

  P(['MSI'], ['Katana'], 'MSI', 'KATANA 15', 'MSI Katana 15 B13VFK', 'B13VFK', 1199, 1099, 'vip', 'red',
    ['Intel Core i7-13620H', '16GB DDR5', '1TB PCIe', '15.6" FHD 144Hz', 'NVIDIA RTX 4060 8GB', 'Windows 11', 'Weight : 2.25Kg | Color : Black', 'L010-B13VFK1'], FREE1),
  P(['MSI'], ['Modern'], 'MSI', 'MODERN 14', 'MSI Modern 14 C13M', 'C13M', 649, 599, 'default', 'blue',
    ['Intel Core i5-1335U', '16GB DDR4', '512GB PCIe', '14" FHD (1920 × 1080)', 'Intel Iris Xe', 'Windows 11', 'Weight : 1.4Kg | Color : Classic Black', 'L011-C13M1'], FREE2),
  P(['MSI'], ['Prestige'], 'MSI', 'PRESTIGE 14', 'MSI Prestige 14 AI Evo', 'C1MG', 1499, 1399, 'vip', 'violet',
    ['Intel Core Ultra 7 155H', '32GB LPDDR5X', '1TB PCIe', '14" 2.8K OLED 120Hz', 'Intel Arc Graphics', 'Windows 11', 'Weight : 1.4Kg | Color : Stellar Gray', 'L012-C1MG1'], FREE1),

  P(['ACER'], ['Nitro'], 'acer', 'NITRO V 15', 'Acer Nitro V 15 ANV15-51', 'ANV15-51', 849, 799, 'default', 'red',
    ['Intel Core i5-13420H', '16GB DDR5', '512GB PCIe', '15.6" FHD 144Hz', 'NVIDIA RTX 4050 6GB', 'Windows 11', 'Weight : 2.1Kg | Color : Obsidian Black', 'L020-ANV1551'], FREE1),
  P(['ACER'], ['Aspire'], 'acer', 'ASPIRE 5', 'Acer Aspire 5 A515-58M', 'A515-58M', 549, 499, 'default', 'blue',
    ['Intel Core i5-1335U', '8GB DDR4', '512GB PCIe', '15.6" FHD (1920 × 1080)', 'Intel Iris Xe', 'Windows 11', 'Weight : 1.8Kg | Color : Steel Gray', 'L021-A5155811'], FREE2),
  P(['PREDATOR', 'ACER'], ['Helios', 'Predator'], 'PREDATOR', 'HELIOS NEO 16', 'Acer Predator Helios Neo 16', 'PHN16-71', 1399, 1299, 'vip', 'red',
    ['Intel Core i7-13700HX', '16GB DDR5', '1TB PCIe', '16" WUXGA 165Hz', 'NVIDIA RTX 4060 8GB', 'Windows 11', 'Weight : 2.6Kg | Color : Abyssal Black', 'L022-PHN1671'], FREE1),

  P(['APPLE'], ['MacBook Air'], 'Apple', 'MACBOOK AIR', 'Apple MacBook Air 13" M3', 'MRXN3', 1149, 1099, 'vip', 'violet',
    ['Apple M3 8-Core CPU', '8GB Unified', '256GB SSD', '13.6" Liquid Retina', '8-Core GPU', 'macOS', 'Weight : 1.24Kg | Color : Midnight', 'L030-MRXN31'], FREE2),

  P(['DELL'], ['Inspiron'], 'DELL', 'INSPIRON 15', 'Dell Inspiron 15 3520', '3520', 629, 579, 'default', 'blue',
    ['Intel Core i5-1235U', '8GB DDR4', '512GB PCIe', '15.6" FHD 120Hz', 'Intel Iris Xe', 'Windows 11', 'Weight : 1.65Kg | Color : Carbon Black', 'L040-35201'], FREE2),
  P(['DELL'], ['XPS'], 'DELL', 'XPS 13', 'Dell XPS 13 9340', '9340', 1499, 1399, 'vip', 'violet',
    ['Intel Core Ultra 7 155H', '16GB LPDDR5X', '512GB PCIe', '13.4" FHD+ InfinityEdge', 'Intel Arc Graphics', 'Windows 11', 'Weight : 1.2Kg | Color : Platinum', 'L041-93401'], FREE1),
  P(['ALIENWARE', 'DELL'], ['m16', 'Alienware'], 'ALIENWARE', 'M16 R2', 'Alienware m16 R2', 'AWM16R2', 2799, 2599, 'vip', 'green',
    ['Intel Core Ultra 9 185H', '32GB DDR5', '1TB PCIe', '16" QHD+ 240Hz', 'NVIDIA RTX 4070 8GB', 'Windows 11', 'Weight : 2.7Kg | Color : Dark Metallic Moon', 'L042-AWM16R21'], FREE1),

  P(['LENOVO'], ['LOQ'], 'Lenovo', 'LOQ 15', 'Lenovo LOQ 15IAX9', '15IAX9', 849, 799, 'default', 'red',
    ['Intel Core i5-12450HX', '12GB DDR5', '512GB PCIe', '15.6" FHD 144Hz', 'NVIDIA RTX 3050 6GB', 'Windows 11', 'Weight : 2.38Kg | Color : Luna Grey', 'L050-15IAX91'], FREE1),
  P(['LENOVO'], ['IdeaPad'], 'Lenovo', 'IDEAPAD SLIM 3', 'Lenovo IdeaPad Slim 3 15IAH8', '15IAH8', 579, 529, 'default', 'blue',
    ['Intel Core i5-12450H', '8GB DDR4', '512GB PCIe', '15.6" FHD (1920 × 1080)', 'Intel UHD Graphics', 'Windows 11', 'Weight : 1.62Kg | Color : Arctic Grey', 'L051-15IAH81'], FREE2),
  P(['LENOVO'], ['ThinkPad'], 'Lenovo', 'THINKPAD E14', 'Lenovo ThinkPad E14 Gen 5', '21JK', 929, 849, 'vip', 'blue',
    ['Intel Core i5-1335U', '16GB DDR4', '512GB PCIe', '14" WUXGA IPS', 'Intel Iris Xe', 'Windows 11 Pro', 'Weight : 1.41Kg | Color : Graphite Black', 'L052-21JK1'], FREE1),
  P(['LENOVO', 'LEGION'], ['Legion', 'Legion 5'], 'Legion', 'LEGION 5', 'Lenovo Legion 5 15IRX9', '15IRX9', 1599, 1499, 'vip', 'red',
    ['Intel Core i7-14650HX', '16GB DDR5', '1TB PCIe', '15.6" WQXGA 165Hz', 'NVIDIA RTX 4060 8GB', 'Windows 11', 'Weight : 2.4Kg | Color : Luna Grey', 'L053-15IRX91'], FREE1),

  P(['RAZER'], ['Blade 14'], 'RAZER', 'BLADE 14', 'Razer Blade 14', 'RZ09-0508', 2399, 2299, 'vip', 'green',
    ['AMD Ryzen 9 8945HS', '16GB DDR5', '1TB PCIe', '14" QHD+ 240Hz', 'NVIDIA RTX 4060 8GB', 'Windows 11', 'Weight : 1.84Kg | Color : Black', 'L060-RZ0905081'], FREE2),

  P(['HP'], ['Victus'], 'HP', 'VICTUS 15', 'HP Victus 15-fa1', 'fa1', 849, 799, 'default', 'red',
    ['Intel Core i5-13420H', '16GB DDR4', '512GB PCIe', '15.6" FHD 144Hz', 'NVIDIA RTX 3050 6GB', 'Windows 11', 'Weight : 2.29Kg | Color : Performance Blue', 'L070-FA11'], FREE1),
  P(['HP'], ['Pavilion'], 'HP', 'PAVILION 15', 'HP Pavilion 15-eg3', 'eg3', 649, 599, 'default', 'blue',
    ['Intel Core i5-1335U', '8GB DDR4', '512GB PCIe', '15.6" FHD (1920 × 1080)', 'Intel Iris Xe', 'Windows 11', 'Weight : 1.75Kg | Color : Natural Silver', 'L071-EG31'], FREE2),
];
