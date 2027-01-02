import React, { useEffect, useState } from 'react';
import { Gift, Heart, Package, ShieldCheck } from 'lucide-react';
import { requestStorefrontCustomerOtp, storefrontOtpProof, verifyStorefrontCustomerOtp } from '../../auth/storefrontOtp';
import { GoogleSignIn, openCustomerSession } from '../../components/storefront/auth/GoogleSignIn';
import type { Shop } from './packOrder';
import { usePack } from './packUi';
import './packOrders.css';

/** Google or email-code sign-in. In the preview no code is sent and no server session is opened. */
export default function PackSignIn({ shop, page }: { shop: Shop; page: string }) {
  const { l, lang } = usePack();
  const ar = lang === 'ar';
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(id);
  }, [wait]);

  const trial = () => shop.signIn('', { id: 'preview', name: l('Preview customer', 'عميل المعاينة'), email: email.trim(), phone: '', city: '', role: 'customer', loyaltyPoints: 0, createdAt: '' });
  const run = async (job: (s: Shop) => Promise<void>, fallback: string) => {
    if (shop.trial) return trial();
    if (busy) return;
    setBusy(true);
    setErr('');
    try { await job(shop); } catch (e: any) {
      const msg = String(e?.message || '');
      if (e?.code === 'EMAIL_DISPOSABLE') setErr(l('Temporary email addresses are not allowed.', 'عناوين البريد المؤقتة غير مسموحة.'));
      else setErr(msg && msg !== 'rejected' && /[\u0600-\u06FF]/.test(msg) === ar && !/fetch|network/i.test(msg) ? msg : fallback);
    } finally { setBusy(false); }
  };
  const send = () => run(async (s) => {
    await requestStorefrontCustomerOtp(s.storeId, email);
    setSent(true);
    setCode('');
    setWait(60);
  }, l('Could not send the code. Wait a minute and try again.', 'تعذر إرسال الرمز. انتظر دقيقة ثم حاول مرة أخرى.'));
  const verify = () => run(async (s) => {
    const mail = email.trim().toLowerCase();
    await verifyStorefrontCustomerOtp(s.storeId, mail, code);
    s.signIn(...await openCustomerSession(s.storeId, { email: mail, source: 'email', proof: storefrontOtpProof(s.storeId, mail) }));
  }, l('The code is wrong or expired.', 'رمز التحقق غير صحيح أو منتهي.'));

  const why = page === 'checkout' ? l('Sign in to complete your order. Your cart is saved.', 'سجّل الدخول لإتمام طلبك. سلتك محفوظة.')
    : page === 'tracking' ? l('Sign in to track your orders.', 'سجّل الدخول لتتبع طلباتك.')
    : page === 'saved' ? l('Sign in to see your saved products.', 'سجّل الدخول لعرض منتجاتك المحفوظة.')
    : l('Sign in or create an account in seconds.', 'سجّل الدخول أو أنشئ حساباً في ثوانٍ.');
  const perks: [React.ElementType, string][] = [
    [Package, l('Track every order', 'تتبع جميع طلباتك')],
    [Heart, l('Keep your favourite products', 'احفظ منتجاتك المفضلة')],
    [Gift, l('Use coupons and gift cards', 'استخدم القسائم وبطاقات الهدايا')],
    [ShieldCheck, l('Secure sign-in without a password', 'دخول آمن دون كلمة مرور')],
  ];
  return (
    <section className="tp-section tp-page">
      <div className="tp-wrap">
        <div className="tp-auth">
          <aside>
            <h2>{l('Welcome', 'أهلاً بك')}</h2>
            <ul>{perks.map(([I, text]) => <li key={text}><I size={20} />{text}</li>)}</ul>
          </aside>
          <form className="tp-stack" onSubmit={(e) => { e.preventDefault(); void (sent ? verify() : send()); }}>
            <h1>{sent ? l('Check your email', 'تحقق من بريدك') : l('Sign in', 'تسجيل الدخول')}</h1>
            {!sent ? (
              <>
                <p className="tp-muted">{why}</p>
                <GoogleSignIn storeId={shop.storeId} ar={ar} onDone={shop.signIn} />
                <span className="tp-or tp-muted tp-small">{l('or', 'أو')}</span>
                <label className="tp-field">{l('Email', 'البريد الإلكتروني')}
                  <input required={!shop.trial} type="email" dir="ltr" autoComplete="email" maxLength={160} value={email} onChange={(e) => setEmail(e.target.value)} />
                </label>
              </>
            ) : (
              <>
                <p className="tp-muted">{l('We sent a 6-digit code to', 'أرسلنا رمزاً من 6 أرقام إلى')} <bdi dir="ltr"><b>{email}</b></bdi>. {l('It expires in 5 minutes.', 'تنتهي صلاحيته خلال 5 دقائق.')}</p>
                <label className="tp-field">{l('Verification code', 'رمز التحقق')}
                  <input className="tp-otp" required autoFocus dir="ltr" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code}
                    onChange={(e) => setCode(e.target.value.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632)).replace(/\D/g, ''))} />
                </label>
              </>
            )}
            {err && <p role="alert" className="tp-err">{err}</p>}
            {shop.trial && <p className="tp-muted tp-small">{l('Preview: Google opens your account picker, and the email button continues as a sample customer. Nothing is saved. Real email codes are sent once the theme is active on a store.', 'معاينة: يفتح جوجل نافذة اختيار الحساب، ويتابع زر البريد كعميل تجريبي. لا يُحفظ شيء. تُرسل رموز البريد الفعلية بعد تفعيل القالب في المتجر.')}</p>}
            <button type="submit" className="tp-btn tp-btn-solid" disabled={busy || (sent && code.length < 6)} aria-busy={busy}>
              {busy ? l('Please wait…', 'يرجى الانتظار…') : sent ? l('Verify and continue', 'تحقق ومتابعة') : l('Send verification code', 'إرسال رمز التحقق')}
            </button>
            {sent && (
              <div className="tp-row tp-small">
                <button type="button" className="tp-link" disabled={busy || wait > 0} onClick={send}>{wait > 0 ? l(`Resend in ${wait}s`, `إعادة الإرسال بعد ${wait} ث`) : l('Resend code', 'إعادة إرسال الرمز')}</button>
                <button type="button" className="tp-link" onClick={() => { setSent(false); setErr(''); }}>{l('Change email', 'تغيير البريد')}</button>
              </div>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
