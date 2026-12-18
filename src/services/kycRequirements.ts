/**
 * KSA merchant KYC requirements — aligned with Ministry of Commerce /
 * e-commerce practice (CR, national ID, IBAN, national address, VAT).
 * Zero fake sample documents — placeholders only.
 */

export type KycBusinessType = 'establishment' | 'company' | 'freelancer' | 'nonprofit';

export type KycDocKey =
  | 'commercial_registration'
  | 'national_id_front'
  | 'iban_certificate'
  | 'national_address'
  | 'vat_certificate'
  | 'articles_of_association'
  | 'chamber_of_commerce_letter'
  | 'freelance_certificate'
  | 'association_license'
  | 'board_decision'
  | 'investment_license'
  | 'activity_license'
  | 'authorized_signatory_id';

export type KycDocSpec = {
  key: KycDocKey;
  required: boolean;
  accept: string;
  placeholder: string;
  labelEn: string;
  labelAr: string;
  hintEn: string;
  hintAr: string;
};

export type KycDocumentValue = {
  url: string;
  name?: string;
  mime?: string;
  hash?: string;
  uploadedAt?: string;
};

const DOC_BASE: Record<
  KycDocKey,
  Omit<KycDocSpec, 'required'>
> = {
  commercial_registration: {
    key: 'commercial_registration',
    accept: 'image/*,application/pdf',
    placeholder: '/images/kyc-placeholder-cr.svg',
    labelEn: 'Commercial Registration (CR)',
    labelAr: 'السجل التجاري',
    hintEn: 'Full readable scan/PDF. Valid ≥ 2 months. Activities must match what you sell online.',
    hintAr: 'نسخة واضحة كاملة (صورة أو PDF). صلاحية لا تقل عن شهرين. يجب أن تطابق الأنشطة منتجات متجرك.',
  },
  national_id_front: {
    key: 'national_id_front',
    accept: 'image/*,application/pdf',
    placeholder: '/images/kyc-placeholder-id-front.svg',
    labelEn: 'National ID',
    labelAr: 'الهوية الوطنية',
    hintEn: 'Owner National ID matching CR / freelance certificate. Original, not cropped out of focus.',
    hintAr: 'الهوية الوطنية للمالك المطابقة للسجل أو وثيقة العمل الحر. أصلية وواضحة دون قص.',
  },
  iban_certificate: {
    key: 'iban_certificate',
    accept: 'image/*,application/pdf',
    placeholder: '/images/kyc-placeholder-iban.svg',
    labelEn: 'IBAN / Bank Certificate',
    labelAr: 'شهادة الآيبان / الحساب البنكي',
    hintEn:
      'Commercial IBAN in the legal entity name (English beneficiary). Personal accounts rejected for مؤسسة / companies.',
    hintAr:
      'آيبان تجاري باسم الكيان القانوني (اسم المستفيد بالإنجليزية). الحسابات الشخصية مرفوضة للمؤسسات والشركات.',
  },
  national_address: {
    key: 'national_address',
    accept: 'image/*,application/pdf',
    placeholder: '/images/kyc-placeholder-address.svg',
    labelEn: 'National Address Certificate',
    labelAr: 'شهادة العنوان الوطني',
    hintEn: 'SPL national address matching the legal entity / CR name.',
    hintAr: 'عنوان وطني (سبل) مطابق لاسم الكيان / السجل التجاري.',
  },
  vat_certificate: {
    key: 'vat_certificate',
    accept: 'image/*,application/pdf',
    placeholder: '/images/kyc-placeholder-vat.svg',
    labelEn: 'VAT Certificate (ZATCA)',
    labelAr: 'شهادة ضريبة القيمة المضافة (هيئة الزكاة)',
    hintEn: 'Required if VAT-registered. Upload clear certificate with VAT number.',
    hintAr: 'مطلوبة إن كنت مسجلاً في ضريبة القيمة المضافة. ارفع الشهادة مع الرقم بوضوح.',
  },
  articles_of_association: {
    key: 'articles_of_association',
    accept: 'image/*,application/pdf',
    placeholder: '/images/kyc-placeholder-aoa.svg',
    labelEn: 'Articles of Association (AoA)',
    labelAr: 'عقد التأسيس',
    hintEn: 'Company AoA including partners and authorized signatory powers.',
    hintAr: 'عقد تأسيس الشركة مع الشركاء وصلاحيات المفوض بالتوقيع.',
  },
  chamber_of_commerce_letter: {
    key: 'chamber_of_commerce_letter',
    accept: 'image/*,application/pdf',
    placeholder: '/images/kyc-placeholder-chamber.svg',
    labelEn: 'Chamber of Commerce official letter',
    labelAr: 'خطاب من الغرفة التجارية',
    hintEn: 'Valid Chamber of Commerce official letter (خطاب) for the company (KSA).',
    hintAr: 'خطاب رسمي ساري من الغرفة التجارية باسم الشركة.',
  },
  freelance_certificate: {
    key: 'freelance_certificate',
    accept: 'image/*,application/pdf',
    placeholder: '/images/kyc-placeholder-freelance.svg',
    labelEn: 'Freelance Certificate',
    labelAr: 'وثيقة العمل الحر',
    hintEn: 'Valid freelance document. Some marketplaces restrict trading activities — confirm your activity is allowed.',
    hintAr: 'وثيقة عمل حر سارية. بعض المنصات تقيّد أنشطة التجارة — تأكد أن نشاطك مسموح.',
  },
  association_license: {
    key: 'association_license',
    accept: 'image/*,application/pdf',
    placeholder: '/images/kyc-placeholder-license.svg',
    labelEn: 'Association / Charity License',
    labelAr: 'ترخيص الجمعية / الجهة غير الربحية',
    hintEn: 'Official license or CR for the nonprofit entity.',
    hintAr: 'الترخيص الرسمي أو السجل للجهة غير الربحية.',
  },
  board_decision: {
    key: 'board_decision',
    accept: 'image/*,application/pdf',
    placeholder: '/images/kyc-placeholder-board.svg',
    labelEn: 'Board Formation Decision',
    labelAr: 'قرار تشكيل مجلس الإدارة',
    hintEn: 'Board decision naming authorized members.',
    hintAr: 'قرار تشكيل المجلس بأسماء الأعضاء المفوضين.',
  },
  investment_license: {
    key: 'investment_license',
    accept: 'image/*,application/pdf',
    placeholder: '/images/kyc-placeholder-invest.svg',
    labelEn: 'Investment License (foreign)',
    labelAr: 'رخصة الاستثمار (للشركات الأجنبية)',
    hintEn: 'Required for foreign companies operating in KSA.',
    hintAr: 'مطلوبة للشركات الأجنبية العاملة في المملكة.',
  },
  activity_license: {
    key: 'activity_license',
    accept: 'image/*,application/pdf',
    placeholder: '/images/kyc-placeholder-activity.svg',
    labelEn: 'Sector Activity License (if any)',
    labelAr: 'ترخيص نشاط قطاعي (إن وجد)',
    hintEn: 'e.g. Media / Food / Pharma when your activity requires a special license.',
    hintAr: 'مثل الإعلام أو الغذاء أو الدواء عند اشتراط ترخيص خاص.',
  },
  authorized_signatory_id: {
    key: 'authorized_signatory_id',
    accept: 'image/*,application/pdf',
    placeholder: '/images/kyc-placeholder-signatory.svg',
    labelEn: 'Authorized Signatory ID',
    labelAr: 'هوية المفوض بالتوقيع',
    hintEn: 'If the submitter is not the CR owner, upload the signatory ID + authority proof.',
    hintAr: 'إن لم يكن مقدّم الطلب مالك السجل، ارفع هوية المفوض وإثبات التفويض.',
  },
};

/**
 * KSA MoC / e-commerce practice:
 * - Establishment & Company → CR + commercial IBAN + national address (+ AoA + chamber letter for company)
 * - Freelancer → freelance certificate (no CR) + National ID + IBAN (personal OK) + national address
 * - Nonprofit → association license + board decision + IBAN + national address (CR optional)
 * Same KYC page shell; fields + required documents change by type.
 */
export function docsForBusinessType(type: KycBusinessType): KycDocSpec[] {
  const req = (keys: KycDocKey[], optional: KycDocKey[] = []): KycDocSpec[] => [
    ...keys.map((k) => ({ ...DOC_BASE[k], required: true })),
    ...optional.map((k) => ({ ...DOC_BASE[k], required: false })),
  ];

  let list: KycDocSpec[];
  switch (type) {
    case 'company':
      list = req(
        [
          'commercial_registration',
          'national_id_front',
          'articles_of_association',
          'chamber_of_commerce_letter',
          'iban_certificate',
          'national_address',
        ],
        ['vat_certificate', 'investment_license', 'activity_license', 'authorized_signatory_id'],
      );
      break;
    case 'freelancer':
      list = req(
        [
          'freelance_certificate',
          'national_id_front',
          'iban_certificate',
          'national_address',
        ],
        ['vat_certificate', 'activity_license'],
      ).map((d) => {
        if (d.key === 'iban_certificate') {
          return {
            ...d,
            hintEn:
              'Bank IBAN in the freelancer’s name (personal account allowed for عمل حر). Match National ID / freelance certificate.',
            hintAr:
              'آيبان باسم صاحب وثيقة العمل الحر (الحساب الشخصي مقبول للعمل الحر). يجب أن يطابق الهوية / الوثيقة.',
          };
        }
        if (d.key === 'national_address') {
          return {
            ...d,
            hintEn: 'SPL national address matching the name on the freelance certificate / National ID.',
            hintAr: 'عنوان وطني (سبل) مطابق لاسم وثيقة العمل الحر / الهوية الوطنية.',
          };
        }
        return d;
      });
      break;
    case 'nonprofit':
      list = req(
        [
          'association_license',
          'national_id_front',
          'iban_certificate',
          'national_address',
          'board_decision',
        ],
        ['vat_certificate', 'activity_license', 'commercial_registration'],
      ).map((d) => {
        if (d.key === 'iban_certificate') {
          return {
            ...d,
            hintEn: 'IBAN in the nonprofit / association legal name (not a personal account).',
            hintAr: 'آيبان باسم الجمعية / الجهة غير الربحية (وليس حساباً شخصياً).',
          };
        }
        if (d.key === 'national_address') {
          return {
            ...d,
            hintEn: 'SPL national address matching the licensed association name.',
            hintAr: 'عنوان وطني (سبل) مطابق لاسم الجمعية المرخّصة.',
          };
        }
        return d;
      });
      break;
    default:
      list = req(
        [
          'commercial_registration',
          'national_id_front',
          'iban_certificate',
          'national_address',
        ],
        ['vat_certificate', 'activity_license', 'authorized_signatory_id'],
      );
  }
  return list;
}

/** Legal-identity field keys that appear for each KSA entity type. */
export type KycFormFieldKey =
  | 'trade_name'
  | 'cr_number'
  | 'cr_expiry'
  | 'vat_number'
  | 'national_id'
  | 'owner_name'
  | 'owner_phone'
  | 'owner_email'
  | 'city'
  | 'national_address'
  | 'iban'
  | 'bank_name'
  | 'account_holder_name'
  | 'store_domain'
  /** Saudi Business Center — رقم شهادة التوثيق (eauthenticate.saudibusiness.gov.sa) */
  | 'eauth_certificate_number'
  /** الرقم المعرف — e.g. FL-… freelance / unified id */
  | 'entity_identifier';

export function fieldsForBusinessType(type: KycBusinessType): KycFormFieldKey[] {
  const shared: KycFormFieldKey[] = [
    'trade_name',
    'eauth_certificate_number',
    'entity_identifier',
    'vat_number',
    'national_id',
    'owner_name',
    'owner_phone',
    'owner_email',
    'city',
    'national_address',
    'iban',
    'bank_name',
    'account_holder_name',
    'store_domain',
  ];
  switch (type) {
    case 'freelancer':
      // No CR — وزارة التجارة / عمل حر: وثيقة العمل الحر بدل السجل
      return shared;
    case 'nonprofit':
      // License upload is primary; CR number optional if they have one
      return ['cr_number', 'cr_expiry', ...shared];
    case 'company':
    case 'establishment':
    default:
      return ['cr_number', 'cr_expiry', ...shared];
  }
}

export function isCrRequired(type: KycBusinessType): boolean {
  return type === 'establishment' || type === 'company';
}

export function formGuideForBusinessType(type: KycBusinessType): { en: string; ar: string } {
  switch (type) {
    case 'company':
      return {
        en: 'Company form (KSA): CR + Articles of Association + commercial IBAN + National ID of authorized signatory. Documents below change with this type.',
        ar: 'نموذج الشركة (السعودية): السجل التجاري + عقد التأسيس + آيبان تجاري + هوية المفوض. المستندات أدناه تتغير حسب النوع.',
      };
    case 'freelancer':
      return {
        en: 'Freelancer (KSA): no CR — freelance certificate + National ID. Personal IBAN OK.',
        ar: 'العمل الحر (السعودية): بدون سجل — وثيقة العمل الحر + الهوية. الآيبان الشخصي مقبول.',
      };
    case 'nonprofit':
      return {
        en: 'Nonprofit (KSA): association license + board decision + entity IBAN.',
        ar: 'جهة غير ربحية (السعودية): ترخيص الجمعية + قرار المجلس + آيبان الجهة.',
      };
    case 'company':
      return {
        en: 'Company (KSA): CR + AoA + Chamber of Commerce official letter (خطاب) + commercial IBAN + signatory National ID.',
        ar: 'الشركة (السعودية): السجل + عقد التأسيس + خطاب الغرفة التجارية + آيبان تجاري + هوية المفوض.',
      };
    default:
      return {
        en: 'Establishment (KSA): CR + commercial IBAN + owner National ID + national address.',
        ar: 'المؤسسة (السعودية): السجل التجاري + آيبان تجاري + هوية المالك + العنوان الوطني.',
      };
  }
}

export const KYC_BUSINESS_TYPES: Array<{
  id: KycBusinessType;
  labelEn: string;
  labelAr: string;
  descEn: string;
  descAr: string;
}> = [
  {
    id: 'establishment',
    labelEn: 'Establishment (مؤسسة)',
    labelAr: 'مؤسسة',
    descEn: 'KSA sole proprietorship — CR + commercial IBAN (separate field set).',
    descAr: 'مؤسسة فردية سعودية — سجل تجاري + آيبان تجاري (حقول ومستندات خاصة).',
  },
  {
    id: 'company',
    labelEn: 'Company (شركة)',
    labelAr: 'شركة',
    descEn: 'KSA company — CR + AoA + commercial IBAN (separate docs).',
    descAr: 'شركة سعودية — سجل + عقد تأسيس + آيبان تجاري (مستندات خاصة).',
  },
  {
    id: 'freelancer',
    labelEn: 'Freelancer (عمل حر)',
    labelAr: 'عمل حر',
    descEn: 'No CR — freelance certificate form (personal IBAN OK).',
    descAr: 'بدون سجل — نموذج وثيقة العمل الحر (آيبان شخصي مقبول).',
  },
  {
    id: 'nonprofit',
    labelEn: 'Nonprofit / Charity',
    labelAr: 'جمعية / جهة غير ربحية',
    descEn: 'License + board decision form (entity IBAN).',
    descAr: 'نموذج الترخيص + قرار المجلس (آيبان باسم الجهة).',
  },
];

export type PolicySection = {
  id: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string[];
  bodyAr: string[];
};

/** Regulation & policy accordion content (Souq Platform · KSA). */
export const KYC_REGULATION_POLICY: PolicySection = {
  id: 'regulation-policy',
  titleEn: 'Regulation Policy',
  titleAr: 'الأنظمة والسياسات',
  bodyEn: [
    'Souq Platform operates under the Kingdom of Saudi Arabia E-Commerce Law (Royal Decree M/126) and related Ministry of Commerce regulations.',
    'Merchants must disclose legal name, CR number (when applicable), contact details, and keep storefront information accurate.',
    'Payment activation and settlement require matching legal identity, bank IBAN in the entity name, and valid supporting documents.',
    'Fake, edited, expired, or third-party documents are prohibited. Duplicate uploads used across unrelated stores are rejected.',
    'Personal data is processed only for verification, compliance, fraud prevention, and Souq review — per store_id isolation.',
    'ZATCA VAT rules apply when you are VAT-registered; issue compliant tax invoices for taxable supplies.',
    'Souq may approve, reject, or request resubmission. Selling privileges for gated payments may stay limited until KYC is approved.',
  ],
  bodyAr: [
    'تعمل منصة سوق وفق نظام التجارة الإلكترونية في المملكة العربية السعودية (المرسوم الملكي م/126) والأنظمة ذات الصلة الصادرة عن وزارة التجارة.',
    'يلتزم التاجر بالإفصاح عن الاسم النظامي ورقم السجل التجاري (إن وجد) وبيانات التواصل وإبقاء معلومات المتجر صحيحة.',
    'تفعيل المدفوعات والتحصيل يتطلب تطابق الهوية النظامية مع شهادة الآيبان باسم الكيان والمستندات الداعمة السارية.',
    'يُحظر تقديم مستندات مزوّرة أو معدّلة أو منتهية أو تخص طرفاً ثالثاً. وتُرفض النسخ المكررة المستخدمة عبر متاجر غير مرتبطة.',
    'تُعالج البيانات الشخصية فقط للتحقق والامتثال ومنع الاحتيال ومراجعة منصة سوق — مع عزل معرّف كل متجر على حدة.',
    'تُطبَّق أحكام ضريبة القيمة المضافة لدى هيئة الزكاة والضريبة والجمارك عند التسجيل الضريبي؛ مع إصدار فواتير ضريبية نظامية.',
    'يجوز لمنصة سوق الاعتماد أو الرفض أو طلب إعادة الإرسال. وقد تبقى صلاحيات المدفوعات مقيدة حتى اعتماد التحقق.',
  ],
};

export const KYC_TERMS: PolicySection = {
  id: 'terms-conditions',
  titleEn: 'Terms & Conditions',
  titleAr: 'الشروط والأحكام',
  bodyEn: [
    'By submitting KYC you confirm you are authorized to act for this store and that all information is true and complete.',
    'You grant Souq Platform permission to store and review uploaded documents for compliance and to share with payment/courier partners when required to activate services.',
    'You agree not to upload stolen IDs, forged CRs, or documents belonging to another person or entity.',
    'You will update KYC within 14 days if CR, ownership, IBAN, or legal name changes.',
    'Rejection does not delete your catalog or orders; you may correct documents and resubmit.',
    'Platform may suspend payment features or store access if documents fail verification or violate KSA law.',
    'Governing law: Kingdom of Saudi Arabia. Disputes follow applicable Saudi commercial procedures.',
  ],
  bodyAr: [
    'بتقديم طلب التحقق تؤكد أنك مفوض بالتصرف عن هذا المتجر وأن جميع البيانات صحيحة وكاملة.',
    'تمنح منصة سوق صلاحية حفظ ومراجعة المستندات للامتثال ومشاركتها مع شركاء الدفع/الشحن عند الحاجة لتفعيل الخدمات.',
    'تتعهد بعدم رفع هويات مسروقة أو سجلات مزوّرة أو مستندات تخص شخصاً أو كياناً آخر.',
    'تلتزم بتحديث التحقق خلال 14 يوماً عند تغير السجل أو الملكية أو الآيبان أو الاسم النظامي.',
    'الرفض لا يحذف كتالوجك أو طلباتك؛ يمكنك تصحيح المستندات وإعادة الإرسال.',
    'يجوز للمنصة تعليق المدفوعات أو الوصول عند فشل التحقق أو مخالفة أنظمة المملكة.',
    'القانون الواجب التطبيق: المملكة العربية السعودية. وتُسوّى النزاعات وفق الإجراءات التجارية السعودية المعمول بها.',
  ],
};

export async function sha256File(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
