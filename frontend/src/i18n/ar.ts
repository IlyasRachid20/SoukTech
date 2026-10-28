// The online shop's text in Arabic: the same keys as fr.ts, for the `shop` part, and the few `common`
// texts a shopper can meet (a loading error, a total). The staff area stays in French.
//
// Style (docs/ARABIC.md): short simplified wording on buttons and labels (no pronoun: "أضف إلى السلة");
// formal, polite wording where the shop speaks (a promise, a confirmation, an error), addressing the
// customer with "كم"; money is always "درهم", whatever the number. Digits stay 0-9.
import type { fr } from './fr'

// "n products" in Arabic: the word changes with the number (one, two, 3 to 10, 11 and more)
function counted(count: number, one: string, two: string, few: string, many: string) {
  if (count === 1) return one
  if (count === 2) return two
  if (count >= 3 && count <= 10) return `${count} ${few}`
  return `${count} ${many}`
}
const products = (count: number) => (count === 0 ? 'لا توجد منتجات' : counted(count, 'منتج واحد', 'منتجان', 'منتجات', 'منتجًا'))
const articles = (count: number) => (count === 0 ? 'فارغة' : counted(count, 'منتج واحد', 'منتجان', 'منتجات', 'منتجًا'))

// A phone number is written left to right: isolated so the "+" stays at its start inside Arabic text
const ltr = (text: string) => `\u2066${text}\u2069`
// Anything else that comes from outside the sentence (a name, a city): isolated, its direction decided by its first letter
const isolate = (text: string) => `\u2068${text}\u2069`

type Shop = typeof fr.shop

const shop: Shop = {
  tagline: 'هواتف وإكسسوارات',
  loading: 'جارٍ التحميل…',
  infoBar: {
    welcome: (name: string, tagline: string) => `مرحبًا بكم في ${ltr(name)}: ${tagline}`,
  },
  header: {
    home: 'الرئيسية',
    shop: 'المتجر',
    openMenu: 'فتح القائمة',
    homeOf: (name: string) => `${ltr(name)}، الصفحة الرئيسية`,
    onlineStore: 'المتجر الإلكتروني',
    search: 'ابحث عن منتج…',
    searchLabel: 'البحث عن المنتجات',
    searchButton: 'بحث',
    nav: 'المتجر',
    cart: (count: number) => `السلة، ${articles(count)}`,
    bottomNav: 'تنقل سريع',
    cartShort: 'السلة',
    whatsappShort: 'واتساب',
    whatsappHello: (name: string) => `مرحبًا ${ltr(name)}، لدي سؤال حول منتجاتكم.`,
    // The button shows the other language, written in that language
    language: { label: 'Français', code: 'fr', switchTo: 'التبديل إلى اللغة الفرنسية' },
  },
  footer: {
    about: (tagline: string) => `${tagline} لكل يوم. اطلبوا عبر الإنترنت وادفعوا نقدًا عند استلام الطلب.`,
    shop: 'المتجر',
    allProducts: 'جميع المنتجات',
    help: 'المساعدة',
    cashOnDelivery: 'الدفع عند الاستلام',
    track: 'تتبع طلب',
    staff: 'فضاء الفريق',
    demo: (year: number, name: string) => `متجر تجريبي مبني بـ ${ltr('Spring Boot')} و${ltr('PostgreSQL')} و${ltr('React')} · ${ltr(`© ${year} ${name}`)}`,
  },
  home: {
    title: (name: string, tagline: string) => `${name}: ${tagline}`,
    features: {
      cash: { title: 'الدفع عند الاستلام', text: 'تدفعون عند استلام طلبكم' },
      delivery: { title: 'التوصيل إلى جميع أنحاء المغرب', text: 'نتصل بكم أولاً لتأكيد الطلب' },
      warranty: { title: 'ضمان لمدة سنتين', text: 'على كل هاتف نبيعه' },
      questions: 'هل لديكم سؤال؟',
    },
    eyebrow: 'عروض جديدة كل أسبوع',
    heroTitle: 'هواتف وإكسسوارات، ',
    heroAccent: 'تصلكم إلى باب المنزل',
    heroText: 'اطلبوا في دقيقة وادفعوا نقدًا عند الاستلام. منتجات أصلية بأسعار عادلة.',
    shopNow: 'اكتشف المتجر',
    seeDeals: 'شاهد العروض',
    byCategory: 'تسوق حسب الفئة',
    allProducts: 'جميع المنتجات',
    productCount: (count: number) => products(count),
    deals: 'العروض',
    dealsHint: 'السعر السابق هو أدنى سعر خلال آخر 30 يومًا',
    bestSellers: 'الأكثر مبيعًا',
    bestSellersHint: 'ما اشتراه زبائننا أكثر خلال هذا الشهر',
  },
  catalog: {
    sorts: { name: 'الاسم', priceAsc: 'السعر: من الأقل', priceDesc: 'السعر: من الأعلى', newest: 'الأحدث' },
    results: (search: string) => `نتائج البحث عن «${isolate(search)}»`,
    allProducts: 'جميع المنتجات',
    categories: 'الفئات',
    category: 'الفئة',
    sortBy: 'الترتيب حسب',
    none: 'لم نعثر على أي منتج. جرّبوا بحثًا آخر أو فئة أخرى.',
  },
  product: {
    was: 'السعر السابق ',
    inStock: 'متوفر',
    onlyLeft: (left: number | null) => (left === null ? 'كمية محدودة' : left === 1 ? 'بقي منه واحد فقط' : `بقي منه ${left} فقط`),
    outOfStock: 'غير متوفر حاليًا',
    addToCart: 'أضف إلى السلة',
    add: 'أضف',
    orderOnWhatsapp: 'اطلب عبر واتساب',
    whatsappMessage: (name: string, price: string, url: string) => `مرحبًا، أرغب في طلب: ${name} (${price}).\n${url}`,
    addNamed: (name: string) => `أضف ${name} إلى السلة`,
    soldOutNamed: (name: string) => `${name} غير متوفر حاليًا`,
    notFound: 'هذا المنتج غير موجود.',
    showPicture: (index: number) => `عرض الصورة ${index}`,
    gallery: (name: string) => `صور المنتج: ${name}`,
    photoOf: (index: number, count: number) => `الصورة ${index} من ${count}`,
    previousPhoto: 'الصورة السابقة',
    nextPhoto: 'الصورة التالية',
    quantity: 'الكمية',
    payCash: 'تدفعون نقدًا عند استلام الطلب',
    delivery: 'التوصيل إلى جميع أنحاء المغرب: نتصل بكم أولاً لتأكيد الطلب',
    description: 'الوصف',
    related: (category: string) => `منتجات أخرى في ${isolate(category)}`,
  },
  cart: {
    title: 'سلة المشتريات',
    drawerTitle: (count: number) => `سلتكم (${count})`,
    empty: 'سلة مشترياتكم فارغة',
    emptyHint: 'تصفحوا المتجر واختاروا ما يعجبكم.',
    browse: 'تصفح المتجر',
    start: 'ابدأ التسوق',
    quantityOf: (name: string) => `كمية ${name}`,
    remove: (name: string) => `إزالة ${name}`,
    subtotal: 'المجموع الفرعي',
    view: 'عرض السلة',
    continue: 'متابعة التسوق',
    each: (price: string) => `${price} للقطعة`,
    unavailable: 'لم يعد متوفرًا',
    summary: 'ملخص الطلب',
    items: (count: number) => `المنتجات (${count})`,
    removeUnavailable: 'يرجى إزالة المنتجات غير المتوفرة للمتابعة.',
    checkout: 'متابعة الطلب',
    checkoutNamed: (total: string) => `متابعة الطلب، المجموع ${total}`,
    payOnDelivery: 'تدفعون نقدًا عند استلام الطلب.',
    delivery: 'التوصيل',
    free: 'مجاني',
    freeFrom: (from: string, missing: string) => `التوصيل مجاني ابتداءً من ${from}: بقي ${missing}`,
  },
  checkout: {
    title: 'إتمام الطلب',
    enterName: 'أدخلوا اسمكم',
    enterPhone: 'أدخلوا رقم هاتف، مثال: 06 12 34 56 78',
    enterCity: 'أدخلوا مدينتكم',
    enterAddress: 'أدخلوا عنوان التوصيل',
    details: 'معلومات التوصيل',
    fullName: 'الاسم الكامل',
    phone: 'رقم الهاتف',
    phoneHint: 'نتصل بكم لتأكيد الطلب قبل شحنه',
    city: 'المدينة',
    cityPlaceholder: 'مثال: الدار البيضاء',
    address: 'العنوان',
    note: 'ملاحظة للتوصيل (اختيارية)',
    notePlaceholder: 'مثال: اتصلوا بي عند الوصول',
    yourOrder: 'طلبكم',
    items: 'المنتجات',
    toPay: 'المبلغ المستحق عند الاستلام',
    notPlaced: 'لم يتم تسجيل الطلب',
    place: 'إتمام الطلب',
    placeShort: 'إتمام الطلب',
    placeNamed: (total: string) => `إتمام الطلب، المجموع ${total}`,
    nothingNow: 'الدفع عند الاستلام: لا شيء تدفعونه الآن.',
  },
  order: {
    documentTitle: (number: string) => `الطلب ${number}`,
    thanks: (firstName: string) => `شكرًا لكم، ${isolate(firstName)}!`,
    placedBefore: 'تم تسجيل طلبكم رقم ',
    placedAfter: ' بنجاح.',
    next: (phone: string, city: string, total: string) =>
      `سنتصل بكم على الرقم ${ltr(phone)} لتأكيد الطلب، ثم نوصله إلى ${isolate(city)}. تدفعون ${total} نقدًا عند الاستلام. احتفظوا برقم الطلب لتتبعه.`,
    continue: 'متابعة التسوق',
    track: 'تتبع طلب',
    trackTitle: 'تتبع طلب',
    enterNumber: 'أدخلوا رقم الطلب، مثال: TS-7K3F9Q',
    enterPhone: 'أدخلوا رقم الهاتف المستعمل في الطلب',
    number: 'رقم الطلب',
    phone: 'رقم الهاتف',
    show: 'عرض طلبي',
    orderTitle: (number: string) => `الطلب ${number}`,
    placedOn: (date: string) => `تم تسجيله في ${date}`,
    ended: (status: string) => `حالة هذا الطلب: ${status}.`,
    status: {
      NEW: 'تم الاستلام',
      CONFIRMED: 'تم التأكيد',
      SHIPPED: 'في الطريق',
      DELIVERED: 'تم التسليم',
      CANCELLED: 'ملغى',
      RETURNED: 'مرتجع',
    },
    delivery: 'التوصيل',
    free: 'مجاني',
    toPay: 'المبلغ المستحق عند الاستلام',
    deliveryTo: (name: string, address: string, city: string) => `التوصيل إلى ${isolate(name)}، ${isolate(address)}، ${isolate(city)}`,
  },
  notFound: {
    title: 'الصفحة غير موجودة',
    text: 'هذه الصفحة غير موجودة، أو لم يعد المنتج معروضًا للبيع.',
    back: 'العودة إلى المتجر',
  },
}

// The `common` texts a shopper can meet; the others (save, delete...) belong to the staff area
const common: Partial<typeof fr.common> = {
  total: 'المجموع',
  was: 'السعر السابق ',
  loading: 'جارٍ التحميل…',
  couldNotLoad: (message: string) => `تعذر التحميل: ${message}`,
  loadFailedTitle: 'تعذر التحميل',
  somethingWentWrong: 'حدث خطأ ما',
  unexpectedError: 'خطأ غير متوقع',
  fixFields: 'يرجى تصحيح الحقول المشار إليها',
  requestFailed: (status: number) => `فشل الطلب (${status})`,
  free: 'مجاني',
  uncategorized: 'بدون فئة',
}

export const ar = { shop, common }
