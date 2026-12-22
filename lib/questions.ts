/**
 * Seed content for LAABHA — original questions, written for this project.
 * 6 categories × 6 questions per category per locale. Every question has an
 * Arabic version and an English version; a match uses one locale at a time.
 * Answer index refers to the `options` array of the same locale.
 *
 * Difficulty → points: 1 → 100, 2 → 200, 3 → 300.
 */

export type Locale = "ar" | "en";

export type SeedQuestion = {
  slug: string;
  difficulty: 1 | 2 | 3;
  prompt: string;
  options: [string, string, string, string];
  answer: number; // 0..3
  explanation: string;
};

export type SeedCategory = {
  slug: string;
  ar: string;
  en: string;
  icon: string;
  questions: { ar: SeedQuestion[]; en: SeedQuestion[] };
};

export const CATEGORIES: SeedCategory[] = [
  {
    slug: "general",
    ar: "معلومات عامة",
    en: "General Knowledge",
    icon: "🧠",
    questions: {
      ar: [
        { slug: "g1", difficulty: 1, prompt: "ما هو أكبر كوكب في المجموعة الشمسية؟", options: ["المشتري", "زحل", "الأرض", "نبتون"], answer: 0, explanation: "المشتري هو أكبر الكواكب حجمًا وكتلة." },
        { slug: "g2", difficulty: 1, prompt: "كم عدد ألوان قوس قزح؟", options: ["خمسة", "ستة", "سبعة", "ثمانية"], answer: 2, explanation: "قوس قزح سبعة ألوان معروفة: أحمر إلى بنفسجي." },
        { slug: "g3", difficulty: 2, prompt: "ما هو العنصر الكيميائي الذي رمزه Fe؟", options: ["الفضة", "الحديد", "الفلور", "الفوسفور"], answer: 1, explanation: "Fe من اللاتينية Ferrum وتعني الحديد." },
        { slug: "g4", difficulty: 2, prompt: "في أي مدينة يقع برج إيفل؟", options: ["ليون", "مارسيليا", "باريس", "نيس"], answer: 2, explanation: "بُني برج إيفل في باريس عام 1889." },
        { slug: "g5", difficulty: 3, prompt: "ما هي أصغر دولة في العالم من حيث المساحة؟", options: ["موناكو", "الفاتيكان", "ناورو", "سان مارينو"], answer: 1, explanation: "الفاتيكان أصغر دولة في العالم بمساحة تقارب 0.49 كم²." },
        { slug: "g6", difficulty: 3, prompt: "ما هو الغاز الأكثر وفرة في الغلاف الجوي للأرض؟", options: ["الأكسجين", "ثاني أكسيد الكربون", "النيتروجين", "الأرجون"], answer: 2, explanation: "يشكل النيتروجين نحو 78% من الغلاف الجوي." },
      ],
      en: [
        { slug: "g1", difficulty: 1, prompt: "Which is the largest planet in the Solar System?", options: ["Jupiter", "Saturn", "Earth", "Neptune"], answer: 0, explanation: "Jupiter is the largest planet by both mass and volume." },
        { slug: "g2", difficulty: 1, prompt: "How many colours are in a rainbow?", options: ["Five", "Six", "Seven", "Eight"], answer: 2, explanation: "A rainbow has seven commonly named colours, from red to violet." },
        { slug: "g3", difficulty: 2, prompt: "Which chemical element has the symbol Fe?", options: ["Silver", "Iron", "Fluorine", "Phosphorus"], answer: 1, explanation: "Fe comes from the Latin word Ferrum, meaning iron." },
        { slug: "g4", difficulty: 2, prompt: "In which city is the Eiffel Tower located?", options: ["Lyon", "Marseille", "Paris", "Nice"], answer: 2, explanation: "The Eiffel Tower was built in Paris in 1889." },
        { slug: "g5", difficulty: 3, prompt: "What is the smallest country in the world by area?", options: ["Monaco", "Vatican City", "Nauru", "San Marino"], answer: 1, explanation: "Vatican City is the smallest country in the world, at about 0.49 km²." },
        { slug: "g6", difficulty: 3, prompt: "Which gas is most abundant in Earth's atmosphere?", options: ["Oxygen", "Carbon dioxide", "Nitrogen", "Argon"], answer: 2, explanation: "Nitrogen makes up roughly 78% of the atmosphere." },
      ],
    },
  },
  {
    slug: "football",
    ar: "كرة القدم",
    en: "Football",
    icon: "⚽",
    questions: {
      ar: [
        { slug: "f1", difficulty: 1, prompt: "كم عدد لاعبي الفريق الواحد داخل الملعب في كرة القدم؟", options: ["عشرة", "أحد عشر", "اثنا عشر", "تسعة"], answer: 1, explanation: "يتكون كل فريق من 11 لاعبًا بينهم حارس المرمى." },
        { slug: "f2", difficulty: 1, prompt: "كم دقيقة يستمر الشوط الواحد في كرة القدم؟", options: ["30 دقيقة", "40 دقيقة", "45 دقيقة", "50 دقيقة"], answer: 2, explanation: "الشوط الواحد مدته 45 دقيقة." },
        { slug: "f3", difficulty: 2, prompt: "أي دولة فازت بكأس العالم 2018؟", options: ["ألمانيا", "البرازيل", "فرنسا", "الأرجنتين"], answer: 2, explanation: "فازت فرنسا بكأس العالم 2018 في روسيا." },
        { slug: "f4", difficulty: 2, prompt: "ما اسم البطولة الأوروبية للأندية التي يُطلق عليها دوري أبطال أوروبا؟", options: ["الدوري الأوروبي", "دوري الأبطال", "كأس الاتحاد", "كأس السوبر الأوروبي"], answer: 1, explanation: "هي بطولة دوري أبطال أوروبا التي ينظمها الاتحاد الأوروبي (UEFA)." },
        { slug: "f5", difficulty: 3, prompt: "من هو اللاعب الأكثر تسجيلًا للأهداف في تاريخ كأس العالم؟", options: ["بيليه", "ليونيل ميسي", "ميروسلاف كلوزه", "رونالدو"], answer: 2, explanation: "ميروسلاف كلوزه سجل 16 هدفًا في كأس العالم." },
        { slug: "f6", difficulty: 3, prompt: "كم مرة فازت البرازيل بكأس العالم؟", options: ["ثلاث مرات", "أربع مرات", "خمس مرات", "ست مرات"], answer: 2, explanation: "فازت البرازيل بكأس العالم خمس مرات." },
      ],
      en: [
        { slug: "f1", difficulty: 1, prompt: "How many players from each team are on the pitch in football?", options: ["Ten", "Eleven", "Twelve", "Nine"], answer: 1, explanation: "Each team fields 11 players, including the goalkeeper." },
        { slug: "f2", difficulty: 1, prompt: "How many minutes long is each half in football?", options: ["30 minutes", "40 minutes", "45 minutes", "50 minutes"], answer: 2, explanation: "Each half lasts 45 minutes." },
        { slug: "f3", difficulty: 2, prompt: "Which country won the 2018 FIFA World Cup?", options: ["Germany", "Brazil", "France", "Argentina"], answer: 2, explanation: "France won the 2018 World Cup in Russia." },
        { slug: "f4", difficulty: 2, prompt: "What is the European club competition commonly called the Champions League?", options: ["Europa League", "Champions League", "FA Cup", "European Super Cup"], answer: 1, explanation: "It is the UEFA Champions League, run by UEFA." },
        { slug: "f5", difficulty: 3, prompt: "Who is the all-time top scorer in World Cup history?", options: ["Pelé", "Lionel Messi", "Miroslav Klose", "Ronaldo"], answer: 2, explanation: "Miroslav Klose scored 16 goals at World Cups." },
        { slug: "f6", difficulty: 3, prompt: "How many times has Brazil won the World Cup?", options: ["Three times", "Four times", "Five times", "Six times"], answer: 2, explanation: "Brazil has won the World Cup five times." },
      ],
    },
  },
  {
    slug: "history-geo",
    ar: "التاريخ والجغرافيا",
    en: "History & Geography",
    icon: "🌍",
    questions: {
      ar: [
        { slug: "h1", difficulty: 1, prompt: "ما هو أطول نهر في العالم؟", options: ["نهر الأمازون", "نهر النيل", "نهر المسيسيبي", "نهر اليانغتسي"], answer: 1, explanation: "يُعتبر نهر النيل أطول نهر في العالم بطول يقارب 6650 كم." },
        { slug: "h2", difficulty: 1, prompt: "ما هي عاصمة المملكة العربية السعودية؟", options: ["جدة", "الدمام", "الرياض", "مكة المكرمة"], answer: 2, explanation: "الرياض هي عاصمة المملكة العربية السعودية." },
        { slug: "h3", difficulty: 2, prompt: "في أي عام تم فتح القسطنطينية؟", options: ["1250", "1453", "1492", "1517"], answer: 1, explanation: "فُتحت القسطنطينية على يد محمد الفاتح عام 1453." },
        { slug: "h4", difficulty: 2, prompt: "ما هي أكبر قارة في العالم من حيث المساحة؟", options: ["أفريقيا", "آسيا", "أوروبا", "أمريكا الشمالية"], answer: 1, explanation: "آسيا هي أكبر قارات العالم مساحةً وسكانًا." },
        { slug: "h5", difficulty: 3, prompt: "ما اسم أعلى قمة جبلية في العالم؟", options: ["كليمنجارو", "إيفرست", "K2", "مونت بلانك"], answer: 1, explanation: "قمة إيفرست هي أعلى قمة على سطح الأرض بنحو 8849 مترًا." },
        { slug: "h6", difficulty: 3, prompt: "أي حضارة قديمة بنت أهرامات الجيزة؟", options: ["الحضارة الرومانية", "الحضارة المصرية القديمة", "الحضارة الإغريقية", "حضارة بلاد الرافدين"], answer: 1, explanation: "بنت الحضارة المصرية القديمة أهرامات الجيزة." },
      ],
      en: [
        { slug: "h1", difficulty: 1, prompt: "Which is the longest river in the world?", options: ["Amazon", "Nile", "Mississippi", "Yangtze"], answer: 1, explanation: "The Nile is generally considered the world's longest river, about 6,650 km." },
        { slug: "h2", difficulty: 1, prompt: "What is the capital of Saudi Arabia?", options: ["Jeddah", "Dammam", "Riyadh", "Makkah"], answer: 2, explanation: "Riyadh is the capital of Saudi Arabia." },
        { slug: "h3", difficulty: 2, prompt: "In which year was Constantinople conquered?", options: ["1250", "1453", "1492", "1517"], answer: 1, explanation: "Constantinople was conquered by Mehmed the Conqueror in 1453." },
        { slug: "h4", difficulty: 2, prompt: "Which is the largest continent by area?", options: ["Africa", "Asia", "Europe", "North America"], answer: 1, explanation: "Asia is the largest continent by area and population." },
        { slug: "h5", difficulty: 3, prompt: "What is the name of the highest mountain peak in the world?", options: ["Kilimanjaro", "Everest", "K2", "Mont Blanc"], answer: 1, explanation: "Mount Everest is the highest peak, about 8,849 m above sea level." },
        { slug: "h6", difficulty: 3, prompt: "Which ancient civilisation built the Pyramids of Giza?", options: ["Roman", "Ancient Egyptian", "Greek", "Mesopotamian"], answer: 1, explanation: "Ancient Egyptians built the Pyramids of Giza." },
      ],
    },
  },
  {
    slug: "movies",
    ar: "أفلام ومسلسلات",
    en: "Movies & Series",
    icon: "🎬",
    questions: {
      ar: [
        { slug: "m1", difficulty: 1, prompt: "ما اسم الفيلم الشهير الذي تدور أحداثه حول سفينة تغرق؟", options: ["تايتانيك", "افاتار", "إنسبشن", "إنترستلر"], answer: 0, explanation: "فيلم Titanic الشهير يحكي عن غرق السفينة سنة 1912." },
        { slug: "m2", difficulty: 1, prompt: "من هو «الرجل الحديدي» في مارفل؟", options: ["ستيف روجرز", "توني ستارك", "بروس واين", "بيتر باركر"], answer: 1, explanation: "الرجل الحديدي هو توني ستارك." },
        { slug: "m3", difficulty: 2, prompt: "ما اسم المسلسل السينمائي الذي يحكي عن عائلة سيئة السمعة من نيو مكسيكو؟", options: ["بريكنغ باد", "لوست", "فريندز", "ذا واير"], answer: 0, explanation: "Breaking Bad يحكي عن والتر وايت في نيو مكسيكو." },
        { slug: "m4", difficulty: 2, prompt: "في أي فيلم ظهر أول ابتسامة للشخصية الشهيرة «الجوكر» لجواكين فينيكس؟", options: ["ذا دارك نايت", "جوكر", "سويسايد سكواد", "باتمان 1989"], answer: 1, explanation: "فيلم Joker بطولة جواكين فينيكس صدر عام 2019." },
        { slug: "m5", difficulty: 3, prompt: "من هو مخرج فيلم «إنسبشن» Inception؟", options: ["ستيفن سبيلبرغ", "كريستوفر نولان", "كوينتين تارانتينو", "مارتن سكورسيزي"], answer: 1, explanation: "أخرج كريستوفر نولان فيلم Inception عام 2010." },
        { slug: "m6", difficulty: 3, prompt: "ما اسم المسلسل الشهير حول عرش من حديد ومملكة سبع؟", options: ["لعبة العروش", "ملحمة هاري بوتر", "المنزل الشديد", "روما"], answer: 0, explanation: "Game of Thrones مقتبس من روايات أغنية الجليد والنار." },
      ],
      en: [
        { slug: "m1", difficulty: 1, prompt: "Which famous film is about a ship that sinks?", options: ["Titanic", "Avatar", "Inception", "Interstellar"], answer: 0, explanation: "Titanic is about the sinking of the ship in 1912." },
        { slug: "m2", difficulty: 1, prompt: "Who is «Iron Man» in Marvel?", options: ["Steve Rogers", "Tony Stark", "Bruce Wayne", "Peter Parker"], answer: 1, explanation: "Iron Man is Tony Stark." },
        { slug: "m3", difficulty: 2, prompt: "Which series follows an infamous family in New Mexico?", options: ["Breaking Bad", "Lost", "Friends", "The Wire"], answer: 0, explanation: "Breaking Bad follows Walter White in New Mexico." },
        { slug: "m4", difficulty: 2, prompt: "In which film did Joaquin Phoenix first play the famous «Joker»?", options: ["The Dark Knight", "Joker", "Suicide Squad", "Batman 1989"], answer: 1, explanation: "Joker, starring Joaquin Phoenix, was released in 2019." },
        { slug: "m5", difficulty: 3, prompt: "Who directed the film Inception?", options: ["Steven Spielberg", "Christopher Nolan", "Quentin Tarantino", "Martin Scorsese"], answer: 1, explanation: "Christopher Nolan directed Inception in 2010." },
        { slug: "m6", difficulty: 3, prompt: "Which series is about an Iron Throne and Seven Kingdoms?", options: ["Game of Thrones", "Harry Potter", "The Wire", "Rome"], answer: 0, explanation: "Game of Thrones is based on A Song of Ice and Fire." },
      ],
    },
  },
  {
    slug: "logic",
    ar: "ألغاز ومنطق",
    en: "Riddles & Logic",
    icon: "🧩",
    questions: {
      ar: [
        { slug: "l1", difficulty: 1, prompt: "شيء إذا أخذت منه زاد. ما هو؟", options: ["الماء", "الحفرة", "الرمل", "الوقت"], answer: 1, explanation: "الحفرة تزداد اتساعًا كلما أخذت منها." },
        { slug: "l2", difficulty: 1, prompt: "ما الرقم التالي في المتسلسلة: 2، 4، 8، 16، ؟", options: ["20", "24", "32", "18"], answer: 2, explanation: "كل رقم ضعف الذي قبله: 16 × 2 = 32." },
        { slug: "l3", difficulty: 2, prompt: "كم عدد الأشهر التي تحتوي على 28 يومًا على الأقل؟", options: ["شهر واحد", "شهران", "أربعة أشهر", "كل الأشهر"], answer: 3, explanation: "كل الأشهر تحتوي على 28 يومًا على الأقل، وفبراير لديه 28 أو 29." },
        { slug: "l4", difficulty: 2, prompt: "إذا كان خمس عمال يبنون جدارًا في خمس ساعات، فكم ساعة يحتاج عشرة عمال؟", options: ["ساعتان ونصف", "خمس ساعات", "عشر ساعات", "ساعة واحدة"], answer: 0, explanation: "نصف الزمن: 2.5 ساعة." },
        { slug: "l5", difficulty: 3, prompt: "أب وأمه له أربعة أبناء: أحمد ومحمد وخالد. ما اسم الابن الرابع؟", options: ["علي", "سامي", "أب وأمه", "لا يوجد رابع"], answer: 2, explanation: "الابن الرابع هو «أب وأمه» كما ورد في نص اللغز." },
        { slug: "l6", difficulty: 3, prompt: "ما هو الشيء الذي يكتب ولا يقرأ؟", options: ["القلم", "الكتاب", "الورق", "الحاسوب"], answer: 0, explanation: "القلم يكتب لكنه لا يقرأ." },
      ],
      en: [
        { slug: "l1", difficulty: 1, prompt: "What grows the more you take from it?", options: ["Water", "A hole", "Sand", "Time"], answer: 1, explanation: "A hole gets bigger the more you take out of it." },
        { slug: "l2", difficulty: 1, prompt: "What comes next: 2, 4, 8, 16, ?", options: ["20", "24", "32", "18"], answer: 2, explanation: "Each number doubles the one before it: 16 × 2 = 32." },
        { slug: "l3", difficulty: 2, prompt: "How many months have at least 28 days?", options: ["One", "Two", "Four", "All of them"], answer: 3, explanation: "Every month has at least 28 days; February has 28 or 29." },
        { slug: "l4", difficulty: 2, prompt: "If five workers build a wall in five hours, how long do ten workers need?", options: ["2.5 hours", "5 hours", "10 hours", "1 hour"], answer: 0, explanation: "Twice the workers takes half the time: 2.5 hours." },
        { slug: "l5", difficulty: 3, prompt: "A father and mother have four sons: Ahmed, Mohammed, Khaled. What is the fourth son's name?", options: ["Ali", "Sami", "Father and mother", "There is no fourth"], answer: 2, explanation: "The fourth son is «Father and mother», as the riddle states." },
        { slug: "l6", difficulty: 3, prompt: "What can write but cannot read?", options: ["A pen", "A book", "Paper", "A computer"], answer: 0, explanation: "A pen can write but it cannot read." },
      ],
    },
  },
  {
    slug: "arab",
    ar: "ثقافة عربية",
    en: "Arab Culture",
    icon: "🕌",
    questions: {
      ar: [
        { slug: "a1", difficulty: 1, prompt: "ما هي عاصمة مصر؟", options: ["الإسكندرية", "القاهرة", "أسوان", "المنصورة"], answer: 1, explanation: "القاهرة هي عاصمة مصر." },
        { slug: "a2", difficulty: 1, prompt: "كم عدد الدول العربية الأعضاء في جامعة الدول العربية؟", options: ["18", "20", "22", "24"], answer: 2, explanation: "يبلغ عدد أعضاء جامعة الدول العربية 22 دولة." },
        { slug: "a3", difficulty: 2, prompt: "ما هو الشاعر العربي الملقب بـ«أمير الشعراء»؟", options: ["المتنبي", "أحمد شوقي", "محمود درويش", "نزار قباني"], answer: 1, explanation: "اللقب «أمير الشعراء» يُطلق على أحمد شوقي." },
        { slug: "a4", difficulty: 2, prompt: "ما هو أكبر بحر في العالم العربي؟", options: ["البحر الأحمر", "البحر الأبيض المتوسط", "الخليج العربي", "بحر العرب"], answer: 1, explanation: "البحر الأبيض المتوسط هو أكبر بحر تطل عليه دول عربية." },
        { slug: "a5", difficulty: 3, prompt: "من هو المؤرخ العربي الشهير صاحب كتاب «المقدمة»؟", options: ["ابن خلدون", "ابن بطوطة", "ابن سينا", "ابن رشد"], answer: 0, explanation: "ابن خلدون مؤلف كتاب المقدمة وأب علم الاجتماع." },
        { slug: "a6", difficulty: 3, prompt: "في أي مدينة عربية يقع جامع القرويين؟", options: ["القيروان", "فاس", "تلمسان", "الجزائر"], answer: 1, explanation: "جامع القرويين في مدينة فاس المغربية." },
      ],
      en: [
        { slug: "a1", difficulty: 1, prompt: "What is the capital of Egypt?", options: ["Alexandria", "Cairo", "Aswan", "Mansoura"], answer: 1, explanation: "Cairo is the capital of Egypt." },
        { slug: "a2", difficulty: 1, prompt: "How many member states does the Arab League have?", options: ["18", "20", "22", "24"], answer: 2, explanation: "The Arab League has 22 member states." },
        { slug: "a3", difficulty: 2, prompt: "Which Arab poet is nicknamed «The Prince of Poets»?", options: ["Al-Mutanabbi", "Ahmed Shawqi", "Mahmoud Darwish", "Nizar Qabbani"], answer: 1, explanation: "Ahmed Shawqi is known as «The Prince of Poets»." },
        { slug: "a4", difficulty: 2, prompt: "What is the largest sea bordering the Arab world?", options: ["Red Sea", "Mediterranean Sea", "Arabian Gulf", "Arabian Sea"], answer: 1, explanation: "The Mediterranean Sea is the largest sea bordering Arab countries." },
        { slug: "a5", difficulty: 3, prompt: "Who wrote the famous Arab historical work «Al-Muqaddimah»?", options: ["Ibn Khaldun", "Ibn Battuta", "Ibn Sina", "Ibn Rushd"], answer: 0, explanation: "Ibn Khaldun wrote Al-Muqaddimah and is a founder of sociology." },
        { slug: "a6", difficulty: 3, prompt: "In which Arab city is Al-Qarawiyyin Mosque located?", options: ["Kairouan", "Fez", "Tlemcen", "Algiers"], answer: 1, explanation: "Al-Qarawiyyin Mosque is in Fez, Morocco." },
      ],
    },
  },
];

export const LOCALES: Locale[] = ["ar", "en"];
export const POINTS: Record<number, number> = { 1: 100, 2: 200, 3: 300 };

export function questionCount(): { ar: number; en: number; total: number } {
  let ar = 0, en = 0;
  for (const c of CATEGORIES) { ar += c.questions.ar.length; en += c.questions.en.length; }
  return { ar, en, total: ar + en };
}
