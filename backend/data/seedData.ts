export interface SeedProduct {
  _id: string;
  name: string;
  description: string;
  images: string[];
  category: string;
  brand: string;
  mrp: number;
  price: number;
  stock: number;
  seller: string;
  sellerName: string;
  specifications: Record<string, string>;
  rating: number;
  numReviews: number;
  isAvailable: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  unitsSoldToday: number;
  cartAddsToday: number;
  viewsCount: number;
  trendScore: number;
  lastEventLabel: string;
}

export const seedCategories = [
  { _id: 'cat-1', name: 'Electronics', slug: 'electronics', description: 'Smartphones, laptops, audio & wearables', isActive: true },
  { _id: 'cat-2', name: 'Fashion', slug: 'fashion', description: 'Footwear, apparel & everyday essentials', isActive: true },
  { _id: 'cat-3', name: 'Home & Kitchen', slug: 'home-kitchen', description: 'Kitchen appliances & home furniture', isActive: true },
  { _id: 'cat-4', name: 'Beauty & Care', slug: 'beauty-care', description: 'Skincare, serums & personal grooming', isActive: true },
  { _id: 'cat-5', name: 'Accessories', slug: 'accessories', description: 'Backpacks, bags & travel gear', isActive: true },
  { _id: 'cat-6', name: 'Cameras', slug: 'cameras', description: 'Mirrorless cameras & photography gear', isActive: true }
];

export const seedProducts: SeedProduct[] = [
  {
    _id: 'prod-1',
    name: 'Aether Pro 5G Smartphone (Titanium Silver, 256 GB)',
    description: 'Flagship 6.7-inch LTPO AMOLED 120Hz display, 50MP OIS triple camera array, Snapdragon Flagship processor, 5000mAh battery with 80W fast charging.',
    images: [
      '/src/assets/images/product_smartphone_pro_1795055126893.jpg',
      '/assets/products/smartphone-detail.svg'
    ],
    category: 'Electronics',
    brand: 'AetherMobile',
    mrp: 69999,
    price: 54999,
    stock: 22,
    seller: 'seller-1',
    sellerName: 'RetailNet India Pvt Ltd',
    specifications: {
      Display: '6.7-inch 120Hz AMOLED',
      Storage: '256 GB UFS 4.0',
      RAM: '12 GB LPDDR5X',
      Battery: '5000 mAh · 80W Fast Charge',
      Warranty: '1 Year Manufacturer Warranty'
    },
    rating: 4.8,
    numReviews: 342,
    isAvailable: true,
    isTrending: true,
    isBestSeller: true,
    unitsSoldToday: 38,
    cartAddsToday: 64,
    viewsCount: 412,
    trendScore: 96,
    lastEventLabel: 'High demand in Bengaluru & Mumbai'
  },
  {
    _id: 'prod-2',
    name: 'SoundCraft Studio ANC Wireless Headphones (Matte Black)',
    description: '40mm neodymium drivers with hybrid 45dB Active Noise Cancellation, 45 hours continuous playback, dual-device Bluetooth 5.3, and plush memory-foam ear cushions.',
    images: [
      '/src/assets/images/product_anc_headphones_1795055126699.jpg',
      '/assets/products/headphones-detail.svg'
    ],
    category: 'Electronics',
    brand: 'SoundCraft',
    mrp: 14999,
    price: 8999,
    stock: 34,
    seller: 'seller-1',
    sellerName: 'RetailNet India Pvt Ltd',
    specifications: {
      Drivers: '40mm Dynamic Neodymium',
      ANC: 'Hybrid 45dB Active Noise Cancellation',
      BatteryLife: '45 Hours (ANC On)',
      Connectivity: 'Bluetooth 5.3 + USB-C Audio',
      Weight: '245 g'
    },
    rating: 4.7,
    numReviews: 215,
    isAvailable: true,
    isTrending: true,
    isBestSeller: true,
    unitsSoldToday: 44,
    cartAddsToday: 71,
    viewsCount: 389,
    trendScore: 94,
    lastEventLabel: 'Top audio pick this hour'
  },
  {
    _id: 'prod-3',
    name: 'VeloBook Air 14 Ultrabook Laptop (16GB RAM, 512GB SSD)',
    description: 'Precision CNC-machined aluminum chassis weighing just 1.24 kg. Powered by 12-core processor, anti-glare 2.5K IPS panel, backlit keyboard, and Thunderbolt 4 ports.',
    images: [
      '/src/assets/images/product_ultrabook_laptop_1795055127771.jpg',
      '/assets/products/laptop-detail.svg'
    ],
    category: 'Electronics',
    brand: 'VeloCompute',
    mrp: 84990,
    price: 67990,
    stock: 14,
    seller: 'seller-1',
    sellerName: 'RetailNet India Pvt Ltd',
    specifications: {
      Display: '14-inch 2.5K IPS Anti-Glare',
      Memory: '16 GB LPDDR5',
      Storage: '512 GB NVMe Gen4 SSD',
      Weight: '1.24 kg',
      OS: 'Windows 11 Home'
    },
    rating: 4.9,
    numReviews: 164,
    isAvailable: true,
    isTrending: true,
    isBestSeller: false,
    unitsSoldToday: 19,
    cartAddsToday: 37,
    viewsCount: 294,
    trendScore: 89,
    lastEventLabel: 'Trending in Work & Creator gear'
  },
  {
    _id: 'prod-4',
    name: 'PulseFit Titanium AMOLED Smartwatch with GPS',
    description: 'Always-on 1.43-inch AMOLED display in aerospace titanium bezel. Built-in dual-band GPS, continuous SpO2 & heart-rate monitoring, Bluetooth calling, and 14-day battery.',
    images: [
      '/src/assets/images/product_titanium_smartwatch_1795055126257.jpg',
      '/assets/products/smartwatch-detail.svg'
    ],
    category: 'Electronics',
    brand: 'PulseFit',
    mrp: 12999,
    price: 7499,
    stock: 40,
    seller: 'seller-1',
    sellerName: 'RetailNet India Pvt Ltd',
    specifications: {
      Screen: '1.43-inch AMOLED Always-On',
      WaterResistance: '5 ATM Waterproof',
      Sensors: 'Heart Rate, SpO2, Dual-Band GPS',
      Battery: 'Up to 14 Days'
    },
    rating: 4.6,
    numReviews: 198,
    isAvailable: true,
    isTrending: false,
    isBestSeller: true,
    unitsSoldToday: 26,
    cartAddsToday: 42,
    viewsCount: 230,
    trendScore: 83,
    lastEventLabel: 'Consistent bestseller'
  },
  {
    _id: 'prod-5',
    name: 'StrideX Velocity Pro Running Shoes (Cobalt & White)',
    description: 'Lightweight engineered mesh upper with dual-density nitrogen foam midsole for long-distance marathon cushioning and high-grip wet-surface rubber outsole.',
    images: [
      '/src/assets/images/product_running_shoes_1795055126155.jpg',
      '/assets/products/sneakers-detail.svg'
    ],
    category: 'Fashion',
    brand: 'StrideX',
    mrp: 5499,
    price: 3299,
    stock: 48,
    seller: 'seller-2',
    sellerName: 'UrbanThreads Official',
    specifications: {
      UpperMaterial: 'Breathable Engineered Mesh',
      Sole: 'High-Abrasion Carbon Rubber',
      Cushioning: 'Nitrogen-Infused EVA',
      Closure: 'Lace-Up'
    },
    rating: 4.5,
    numReviews: 289,
    isAvailable: true,
    isTrending: true,
    isBestSeller: true,
    unitsSoldToday: 52,
    cartAddsToday: 83,
    viewsCount: 365,
    trendScore: 93,
    lastEventLabel: 'Fastest selling in Footwear'
  },
  {
    _id: 'prod-6',
    name: 'UrbanWeave Heavyweight Twill Bomber Jacket (Navy)',
    description: 'All-weather brushed cotton twill outer shell with breathable quilted lining, metallic zip closure, and twin utility pockets designed for Indian winters.',
    images: [
      '/src/assets/images/product_bomber_jacket_1795055126837.jpg',
      '/assets/products/jacket-detail.svg'
    ],
    category: 'Fashion',
    brand: 'UrbanWeave',
    mrp: 4999,
    price: 2799,
    stock: 26,
    seller: 'seller-2',
    sellerName: 'UrbanThreads Official',
    specifications: {
      Fabric: '100% Combed Cotton Twill',
      Fit: 'Regular Tailored Fit',
      Care: 'Machine Wash Cold',
      Pockets: '2 Side + 1 Inner Pocket'
    },
    rating: 4.4,
    numReviews: 112,
    isAvailable: true,
    isTrending: false,
    isBestSeller: false,
    unitsSoldToday: 16,
    cartAddsToday: 29,
    viewsCount: 175,
    trendScore: 76,
    lastEventLabel: 'Seasonal winter drop'
  },
  {
    _id: 'prod-7',
    name: 'NomadGear Water-Resistant 16-inch Laptop Backpack (30L)',
    description: 'Dedicated padded 16-inch laptop sleeve, anti-theft concealed pocket, external USB pass-through, and ergonomic air-mesh back padding for daily commute and flights.',
    images: [
      '/src/assets/images/product_laptop_backpack_1795055126143.jpg',
      '/assets/products/backpack-detail.svg'
    ],
    category: 'Accessories',
    brand: 'NomadGear',
    mrp: 3499,
    price: 1899,
    stock: 60,
    seller: 'seller-2',
    sellerName: 'UrbanThreads Official',
    specifications: {
      Capacity: '30 Litres',
      LaptopCompartment: 'Fits up to 16-inch laptops',
      Material: '900D Water-Repellent Polyester',
      Warranty: '2 Years Brand Warranty'
    },
    rating: 4.7,
    numReviews: 410,
    isAvailable: true,
    isTrending: false,
    isBestSeller: true,
    unitsSoldToday: 31,
    cartAddsToday: 49,
    viewsCount: 248,
    trendScore: 86,
    lastEventLabel: '410+ verified reviews'
  },
  {
    _id: 'prod-8',
    name: 'ChefCraft Digital 5.5L Rapid Air Fryer (1700W)',
    description: 'Cook crispy snacks with 85% less oil. Features 8 one-touch Indian & global presets, digital touchscreen, non-stick dishwasher-safe basket, and auto shut-off.',
    images: [
      '/src/assets/images/product_digital_airfryer_1795055125907.jpg',
      '/assets/products/airfryer-detail.svg'
    ],
    category: 'Home & Kitchen',
    brand: 'ChefCraft',
    mrp: 9995,
    price: 5799,
    stock: 19,
    seller: 'seller-1',
    sellerName: 'RetailNet India Pvt Ltd',
    specifications: {
      Capacity: '5.5 Litres',
      Power: '1700 Watts · 230V AC',
      Presets: '8 Digital Cooking Presets',
      Basket: 'PFOA-Free Non-Stick'
    },
    rating: 4.8,
    numReviews: 175,
    isAvailable: true,
    isTrending: true,
    isBestSeller: false,
    unitsSoldToday: 29,
    cartAddsToday: 51,
    viewsCount: 310,
    trendScore: 90,
    lastEventLabel: 'Trending in Home & Kitchen'
  },
  {
    _id: 'prod-9',
    name: 'BrewMaster Barista 15-Bar Espresso Coffee Maker',
    description: 'Stainless steel thermal-block espresso machine with high-pressure milk frothing wand, pressure gauge, and dual-cup stainless portafilter for café-style lattes at home.',
    images: [
      '/src/assets/images/product_espresso_machine_1795055126393.jpg',
      '/assets/products/espresso-detail.svg'
    ],
    category: 'Home & Kitchen',
    brand: 'BrewMaster',
    mrp: 24999,
    price: 16499,
    stock: 9,
    seller: 'seller-1',
    sellerName: 'RetailNet India Pvt Ltd',
    specifications: {
      PumpPressure: '15-Bar Italian Pump',
      WaterTank: '1.5 Litre Removable Tank',
      Body: 'Brushed Stainless Steel',
      Warranty: '2 Years On-Site Warranty'
    },
    rating: 4.9,
    numReviews: 88,
    isAvailable: true,
    isTrending: false,
    isBestSeller: false,
    unitsSoldToday: 12,
    cartAddsToday: 24,
    viewsCount: 196,
    trendScore: 81,
    lastEventLabel: 'Low stock · 9 left'
  },
  {
    _id: 'prod-10',
    name: 'PosturePro Ergonomic Breathable Mesh Office Chair',
    description: 'Designed for long WFH hours with dynamic lumbar support, 3D adjustable armrests, 135-degree synchro-tilt lock, and heavy-duty die-cast aluminum base.',
    images: [
      '/src/assets/images/product_ergonomic_chair_1795055126796.jpg',
      '/assets/products/chair-detail.svg'
    ],
    category: 'Home & Kitchen',
    brand: 'PosturePro',
    mrp: 18999,
    price: 11499,
    stock: 12,
    seller: 'seller-2',
    sellerName: 'UrbanThreads Official',
    specifications: {
      Backrest: 'Korean Breathable Mesh',
      LumbarSupport: 'Dynamic Height-Adjustable',
      MaxLoad: '130 kg BIFMA Certified',
      Warranty: '3 Years Mechanism Warranty'
    },
    rating: 4.6,
    numReviews: 143,
    isAvailable: true,
    isTrending: false,
    isBestSeller: false,
    unitsSoldToday: 14,
    cartAddsToday: 27,
    viewsCount: 188,
    trendScore: 79,
    lastEventLabel: 'BIFMA ergonomic favorite'
  },
  {
    _id: 'prod-11',
    name: 'PureBotanics 15% Vitamin C + Ferulic Radiance Serum (30 ml)',
    description: 'Dermatologist-tested stabilized Vitamin C serum enriched with Ferulic Acid and Hyaluronic Acid for bright, even skin tone and daily antioxidant protection.',
    images: [
      '/src/assets/images/product_vitamin_c_serum_1795055126465.jpg',
      '/assets/products/serum-detail.svg'
    ],
    category: 'Beauty & Care',
    brand: 'PureBotanics',
    mrp: 999,
    price: 649,
    stock: 75,
    seller: 'seller-2',
    sellerName: 'UrbanThreads Official',
    specifications: {
      Volume: '30 ml Amber Dropper',
      KeyActives: '15% L-Ascorbic Acid, Ferulic Acid',
      SkinType: 'All Skin Types',
      ParabenFree: 'Yes · Cruelty Free'
    },
    rating: 4.7,
    numReviews: 520,
    isAvailable: true,
    isTrending: false,
    isBestSeller: true,
    unitsSoldToday: 61,
    cartAddsToday: 95,
    viewsCount: 342,
    trendScore: 91,
    lastEventLabel: '520+ skincare reviews'
  },
  {
    _id: 'prod-12',
    name: 'OptiLens X100 24MP Mirrorless Camera with 35mm f/1.8 Lens',
    description: 'Retro magnesium-alloy mirrorless camera featuring APS-C 24.2MP CMOS sensor, 4K 60fps video, fast eye-tracking autofocus, and crisp 35mm prime lens.',
    images: [
      '/src/assets/images/product_mirrorless_camera_1795055127271.jpg',
      '/assets/products/camera-detail.svg'
    ],
    category: 'Cameras',
    brand: 'OptiLens',
    mrp: 79990,
    price: 64990,
    stock: 7,
    seller: 'seller-1',
    sellerName: 'RetailNet India Pvt Ltd',
    specifications: {
      Sensor: '24.2 MP APS-C CMOS',
      Video: '4K UHD at 60fps',
      LensMount: 'Included 35mm f/1.8 Prime',
      Stabilization: '5-Axis In-Body IS'
    },
    rating: 4.9,
    numReviews: 74,
    isAvailable: true,
    isTrending: true,
    isBestSeller: false,
    unitsSoldToday: 11,
    cartAddsToday: 31,
    viewsCount: 278,
    trendScore: 88,
    lastEventLabel: 'Creator pick · 7 left'
  }
];
