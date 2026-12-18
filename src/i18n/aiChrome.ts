/**
 * Product Details / editor chrome for AI actions.
 * Arabic locale = Arabic only. English locale = English only.
 */
export function aiChrome(isAr: boolean) {
  return {
    short: isAr ? 'ذكاء اصطناعي' : 'AI',
    manual: isAr ? 'يدوي' : 'Manual',
    manualTitle: isAr ? 'كتابة يدوية' : 'Manual entry',
    suggestTitle: isAr
      ? 'اقتراح بالذكاء الاصطناعي من الاسم أو الصورة'
      : 'AI suggestion from name or image',
    needName: isAr ? 'أضف صورة أو اكتب اسم المنتج أولاً' : 'Add an image or type the product name first',
    needNameToast: isAr
      ? 'أضف صورة المنتج أو اكتب الاسم أولاً لتعبئة التفاصيل بالذكاء الاصطناعي'
      : 'Add a product image or type the name first to AI-fill details',
    needApi: isAr
      ? 'اقتراح الذكاء الاصطناعي يتطلب اتصال الواجهة البرمجية'
      : 'AI suggestion needs the live API connection',
    autoFill: isAr ? 'تعبئة بالذكاء الاصطناعي' : 'AI Auto-fill',
    autoFillShort: isAr ? 'تعبئة ذكية' : 'AI Fill',
    fetching: isAr ? 'جاري الجلب...' : 'Fetching...',
    filling: isAr ? 'جاري التعبئة...' : 'Filling...',
    hintReady: isAr
      ? 'استخدم زر التعبئة في الشريط العلوي — يقرأ الصورة ومنتجات المتجر السابقة'
      : 'Use the top-bar AI fill — reads the image and prior store products',
    hintNeedName: isAr
      ? 'أضف صورة أو اسماً ثم اضغط التعبئة في الشريط العلوي'
      : 'Add an image or name, then press AI fill in the top bar',
    autoFillTitle: isAr
      ? 'قراءة الصورة + منتجات المتجر السابقة لتعبئة العنوان والوسوم والوصف والسعر والعلامة'
      : 'Read image + prior store products to fill title, tags, description, price, and brand',
    titlePlaceholder: isAr ? 'مثال: اسم المنتج' : 'e.g. Product name',
    descPlaceholder: isAr
      ? 'اكتب وصف المنتج أو عبّئه من الشريط العلوي...'
      : 'Write the description or fill from the top bar...',
    appliedAll: isAr
      ? 'تم جلب البيانات الحقيقية — يمكنك التعديل ثم الحفظ'
      : 'Real details fetched — edit anything, then save',
    appliedAllWithImage: isAr
      ? 'تم جلب البيانات من الاسم والصورة — عدّل ثم احفظ'
      : 'Fetched from name + image — edit, then save',
    appliedPartial: isAr
      ? 'تم تطبيق اقتراح العنوان والوصف — احفظ المنتج عند الجاهزية'
      : 'Title and description suggestion applied — save when ready',
    fetchFailed: isAr
      ? 'تعذر الحصول على اقتراح الذكاء الاصطناعي'
      : 'Could not fetch AI suggestion',
    quota: isAr
      ? 'تم تجاوز حد استخدام الذكاء الاصطناعي لهذا المفتاح. انتظر إعادة التعيين أو حدّث مفتاح الواجهة على الخادم.'
      : 'AI quota exceeded for this key. Wait for the free-tier reset, or update GEMINI_API_KEY on the API server.',
    busy: isAr
      ? 'نموذج الذكاء الاصطناعي مشغول حالياً. حاول مرة أخرى بعد دقيقة.'
      : 'AI model is busy right now. Try again in a minute.',
    imgPromptLabel: isAr ? 'ذكاء اصطناعي · صورة من النص' : 'AI · Image from prompt',
    imgPromptSoon: isAr ? 'قريباً' : 'Coming Soon',
    imgPromptToast: isAr
      ? 'توليد صورة المنتج من النص بالذكاء الاصطناعي — قريباً'
      : 'AI product image from prompt — Coming Soon',
    imgPromptTitle: isAr
      ? 'توليد صورة بالذكاء الاصطناعي من النص — قريباً'
      : 'Generate product image from AI prompt — Coming Soon',
  };
}
