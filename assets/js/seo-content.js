/* نصوص محركات البحث لكل صفحة: العنوان (title) والوصف (desc) وعنوان الصفحة (h1) والمقدمة (lead) والشرح أسفل المنتجات (body).
   names: الاسم في لوحة التحكم وقت كتابة النص. إذا تغير الاسم من اللوحة يظهر الاسم الجديد بدل h1 وtitle هنا.
   في body: سطر يبدأ بـ ## عنوان فرعي، و[نص](مسار) رابط داخلي.
   بعد أي تعديل: node scripts/build-seo.mjs */
export const UPDATED = '2027-01-01';

export const HOME = {
  /* يُستخدم title وdesc هنا فقط ما دام النص في «إعدادات SEO» باللوحة هو النص الافتراضي التالي */
  defaults: {
    title_ar: '2M COLLECTION | إكسسوارات نسائية وموضة', title_en: "2M COLLECTION | Women's accessories and fashion",
    desc_ar: 'إكسسوارات نسائية وشنط وساعات ونظارات شمسية وإيشاربات ولانجيري، قطاعي وجملة، مع الشحن لمحافظات مصر.',
    desc_en: "Women's accessories, handbags, watches, sunglasses, scarves and lingerie, retail and wholesale, shipped across Egypt."
  },
  ar: {
    title: 'إكسسوارات حريمي وشنط أونلاين في مصر | 2M COLLECTION',
    desc: 'تسوق إكسسوارات حريمي وشنط وساعات ونظارات شمس وطرح ولانجيري أونلاين في مصر، قطاعي وجملة، مع الشحن للمحافظات وتكلفة توصيل واضحة قبل تأكيد الطلب.',
    body: `## إكسسوارات حريمي أونلاين في مصر
2M COLLECTION متجر مصري متخصص في [الإكسسوارات النسائية](c/accessories) والموضة: [خواتم](c/rings) و[سلاسل وكوليهات](c/necklaces) و[أساور وغوايش](c/bracelets) و[حلقان](c/earrings) و[أطقم إكسسوارات](c/sets)، ومعها أقسام [الشنط الحريمي](c/bags) و[الساعات](c/watches) و[النظارات الشمسية](c/sunglasses) و[الإيشاربات والطرح](c/scarves) و[اللانجيري](c/lingerie).

## إكسسوارات جملة وقطاعي
يمكن شراء قطعة واحدة بسعر القطاعي. والمنتج الذي له سعر جملة يظهر سعره والحد الأدنى للكمية في صفحته، ويُطبق تلقائيًا في السلة دون تسجيل حساب تاجر. التفاصيل في صفحة [إكسسوارات حريمي جملة](wholesale).

## الهرم والجيزة وباقي المحافظات
الطلب أونلاين بالكامل، سواء كان العنوان في الهرم أو فيصل أو أي منطقة في الجيزة والقاهرة أو في محافظة أخرى. تظهر تكلفة الشحن حسب المحافظة قبل تأكيد الطلب، وتفاصيلها في صفحة [الشحن والتوصيل](page/shipping)، وشروط الإرجاع في صفحة [الاستبدال والاسترجاع](page/returns).`
  },
  en: {
    title: "Women's Accessories & Handbags in Egypt | 2M COLLECTION",
    desc: "Shop women's accessories, handbags, watches, sunglasses, hijabs and lingerie online in Egypt. Retail and wholesale, with shipping costs shown before you order.",
    body: `## Women's accessories online in Egypt
2M COLLECTION is an Egyptian store for [women's accessories](c/accessories) and fashion: [rings](c/rings), [necklaces](c/necklaces), [bracelets and bangles](c/bracelets), [earrings](c/earrings) and [jewellery sets](c/sets), alongside [handbags](c/bags), [women's watches](c/watches), [sunglasses](c/sunglasses), [scarves and hijabs](c/scarves) and [lingerie](c/lingerie).

## Retail and wholesale accessories
Buy a single piece at the retail price. When a product has a wholesale price, its page shows that price and the minimum quantity, and the cart applies it automatically with no trader account. See [wholesale women's accessories](wholesale).

## Haram, Giza and every other governorate
Ordering is fully online, whether your address is in Al Haram, Faisal or elsewhere in Giza and Cairo, or in another governorate. The shipping cost for your governorate appears before you confirm. Read more about [shipping](page/shipping) and [exchanges and returns](page/returns).`
  }
};

export const PAGES = {
  shop: {
    ar: { title: 'كل المنتجات: إكسسوارات وشنط حريمي أونلاين | 2M COLLECTION', h1: 'كل المنتجات', desc: 'كل منتجات 2M COLLECTION في صفحة واحدة: إكسسوارات حريمي وشنط وساعات ونظارات وطرح ولانجيري، مع تصفية بالقسم والسعر واللون والمقاس والشحن داخل مصر.', lead: 'كل الإكسسوارات والشنط والساعات والنظارات والطرح واللانجيري في مكان واحد، مع تصفية حسب القسم والسعر واللون والمقاس.' },
    en: { title: "All Products: Women's Accessories & Bags | 2M COLLECTION", h1: 'All products', desc: "Every 2M COLLECTION product on one page: women's accessories, handbags, watches, sunglasses, scarves and lingerie. Filter by category, price, colour and size.", lead: 'Accessories, handbags, watches, sunglasses, scarves and lingerie in one place, with filters for category, price, colour and size.' }
  },
  contact: {
    ar: { title: 'تواصل معنا: هاتف وواتساب المتجر | 2M COLLECTION', h1: 'تواصل معنا', desc: 'رقم هاتف وواتساب 2M COLLECTION للاستفسار عن الإكسسوارات والشنط والطرح وأسعار الجملة ومتابعة الطلبات، لعملاء الهرم والجيزة والقاهرة وكل محافظات مصر.', lead: 'للاستفسار عن منتج أو طلب جملة أو متابعة شحنة، يمكن التواصل بالهاتف أو واتساب من أي محافظة.' },
    en: { title: 'Contact Us: Phone and WhatsApp | 2M COLLECTION', h1: 'Contact us', desc: 'Call or WhatsApp 2M COLLECTION about accessories, handbags, scarves, wholesale prices or an order, from Al Haram, Giza, Cairo or any governorate in Egypt.', lead: 'Call or message us on WhatsApp from any governorate about a product, a wholesale order or a delivery.' }
  },
  wholesale: {
    ar: {
      title: 'إكسسوارات حريمي جملة وقطاعي في مصر | 2M COLLECTION', h1: 'إكسسوارات حريمي جملة وقطاعي',
      desc: 'إكسسوارات حريمي جملة في مصر من 2M COLLECTION: سعر الجملة والحد الأدنى مكتوبان في صفحة المنتج ويُطبقان تلقائيًا في السلة، دون حساب تاجر.',
      lead: 'لأصحاب المحلات وصفحات البيع أونلاين ولمن يشتري كمية: سعر الجملة واضح في صفحة المنتج، ويُحسب تلقائيًا.',
      body: `## كيف يعمل سعر الجملة؟
- المنتج الذي له سعر جملة يظهر تحته سعر القطعة والحد الأدنى للكمية.
- عند الوصول إلى الحد الأدنى من نفس المنتج يتغير السعر في السلة تلقائيًا.
- لا حاجة إلى تسجيل حساب تاجر أو كود خاص.
- يبقى الشراء بالقطعة متاحًا بسعر القطاعي.

## ما الأقسام المتاحة؟
يمكن تصفح [الإكسسوارات النسائية](c/accessories) من [خواتم](c/rings) و[سلاسل](c/necklaces) و[أساور](c/bracelets) و[حلقان](c/earrings) و[أطقم](c/sets)، وكذلك [الشنط](c/bags) و[الطرح والإيشاربات](c/scarves) و[الساعات](c/watches) و[النظارات الشمسية](c/sunglasses) و[اللانجيري](c/lingerie). سعر الجملة يُحدد لكل منتج على حدة، لذلك يُرجى مراجعة صفحة المنتج.

## لو كانت البداية مشروع بيع إكسسوارات
الأفضل البدء بتشكيلة صغيرة ومتنوعة بسعر القطاعي لمعرفة ما يطلبه العملاء، ثم طلب الكمية من الموديلات التي تتحرك فعلًا. وحساب التكلفة يشمل سعر القطعة ونصيبها من الشحن والتغليف، قبل تحديد سعر البيع.

## الشحن للهرم والجيزة والمحافظات
الطلب أونلاين من الهرم وفيصل والجيزة والقاهرة وباقي المحافظات، وتظهر تكلفة [الشحن](page/shipping) قبل التأكيد. وللكميات أو الاستفسار عن موديل معين يمكن [التواصل معنا](contact) على واتساب.`
    },
    en: {
      title: "Wholesale Women's Accessories in Egypt | 2M COLLECTION", h1: "Wholesale and retail women's accessories",
      desc: "Wholesale women's accessories in Egypt from 2M COLLECTION. The wholesale price and minimum quantity are on the product page and apply automatically in the cart.",
      lead: 'For shop owners, online resellers and anyone buying in quantity: the wholesale price is on the product page and is calculated for you.',
      body: `## How wholesale pricing works
- A product with a wholesale price shows the price per piece and the minimum quantity.
- Once you reach the minimum for that product, the cart price changes automatically.
- You do not need a trader account or a special code.
- You can still buy a single piece at the retail price.

## Which categories are included?
Browse [women's accessories](c/accessories), including [rings](c/rings), [necklaces](c/necklaces), [bracelets](c/bracelets), [earrings](c/earrings) and [sets](c/sets), as well as [handbags](c/bags), [scarves and hijabs](c/scarves), [watches](c/watches), [sunglasses](c/sunglasses) and [lingerie](c/lingerie). Wholesale prices are set per product, so please check the product page.

## Starting an accessories business
Begin with a small, varied selection at retail prices to learn what your customers ask for, then order quantities of the designs that sell. Include each piece's share of shipping and packaging in your cost before you set a selling price.

## Shipping to Haram, Giza and beyond
Order online from Al Haram, Faisal, Giza, Cairo or any other governorate. The [shipping](page/shipping) cost appears before you confirm. For quantities or a specific design, [contact us](contact) on WhatsApp.`
    }
  },
  'page/shipping': {
    ar: { title: 'الشحن والتوصيل لمحافظات مصر | 2M COLLECTION', desc: 'مناطق الشحن وتكلفته ومدة التوصيل لطلبات 2M COLLECTION في القاهرة والجيزة وباقي محافظات مصر، وطريقة متابعة الطلب وما يجب فعله عند التأخير.' },
    en: { title: 'Shipping and Delivery in Egypt | 2M COLLECTION', desc: 'Delivery areas, shipping costs and delivery times for 2M COLLECTION orders in Cairo, Giza and other Egyptian governorates, plus how to track your order.' }
  },
  'page/returns': {
    ar: { title: 'الاستبدال والاسترجاع خلال 14 يومًا | 2M COLLECTION', desc: 'شروط استبدال واسترجاع منتجات 2M COLLECTION خلال 14 يومًا من الاستلام، و30 يومًا للمنتج المعيب، وطريقة تقديم الطلب ومدة استرداد المبلغ.' },
    en: { title: 'Exchanges and Returns within 14 Days | 2M COLLECTION', desc: 'How to exchange or return a 2M COLLECTION order within 14 days of delivery, or 30 days for a defective product, and when your refund is paid.' }
  },
  'page/privacy': {
    ar: { title: 'سياسة الخصوصية وحماية البيانات | 2M COLLECTION', desc: 'البيانات التي يحتاجها متجر 2M COLLECTION لتنفيذ الطلب، وكيف تُستخدم وتُحفظ، ومن يطلع عليها، وطريقة طلب تصحيحها أو حذفها.' },
    en: { title: 'Privacy Policy and Your Data | 2M COLLECTION', desc: 'What data 2M COLLECTION needs to handle your order, how it is used and stored, who can see it, and how to ask us to correct or delete it.' }
  },
  'page/terms': {
    ar: { title: 'الشروط والأحكام للشراء من المتجر | 2M COLLECTION', desc: 'شروط الشراء من متجر 2M COLLECTION: الأسعار بالجنيه المصري، وسعر الجملة، وطرق الدفع، وتأكيد الطلب وإلغاؤه وفق القوانين المصرية.' },
    en: { title: 'Terms and Conditions of Purchase | 2M COLLECTION', desc: 'The terms for buying from 2M COLLECTION: prices in Egyptian pounds, wholesale pricing, payment, and confirming or cancelling an order under Egyptian law.' }
  }
};

export const CATEGORIES = {
  accessories: {
    names: ['الإكسسوارات النسائية', "Women's accessories"],
    ar: {
      title: 'إكسسوارات حريمي أونلاين في مصر | 2M COLLECTION', h1: 'إكسسوارات حريمي',
      desc: 'إكسسوارات حريمي أونلاين في مصر: خواتم وسلاسل وكوليهات وأساور وغوايش وحلقان وأطقم كاملة، للشراء بالقطعة أو بالجملة مع الشحن للمحافظات.',
      lead: 'خواتم وسلاسل وأساور وحلقان وأطقم إكسسوارات نسائية، بالقطعة أو بسعر الجملة.',
      body: `## اختيار الإكسسوارات حسب المناسبة
للشغل والجامعة تكفي قطع صغيرة وخفيفة مثل [حلق](c/earrings) ناعم و[سلسلة](c/necklaces) رفيعة. وللأفراح والسهرات تكون قطعة واحدة بارزة هي محور الإطلالة، مثل كوليه كبير أو [غوايش](c/bracelets) عريضة، مع إبقاء باقي القطع هادئة.

## تنسيق الألوان
الذهبي يناسب البيج والبني والنبيتي والأخضر الزيتي، والفضي يناسب الأسود والرمادي والأزرق. ولتوفير الوقت يمكن اختيار [طقم إكسسوارات](c/sets) قطعه متناسقة من البداية.

## الحفاظ على لون الإكسسوارات
يُفضل إبعادها عن الماء والعطور والكريمات، ومسحها بقطعة قماش جافة بعد اللبس، وحفظ كل قطعة وحدها في كيس أو علبة مغلقة.`
    },
    en: {
      title: "Women's Accessories Online in Egypt | 2M COLLECTION", h1: "Women's accessories",
      desc: "Shop women's accessories online in Egypt: rings, necklaces, bracelets, bangles, earrings and matching sets. Buy one piece or order wholesale.",
      lead: "Rings, necklaces, bracelets, earrings and matching sets, by the piece or at wholesale prices.",
      body: `## Choosing accessories for the occasion
For work or university, small and light pieces such as simple [earrings](c/earrings) and a fine [necklace](c/necklaces) are enough. For weddings and evenings, let one piece lead, such as a statement necklace or wide [bangles](c/bracelets), and keep the rest quiet.

## Matching colours
Gold tones suit beige, brown, burgundy and olive. Silver tones suit black, grey and blue. To save time, choose a [jewellery set](c/sets) that already matches.

## Keeping the colour
Keep pieces away from water, perfume and creams, wipe them with a dry cloth after wearing, and store each one separately in a closed pouch or box.`
    }
  },
  rings: {
    names: ['خواتم', 'Rings'],
    ar: {
      title: 'خواتم حريمي أونلاين في مصر | 2M COLLECTION', h1: 'خواتم حريمي',
      desc: 'خواتم حريمي أونلاين في مصر للبس اليومي والسهرات، مع طريقة معرفة مقاس الخاتم في البيت، وشراء بالقطعة أو بالجملة والشحن للمحافظات.',
      lead: 'خواتم نسائية للبس اليومي والمناسبات، مع السعر والمقاس في صفحة كل خاتم.',
      body: `## طريقة معرفة مقاس الخاتم في البيت
يُلف خيط أو شريط ورق حول الإصبع، وتُعلَّم نقطة التقائه ثم يُقاس طوله بالمسطرة بالملليمتر. هذا هو محيط الإصبع، ويُقارن بالمقاس المكتوب في صفحة المنتج. يُفضل القياس آخر النهار لأن حجم الأصابع يزيد قليلًا.

## خاتم واحد أم أكثر؟
الخواتم الرفيعة تُلبس معًا على أصابع متجاورة، أما الخاتم الكبير فيكفي وحده. ويمكن تنسيقها مع [الأساور والغوايش](c/bracelets) من نفس اللون.`
    },
    en: {
      title: "Women's Rings Online in Egypt | 2M COLLECTION", h1: "Women's rings",
      desc: "Shop women's rings online in Egypt for everyday wear and evenings, with a simple way to measure your ring size at home. Retail and wholesale.",
      lead: "Women's rings for every day and for occasions, with the price and size on each product page.",
      body: `## Measure your ring size at home
Wrap a thread or paper strip around your finger, mark where it meets and measure the length in millimetres. That is your finger's circumference, to compare with the size on the product page. Measure at the end of the day, when fingers are slightly larger.

## One ring or several?
Thin rings work together on neighbouring fingers, while one large ring is enough by itself. Pair them with [bracelets and bangles](c/bracelets) in the same tone.`
    }
  },
  necklaces: {
    names: ['سلاسل وكوليهات', 'Necklaces'],
    ar: {
      title: 'سلاسل وكوليهات حريمي في مصر | 2M COLLECTION', h1: 'سلاسل وكوليهات حريمي',
      desc: 'سلاسل حريمي وكوليهات وتشوكر أونلاين في مصر، مع دليل أطوال السلاسل وما يناسب كل فتحة رقبة، قطاعي وجملة والشحن للمحافظات.',
      lead: 'سلاسل رفيعة وكوليهات للسهرة، بالقطعة أو بالجملة.',
      body: `## دليل أطوال السلاسل
- من 35 إلى 40 سم: تشوكر قريب من الرقبة.
- حوالي 45 سم: عند عظمة الترقوة، وهو الأنسب لأغلب الملابس.
- من 50 إلى 60 سم: فوق الصدر، ويناسب البلوزات المقفولة.
- أطول من 70 سم: مناسب للبس فوق الفساتين والحجاب.

## السلسلة مع الحجاب
مع [الطرحة](c/scarves) تظهر السلاسل الطويلة أو الكوليه العريض فوق الملابس أفضل من السلاسل القصيرة. ومع الفتحة السبعة يناسب كوليه بدلاية ينزل في نفس الاتجاه. ويمكن إكمال الإطلالة بـ[حلقان](c/earrings) بنفس اللون.`
    },
    en: {
      title: "Women's Necklaces Online in Egypt | 2M COLLECTION", h1: "Women's necklaces",
      desc: "Shop women's necklaces, chains and chokers online in Egypt, with a length guide and tips for each neckline. Retail and wholesale, shipped by governorate.",
      lead: 'Fine chains and statement necklaces, by the piece or wholesale.',
      body: `## Necklace length guide
- 35 to 40 cm: a choker, close to the neck.
- About 45 cm: at the collarbone, which suits most outfits.
- 50 to 60 cm: above the chest, good with high necklines.
- Over 70 cm: worn over dresses and with a hijab.

## Necklaces with a hijab
With a [hijab](c/scarves), a long chain or a wide necklace worn over clothing shows better than a short one. With a V-neck, choose a pendant that follows the same line. Finish the look with [earrings](c/earrings) in the same tone.`
    }
  },
  bracelets: {
    names: ['أساور وغوايش', 'Bracelets and bangles'],
    ar: {
      title: 'أساور وغوايش حريمي في مصر | 2M COLLECTION', h1: 'أساور وغوايش حريمي',
      desc: 'أساور حريمي وغوايش وإنسيالات أونلاين في مصر، مع طريقة قياس المعصم واختيار مقاس الغويشة، للشراء بالقطعة أو بالجملة.',
      lead: 'أساور وغوايش نسائية للبس اليومي والأفراح، بالقطعة أو بالجملة.',
      body: `## كيف أعرف مقاسي؟
للأسورة والإنسيال: يُقاس محيط المعصم ويُضاف من 1 إلى 2 سم للراحة. وللغويشة المقفولة: تُضم أصابع اليد مع الإبهام ويُقاس أعرض جزء من الكف، لأن الغويشة تمر منه أولًا.

## تنسيق الغوايش والأساور
يمكن لبس أكثر من غويشة رفيعة معًا، أو غويشة عريضة وحدها. ومع [ساعة اليد](c/watches) تكفي أسورة ناعمة بجانبها حتى لا تحتك بها.`
    },
    en: {
      title: "Women's Bracelets & Bangles in Egypt | 2M COLLECTION", h1: "Women's bracelets and bangles",
      desc: "Shop women's bracelets and bangles online in Egypt, with an easy guide to measuring your wrist and choosing the right bangle size. Retail and wholesale.",
      lead: "Women's bracelets and bangles for every day and for weddings, by the piece or wholesale.",
      body: `## Finding your size
For a bracelet, measure around your wrist and add 1 to 2 cm for comfort. For a closed bangle, bring your thumb and fingers together and measure the widest part of your hand, because the bangle has to pass over it.

## Wearing them together
Wear several thin bangles together, or one wide bangle alone. Next to a [watch](c/watches), one light bracelet is enough and avoids scratches.`
    }
  },
  earrings: {
    names: ['حلقان', 'Earrings'],
    ar: {
      title: 'حلقان حريمي أونلاين في مصر | 2M COLLECTION', h1: 'حلقان حريمي',
      desc: 'حلقان حريمي أونلاين في مصر للبس اليومي والسهرات، مع نصائح لاختيار الحلق المناسب لشكل الوجه والبشرة الحساسة، قطاعي وجملة.',
      lead: 'حلقان نسائية ناعمة وطويلة، بالقطعة أو بالجملة.',
      body: `## الحلق المناسب لشكل الوجه
الحلق الطويل يعطي الوجه المستدير طولًا، والحلق الدائري يخفف حدة الوجه المربع، والوجه البيضاوي يناسبه أغلب الأشكال. والحلق الصغير القريب من الأذن هو الأسهل للبس اليومي.

## للبشرة الحساسة
يُرجى مراجعة الخامة في وصف المنتج، وسؤالنا على [واتساب](contact) إذا لم تكن مكتوبة. ويُفضل تجربة الحلق لمدة قصيرة في أول مرة ومسح السن قبل اللبس.

يمكن أيضًا تصفح [السلاسل والكوليهات](c/necklaces) لاختيار قطعة بنفس اللون.`
    },
    en: {
      title: "Women's Earrings Online in Egypt | 2M COLLECTION", h1: "Women's earrings",
      desc: "Shop women's earrings online in Egypt for daily wear and evenings, with tips on choosing a shape for your face and for sensitive skin. Retail and wholesale.",
      lead: 'Small and long earrings, by the piece or wholesale.',
      body: `## Earrings for your face shape
Long earrings add length to a round face, round shapes soften a square face, and most styles suit an oval face. Small earrings close to the ear are the easiest to wear every day.

## Sensitive skin
Check the material in the product description, and [ask us](contact) on WhatsApp if it is not listed. Wear a new pair for a short time first and wipe the posts before use.

You can also browse [necklaces](c/necklaces) for a piece in the same tone.`
    }
  },
  sets: {
    names: ['أطقم إكسسوارات', 'Jewellery sets'],
    ar: {
      title: 'أطقم إكسسوارات حريمي في مصر | 2M COLLECTION', h1: 'أطقم إكسسوارات حريمي',
      desc: 'أطقم إكسسوارات حريمي متناسقة أونلاين في مصر للأفراح والسهرات والهدايا، للشراء بالقطعة أو بالجملة، مع الشحن للمحافظات.',
      lead: 'أطقم قطعها متناسقة من البداية، للمناسبات والهدايا.',
      body: `## متى يكون الطقم أفضل من القطع المنفصلة؟
الطقم أسهل للأفراح والسهرات لأن القطع بنفس اللون والتصميم. ويمكن لبس قطعه منفصلة في باقي الأيام، مثل الحلق وحده في الشغل.

## طقم إكسسوارات هدية
عند عدم معرفة مقاس الخاتم، يكون الطقم المكون من سلسلة وحلق أسهل في الاختيار. ويُفضل اختيار اللون الذي تلبسه صاحبة الهدية عادة، ذهبي أو فضي. عدد القطع ومكونات الطقم مكتوبة في صفحة كل منتج.

ولاختيار قطعة واحدة: [خواتم](c/rings) أو [أساور وغوايش](c/bracelets).`
    },
    en: {
      title: "Women's Jewellery Sets in Egypt | 2M COLLECTION", h1: "Women's jewellery sets",
      desc: "Shop matching women's jewellery and accessory sets online in Egypt for weddings, evenings and gifts. Buy one set or order wholesale.",
      lead: 'Pieces that already match, for occasions and gifts.',
      body: `## When is a set better than separate pieces?
A set is easier for weddings and evenings because every piece shares the same tone and design. You can still wear the pieces separately, such as the earrings alone for work.

## Giving a set as a gift
If you do not know her ring size, a necklace and earring set is an easier choice. Pick the tone she usually wears, gold or silver. Each product page lists what is in the set.

For a single piece, see [rings](c/rings) or [bracelets and bangles](c/bracelets).`
    }
  },
  bags: {
    names: ['الشنط', 'Handbags'],
    ar: {
      title: 'شنط حريمي أونلاين في مصر | 2M COLLECTION', h1: 'شنط حريمي',
      desc: 'شنط حريمي أونلاين في مصر: دليل اختيار شنطة كروس أو شنطة يد أو شنطة كتف حسب الاستخدام والمقاس، مع أسعار قطاعي وجملة والشحن للمحافظات.',
      lead: 'شنط نسائية للخروج والشغل والمناسبات، بالقطعة أو بالجملة.',
      body: `## كروس أم شنطة يد أم شنطة كتف؟
- شنطة كروس: خفيفة وتترك اليدين حرتين، ومناسبة للمشاوير والمواصلات.
- شنطة كتف كبيرة: للشغل والجامعة، عند الحاجة إلى حمل أوراق أو كشكول.
- شنطة يد صغيرة أو كلتش: للأفراح والسهرات.

## قبل اختيار المقاس
يُرجى مراجعة أبعاد الشنطة في صفحة المنتج ومقارنتها بأكبر شيء يوضع فيها عادة، مثل الموبايل أو التابلت، والانتباه إلى طول الحمالة وهل يمكن تعديلها.

## ألوان سهلة التنسيق
الأسود والبيج والبني تناسب أغلب الملابس. ويمكن تنسيق لون الشنطة مع [الطرحة](c/scarves) أو مع لون [الإكسسوارات](c/accessories).`
    },
    en: {
      title: "Women's Handbags Online in Egypt | 2M COLLECTION", h1: "Women's handbags",
      desc: "Shop women's handbags online in Egypt. Compare crossbody, shoulder and evening bags by use and size. Retail and wholesale prices, shipped by governorate.",
      lead: "Women's bags for going out, work and occasions, by the piece or wholesale.",
      body: `## Crossbody, shoulder bag or clutch?
- Crossbody bag: light and hands-free, good for errands and commuting.
- Large shoulder bag: for work or university, when you carry papers or a notebook.
- Small handbag or clutch: for weddings and evenings.

## Before you choose a size
Check the dimensions on the product page against the largest item you usually carry, such as a phone or tablet, and look at the strap length and whether it adjusts.

## Easy colours
Black, beige and brown go with most outfits. You can match the bag to your [scarf](c/scarves) or to the tone of your [accessories](c/accessories).`
    }
  },
  lingerie: {
    names: ['اللانجيري', 'Lingerie'],
    ar: {
      title: 'لانجيري حريمي أونلاين في مصر | 2M COLLECTION', h1: 'لانجيري حريمي',
      desc: 'لانجيري حريمي أونلاين في مصر مع طريقة أخذ المقاس الصحيح والعناية بالقطع، وسياسة استبدال واضحة قبل الشراء، قطاعي وجملة.',
      lead: 'لانجيري نسائي مع توضيح المقاسات والألوان في صفحة كل منتج.',
      body: `## اختيار المقاس الصحيح
يُقاس محيط الصدر والوسط والأرداف بشريط قياس دون شد، وتُقارن الأرقام بالمقاس المكتوب في صفحة المنتج. وإذا كان القياس بين مقاسين فالأكبر أريح غالبًا. وللمساعدة يمكن [التواصل معنا](contact).

## العناية باللانجيري
الغسيل اليدوي بماء بارد ومنظف خفيف يحافظ على الدانتيل والساتان، مع التجفيف بعيدًا عن الشمس المباشرة وتجنب الكي على الدانتيل.

## قبل الشراء
حفاظًا على النظافة والصحة، لا يُستبدل اللانجيري بعد فتح تغليفه إلا عند وجود عيب أو خطأ في الطلب. التفاصيل في صفحة [الاستبدال والاسترجاع](page/returns).`
    },
    en: {
      title: "Women's Lingerie Online in Egypt | 2M COLLECTION", h1: "Women's lingerie",
      desc: "Shop women's lingerie online in Egypt, with a simple guide to measuring your size, care tips and a clear exchange policy. Retail and wholesale.",
      lead: "Women's lingerie with sizes and colours shown on each product page.",
      body: `## Finding the right size
Measure your bust, waist and hips with a tape, without pulling, and compare the numbers with the size on the product page. If you are between two sizes, the larger one is usually more comfortable. [Contact us](contact) if you need help.

## Care
Hand washing in cold water with a mild detergent protects lace and satin. Dry away from direct sun and do not iron lace.

## Before you buy
For hygiene reasons, lingerie cannot be exchanged once its packaging is opened, unless there is a defect or a mistake in the order. See [exchanges and returns](page/returns).`
    }
  },
  scarves: {
    names: ['الإيشاربات والطرح', 'Scarves & Hijabs'],
    ar: {
      title: 'طرح وإيشاربات حريمي في مصر | 2M COLLECTION', h1: 'طرح وإيشاربات حريمي',
      desc: 'طرح حجاب وإيشاربات حريمي أونلاين في مصر: الفرق بين الشيفون والقطن والستان وأي خامة تناسب كل وقت، مع أسعار قطاعي وجملة والشحن للمحافظات.',
      lead: 'طرح حجاب وإيشاربات نسائية لكل يوم وللمناسبات، بالقطعة أو بالجملة.',
      body: `## الفرق بين خامات الطرح
- طرح شيفون: خفيفة ومنسدلة، وتحتاج غالبًا إلى بندانة تحتها.
- طرح قطن: ثابتة وتسمح بالتهوية، ومناسبة للصيف والاستخدام اليومي.
- إيشارب ستان أو حرير: لامع، ويناسب السهرات أو الربط على الشنطة والرقبة.
- طرح كريب: وزنها متوسط ولا تظهر عليها التجاعيد بسرعة.

خامة كل طرحة ومقاسها في صفحة المنتج.

## اختيار اللون
الألوان المحايدة مثل البيج والكشمير والأسود سهلة التنسيق، والطرحة المنقوشة تناسب الملابس السادة. ويمكن إكمالها بـ[نظارة شمسية](c/sunglasses) أو [سلسلة طويلة](c/necklaces).`
    },
    en: {
      title: "Scarves & Hijabs Online in Egypt | 2M COLLECTION", h1: 'Scarves and hijabs',
      desc: 'Shop scarves and hijabs online in Egypt. Compare chiffon, cotton, satin and crepe and choose the right fabric for the season. Retail and wholesale.',
      lead: "Hijabs and women's scarves for every day and for occasions, by the piece or wholesale.",
      body: `## Comparing hijab fabrics
- Chiffon: light and flowing, usually worn with an underscarf.
- Cotton: stays in place and breathes, good for summer and daily wear.
- Satin or silk: shiny, for evenings or tied on a bag or around the neck.
- Crepe: medium weight and slow to crease.

The fabric and size of each scarf are on its product page.

## Choosing a colour
Neutrals such as beige, camel and black are easy to match, and a printed scarf suits plain outfits. Add [sunglasses](c/sunglasses) or a [long necklace](c/necklaces).`
    }
  },
  watches: {
    names: ['ساعات نسائية', "Women's Watches"],
    ar: {
      title: 'ساعات حريمي أونلاين في مصر | 2M COLLECTION', h1: 'ساعات حريمي',
      desc: 'ساعات حريمي أونلاين في مصر: دليل اختيار مقاس المينا ونوع السوار المناسب للشغل أو السهرة أو كهدية، مع أسعار قطاعي وجملة.',
      lead: 'ساعات يد نسائية للبس اليومي والمناسبات والهدايا.',
      body: `## مقاس الساعة المناسب
المينا من 26 إلى 32 مم تناسب المعصم الرفيع والإطلالة الناعمة، ومن 34 إلى 38 مم أوضح وأقرب للكاجوال. ويُقاس محيط المعصم للتأكد من طول السوار.

## سوار معدن أم جلد؟
السوار المعدني يتحمل الاستخدام اليومي ويناسب الشغل والسهرة، والجلد أخف ويُفضل إبعاده عن الماء. بيانات الساعة ومقاومتها للماء تُراجع في صفحة المنتج.

## ساعة هدية
الساعة ذات اللون الذهبي أو الفضي الهادئ أسهل اختيار للهدية. ويمكن إضافة [أسورة](c/bracelets) بنفس اللون.`
    },
    en: {
      title: "Women's Watches Online in Egypt | 2M COLLECTION", h1: "Women's watches",
      desc: "Shop women's watches online in Egypt, with advice on dial size and strap type for work, evenings or a gift. Retail and wholesale prices.",
      lead: "Women's wrist watches for every day, occasions and gifts.",
      body: `## Choosing a dial size
Dials of 26 to 32 mm suit a slim wrist and a delicate look. Dials of 34 to 38 mm are easier to read and more casual. Measure your wrist to check the strap length.

## Metal or leather strap?
A metal strap handles daily wear and suits both work and evenings. Leather is lighter and best kept away from water. Check the product page for the watch details and water resistance.

## A watch as a gift
A simple gold or silver tone is the safest choice. You can add a [bracelet](c/bracelets) in the same tone.`
    }
  },
  sunglasses: {
    names: ['نظارات شمسية', 'Sunglasses'],
    ar: {
      title: 'نظارات شمس حريمي في مصر | 2M COLLECTION', h1: 'نظارات شمسية حريمي',
      desc: 'نظارات شمس حريمي أونلاين في مصر: اختيار الشكل المناسب للوجه وما يجب مراجعته قبل الشراء، مع أسعار قطاعي وجملة والشحن للمحافظات.',
      lead: 'نظارات شمسية نسائية، مع الصور والألوان والسعر في صفحة كل نظارة.',
      body: `## النظارة المناسبة لشكل الوجه
- الوجه المستدير: إطار مربع أو مستطيل.
- الوجه المربع: إطار دائري أو بيضاوي.
- الوجه البيضاوي: أغلب الأشكال مناسبة، ومنها الكات آي.
- الوجه الصغير: إطار متوسط بدل الأوفر سايز.

## ما الذي يُراجع قبل الشراء؟
درجة غمق العدسة لا تعني أنها تحمي من الأشعة فوق البنفسجية. يُرجى مراجعة وصف المنتج، و[سؤالنا](contact) على واتساب إذا لم تكن معلومة الحماية مكتوبة.

## تنسيق النظارة
الإطار الأسود أو البني يناسب أغلب الملابس، ويمكن تنسيق لونه مع [الشنطة](c/bags) أو [الطرحة](c/scarves).`
    },
    en: {
      title: "Women's Sunglasses Online in Egypt | 2M COLLECTION", h1: "Women's sunglasses",
      desc: "Shop women's sunglasses online in Egypt. See which frame suits your face shape and what to check before you buy. Retail and wholesale prices.",
      lead: "Women's sunglasses with photos, colours and the price on each product page.",
      body: `## Frames for your face shape
- Round face: square or rectangular frames.
- Square face: round or oval frames.
- Oval face: most shapes work, including cat-eye.
- Small face: a medium frame instead of oversized.

## What to check before you buy
A darker lens does not mean more UV protection. Check the product description, and [ask us](contact) on WhatsApp if the protection is not listed.

## Matching your sunglasses
Black or brown frames suit most outfits. You can match them to your [bag](c/bags) or [scarf](c/scarves).`
    }
  }
};

/* نص الصفحة الحالية، أو null إذا لم يُكتب لها نص (قسم جديد مثلًا) */
export const seoFor = (path, lang) => (path === '' ? HOME : path.startsWith('c/') ? CATEGORIES[path.slice(2)] : PAGES[path])?.[lang] || null;
