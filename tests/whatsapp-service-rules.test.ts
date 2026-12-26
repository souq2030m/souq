/**
 * Mandatory Compliance Tests – Souq Point WhatsApp Service Rules (Rule 9)
 * Run: npx tsx tests/whatsapp-service-rules.test.ts
 */

import assert from 'node:assert/strict';
import {
  buildOfficialWhatsAppLink,
  buildWhatsAppDesktopAppUrl,
  detectSensitiveInfo,
  evaluateComplianceGuards,
  interpolateWhatsAppTemplate,
  isOfficialWaMeUrl,
  isOfficialWhatsAppDesktopUrl,
  normalizeAndValidateWhatsAppPhone,
} from '../src/utils/whatsappLink';

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

// 1. Official https://wa.me/ link generation
test('Generates official https://wa.me/ link with valid Saudi phone', () => {
  const res = buildOfficialWhatsAppLink({
    phone: '0551234567',
    message: 'Hello Sarah, your order #10456 is ready.',
  });
  assert.equal(res.ok, true);
  assert.ok(res.url && res.url.startsWith('https://wa.me/966551234567?text='));
  assert.equal(isOfficialWaMeUrl(res.url!), true);
  assert.equal(isOfficialWaMeUrl('https://web.whatsapp.com/send?phone=966551234567'), false);
  assert.equal(isOfficialWaMeUrl('http://wa.me/966551234567'), false);
});

// 2. Arabic and English URL encoding
test('Properly URL-encodes Arabic, English, newlines, symbols, and emojis', () => {
  const msg = 'مرحباً سارة 👋\nطلبك رقم #ORD-10456 بقيمة 320 ر.س جاهز & في الطريق!\nhttps://souqpoint.com/track?id=10456';
  const res = buildOfficialWhatsAppLink({
    phone: '+966 55 123 4567',
    message: msg,
  });
  assert.equal(res.ok, true);
  assert.ok(res.url);
  const parsed = new URL(res.url!);
  assert.equal(parsed.hostname, 'wa.me');
  assert.equal(parsed.pathname, '/966551234567');
  assert.equal(parsed.searchParams.get('text'), msg);
});

// 3. Phone number validation (strict — zero hardcoded fallback!)
test('Validates Saudi, Arabic-Indic, and international phone numbers strictly', () => {
  assert.equal(normalizeAndValidateWhatsAppPhone('0551234567').digits, '966551234567');
  assert.equal(normalizeAndValidateWhatsAppPhone('551234567').digits, '966551234567');
  assert.equal(normalizeAndValidateWhatsAppPhone('00966551234567').digits, '966551234567');
  assert.equal(normalizeAndValidateWhatsAppPhone('+966 55 123 4567').digits, '966551234567');
  assert.equal(normalizeAndValidateWhatsAppPhone('٠٥٥١٢٣٤٥٦٧').digits, '966551234567');
  assert.equal(normalizeAndValidateWhatsAppPhone('+971501234567').digits, '971501234567');

  // Invalid inputs MUST fail and NEVER fall back to a dummy number
  for (const bad of ['', '   ', '12345', 'abc551234567', '966123456789', '000000000000000000']) {
    const check = normalizeAndValidateWhatsAppPhone(bad);
    assert.equal(check.valid, false, `Expected invalid for "${bad}"`);
    assert.equal(check.digits, '');
  }
});

// 4. Sensitive data blocking in shared URLs (Rule 6)
test('Blocks passwords, OTPs, payment cards, CVVs, API keys, and cookies in URLs', () => {
  const cases = [
    'Your password: MySecretPass123',
    'كلمة المرور: Secret999',
    'OTP: 482910',
    'رمز التحقق: 123456',
    'Card 4111 1111 1111 1111 CVV: 123',
    'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMifQ.signature123456',
    'session_id=abcdef1234567890',
  ];
  for (const msg of cases) {
    assert.equal(detectSensitiveInfo(msg).hasSensitiveData, true, `Should detect sensitive info in: ${msg}`);
    const built = buildOfficialWhatsAppLink({ phone: '0551234567', message: msg });
    assert.equal(built.ok, false);
    assert.equal(built.errorCode, 'sensitive_data');
    assert.equal(built.url, null);
  }

  // Normal order numbers and totals MUST pass cleanly
  const safeMsg = 'مرحباً أحمد، طلبك رقم #ORD-10456 بإجمالي 490.00 ر.س قيد التجهيز.';
  assert.equal(detectSensitiveInfo(safeMsg).hasSensitiveData, false);
});

// 5. Template dynamic variable interpolation (Rule 6)
test('Interpolates all required dynamic variables accurately', () => {
  const tpl =
    'Hello {{customer_name}}, order {{order_number}} ({{order_total}}) for {{product_name}} — {{product_url}} — Track: {{tracking_url}}';
  const rendered = interpolateWhatsAppTemplate(tpl, {
    customer_name: 'Sarah',
    order_number: '#ORD-10456',
    order_total: 'SAR 320.00',
    product_name: 'Wireless Headphones',
    product_url: 'https://example.com/product/1',
    tracking_url: 'https://example.com/track/99',
  });
  assert.equal(
    rendered,
    'Hello Sarah, order #ORD-10456 (SAR 320.00) for Wireless Headphones — https://example.com/product/1 — Track: https://example.com/track/99',
  );
});

// 6. Do Not Contact, Marketing Consent, Repeat & Burst Compliance Guards (Rules 3 & 4)
test('Enforces Do Not Contact list, marketing consent, repeat warning, and unusual usage alert', () => {
  const blockedDnc = evaluateComplianceGuards({
    phoneDigits: '966551234567',
    isMarketing: false,
    hasMarketingConsent: true,
    isSuppressed: true,
    recentOpensForPhoneCount: 0,
    recentOpensInHourCount: 0,
  });
  assert.equal(blockedDnc.allowed, false);
  assert.equal(blockedDnc.blockReason, 'do_not_contact');

  const blockedMarketing = evaluateComplianceGuards({
    phoneDigits: '966551234567',
    isMarketing: true,
    hasMarketingConsent: false,
    isSuppressed: false,
    recentOpensForPhoneCount: 0,
    recentOpensInHourCount: 0,
  });
  assert.equal(blockedMarketing.allowed, false);
  assert.equal(blockedMarketing.blockReason, 'marketing_consent_required');

  const warned = evaluateComplianceGuards({
    phoneDigits: '966551234567',
    isMarketing: true,
    hasMarketingConsent: true,
    isSuppressed: false,
    recentOpensForPhoneCount: 2,
    recentOpensInHourCount: 25,
    hourlyAlertThreshold: 20,
  });
  assert.equal(warned.allowed, true);
  assert.ok(warned.warnings.includes('repeated_contact'));
  assert.ok(warned.warnings.includes('unusual_burst_usage'));
});

// 7. Official WhatsApp Desktop / Mobile App deep link derivation (owner-approved zero-reload mode)
test('Derives official whatsapp://send deep link strictly from verified https://wa.me/ URLs', () => {
  const msg = 'مرحباً أحمد 👋\nYour order #10456 is ready!';
  const built = buildOfficialWhatsAppLink({ phone: '0551234567', message: msg });
  assert.equal(built.ok, true);
  assert.ok(built.url);

  const desktopUrl = buildWhatsAppDesktopAppUrl(built.url!);
  assert.ok(desktopUrl && desktopUrl.startsWith('whatsapp://send?phone=966551234567&text='));
  assert.equal(isOfficialWhatsAppDesktopUrl(desktopUrl!), true);
  // Must use %20 (never +) so WhatsApp Desktop renders spaces cleanly
  assert.equal(desktopUrl!.includes('+'), false);
  assert.equal(decodeURIComponent(desktopUrl!.split('text=')[1]), msg);

  // Recipientless share link derivation
  const share = buildOfficialWhatsAppLink({
    message: 'Check our new collection!',
    allowRecipientlessShare: true,
  });
  assert.equal(share.ok, true);
  const shareDesktop = buildWhatsAppDesktopAppUrl(share.url!);
  assert.equal(shareDesktop, 'whatsapp://send?text=Check%20our%20new%20collection!');

  // Non-official URLs MUST be rejected
  assert.equal(buildWhatsAppDesktopAppUrl('https://web.whatsapp.com/send?phone=966551234567'), null);
  assert.equal(buildWhatsAppDesktopAppUrl('http://wa.me/966551234567'), null);
  assert.equal(buildWhatsAppDesktopAppUrl('javascript:alert(1)'), null);
  assert.equal(buildWhatsAppDesktopAppUrl('https://wa.me/not-a-number?text=hi'), null);
});

console.log(`\nAll ${passed} WhatsApp Service Rules frontend tests passed!`);
