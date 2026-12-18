import React, { useEffect, useState } from 'react';
import { useClerk, useSignIn, useSignUp, useUser } from '@clerk/clerk-react';
import { isClerkConfigured } from '../../../auth/clerkSession';
import {
  rememberPendingCustomer,
  saveStorefrontCustomer,
  sendClerkEmailCode,
  startClerkGoogle,
  verifyClerkEmailCode,
} from '../../../auth/storefrontCustomer';
import {
  getStoredGoogleClientId,
  hasRealGoogleClientId,
  preloadCustomerGoogleScript,
  startCustomerGoogleSignIn,
} from '../../../utils/googleRealAuth';
import { useCart } from '../context/CartContext';
import { cartChoiceLine } from '../cartLine';
import {
  Package,
  Award,
  LogOut,
  CheckCircle2,
  Truck,
  Coffee,
  Mail,
  KeyRound,
  RefreshCw,
} from 'lucide-react';

import { useTenant } from '../../../context/TenantContext';
import { CustomerLoyaltyProfileSection } from '../../../components/storefront/CustomerLoyaltyProfileSection';
import {
  fetchStorefrontLoyaltyBalanceApi,
  fetchStorefrontCustomerOrders,
  fetchStorefrontCustomerNotifications,
  fetchStorefrontCustomerGiftCards,
  type StorefrontCustomerOrderRow,
  type StorefrontCustomerNotificationRow,
} from '../../../api/tenantApi';
import { readSfCustomer } from '../../flowersPremium/sfCustomerSession';
import {
  customerNotificationEventLabel,
  customerOrderStatusLabel,
  customerPaymentStatusLabel,
  customerShippingStatusLabel,
} from '../../../utils/orderTrackingDisplay';
import { localizePaymentMethod } from '../../../utils/domainLabels';
import { parseDeliveryLocation } from '../thankYouOrder';
import {
  consumeCoffeeCheckoutReturn,
  peekCoffeeCheckoutReturn,
} from '../checkoutDraft';
import {
  authLockMessage,
  bumpAuthAttempt,
  clearAuthAttempts,
  emailGuardMessage,
  guardStorefrontEmail,
  readAuthAttempts,
} from '../../../utils/emailGuard';

type ClerkCustomerBridge = {
  isLoaded: boolean;
  signIn: {
    create: (params: { identifier: string }) => Promise<{ supportedFirstFactors?: Array<{ strategy?: string; emailAddressId?: string }> | null }>;
    prepareFirstFactor: (params: { strategy: 'email_code'; emailAddressId: string }) => Promise<unknown>;
    attemptFirstFactor: (params: { strategy: 'email_code'; code: string }) => Promise<{ status?: string | null; createdSessionId?: string | null }>;
    authenticateWithRedirect: (params: {
      strategy: 'oauth_google';
      redirectUrl: string;
      redirectUrlComplete: string;
    }) => Promise<void>;
  } | null | undefined;
  signUp: {
    create: (params: { emailAddress: string }) => Promise<unknown>;
    prepareEmailAddressVerification: (params: { strategy: 'email_code' }) => Promise<unknown>;
    attemptEmailAddressVerification: (params: { code: string }) => Promise<{ status?: string | null; createdSessionId?: string | null }>;
  } | null | undefined;
  setActive: ((params: { session: string }) => Promise<void>) | undefined;
  setSignUpActive: ((params: { session: string }) => Promise<void>) | undefined;
  isSignedIn: boolean;
  email: string;
  name: string;
  signOut: (opts?: { redirectUrl?: string }) => Promise<void>;
};

function ProfilePageBody({ clerk }: { clerk: ClerkCustomerBridge | null }) {
  const { user, logoutUser, language, showToast, lastOrder, setLastOrder, navigateTo } = useCart();
  const { activeStore } = useTenant();

  const [emailInput, setEmailInput] = useState('');
  const [emailMode, setEmailMode] = useState<'signIn' | 'signUp'>('signIn');
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authErrorCode, setAuthErrorCode] = useState('');
  const [loyaltyPoints, setLoyaltyPoints] = useState(user.points || 0);
  const [liveOrders, setLiveOrders] = useState<StorefrontCustomerOrderRow[]>([]);
  const [liveNotifs, setLiveNotifs] = useState<StorefrontCustomerNotificationRow[]>([]);
  const [giftCards, setGiftCards] = useState<
    Array<{ id: string; code: string; balance: number; currency: string; status: string }>
  >([]);
  const [ordersBusy, setOrdersBusy] = useState(false);
  const sfCustomer = activeStore?.id ? readSfCustomer(activeStore.id) : null;

  const storeDisplayName = activeStore?.name || (language === 'AR' ? 'متجر القهوة المختصة' : 'Specialty Coffee Roasters');
  const isAr = language === 'AR';

  useEffect(() => {
    preloadCustomerGoogleScript();
  }, []);

  // Browser back from OTP step → email step only (not whole site back).
  useEffect(() => {
    if (!otpStep) return;
    const push = () => {
      try {
        window.history.pushState({ coffeeProfileOtp: true }, '');
      } catch {
        /* ignore */
      }
    };
    push();
    const onPop = () => {
      setOtpStep(false);
      setOtpCode('');
      setAuthErrorCode('');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [otpStep]);

  useEffect(() => {
    if (!activeStore?.id || !sfCustomer?.customerId || !user.isLoggedIn) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchStorefrontLoyaltyBalanceApi(activeStore.id, sfCustomer.customerId);
        if (cancelled) return;
        setLoyaltyPoints(Number(data.loyalty_points || 0));
      } catch {
        /* keep existing points — never invent */
      }
    })();
    const onBalance = (e: Event) => {
      const d = (e as CustomEvent<{ storeId?: string; points?: number }>).detail;
      if (d?.storeId === activeStore.id && typeof d.points === 'number') {
        setLoyaltyPoints(d.points);
      }
    };
    window.addEventListener('unityteck-loyalty-balance', onBalance);
    return () => {
      cancelled = true;
      window.removeEventListener('unityteck-loyalty-balance', onBalance);
    };
  }, [activeStore?.id, sfCustomer?.customerId, user.isLoggedIn]);

  // Real order / payment / shipping + notifications for this customer (store_id only).
  useEffect(() => {
    if (!user.isLoggedIn || !activeStore?.id) {
      setLiveOrders([]);
      setLiveNotifs([]);
      setGiftCards([]);
      return;
    }
    const email = (user.email || sfCustomer?.email || '').trim();
    const phone = (user.phone || sfCustomer?.phone || '').trim();
    const customerId = sfCustomer?.customerId || '';
    if (!email && !phone && !customerId) return;

    let cancelled = false;
    const load = async (silent = false) => {
      if (!silent) setOrdersBusy(true);
      try {
        const [orders, notifs, cards] = await Promise.all([
          fetchStorefrontCustomerOrders(activeStore.id, {
            email: email || undefined,
            phone: phone || undefined,
            customer_id: customerId || undefined,
          }),
          email || phone
            ? fetchStorefrontCustomerNotifications(activeStore.id, {
                email: email || undefined,
                phone: phone || undefined,
              })
            : Promise.resolve([] as StorefrontCustomerNotificationRow[]),
          email
            ? fetchStorefrontCustomerGiftCards(activeStore.id, email)
            : Promise.resolve([]),
        ]);
        if (cancelled) return;
        setLiveOrders(Array.isArray(orders) ? orders : []);
        setLiveNotifs(Array.isArray(notifs) ? notifs : []);
        setGiftCards(Array.isArray(cards) ? cards : []);
      } catch {
        if (!cancelled && !silent) {
          /* keep previous — never invent rows */
        }
      } finally {
        if (!cancelled) setOrdersBusy(false);
      }
    };

    void load(false);
    const poll = window.setInterval(() => void load(true), 8_000);
    const onOrderUpdated = (e: Event) => {
      const d = (e as CustomEvent<{ storeId?: string }>).detail;
      if (!d?.storeId || d.storeId === activeStore.id) void load(true);
    };
    window.addEventListener('unityteck-order-updated', onOrderUpdated);
    return () => {
      cancelled = true;
      window.clearInterval(poll);
      window.removeEventListener('unityteck-order-updated', onOrderUpdated);
    };
  }, [
    user.isLoggedIn,
    user.email,
    user.phone,
    activeStore?.id,
    sfCustomer?.email,
    sfCustomer?.phone,
    sfCustomer?.customerId,
  ]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const guarded = guardStorefrontEmail(emailInput);
    if (!guarded.ok) {
      setAuthErrorCode(
        guarded.code === 'DISPOSABLE' || guarded.code === 'FAKE_PATTERN'
          ? 'EMAIL_FAKE'
          : 'EMAIL_INVALID',
      );
      showToast(emailGuardMessage(guarded.code, isAr));
      return;
    }
    const email = guarded.email;
    const storeId = activeStore?.id || '';
    if (storeId) {
      const lock = readAuthAttempts(storeId, email);
      if (lock.lockedUntil > Date.now()) {
        setAuthErrorCode('AUTH_LOCKED');
        showToast(authLockMessage(lock.lockedUntil, isAr));
        return;
      }
    }
    if (!clerk?.signIn || !clerk.signUp) {
      setAuthErrorCode('EMAIL_NOT_READY');
      return;
    }
    setIsSubmitting(true);
    setAuthErrorCode('');
    try {
      const mode = await sendClerkEmailCode(clerk.signIn, clerk.signUp, email);
      setEmailMode(mode);
      setOtpStep(true);
      showToast(
        mode === 'signIn'
          ? isAr
            ? 'حسابك مسجّل — تم إرسال رمز التحقق لتسجيل الدخول.'
            : 'Account found — verification code sent to sign in.'
          : isAr
            ? 'تم إرسال رمز التحقق لإنشاء الحساب.'
            : 'Verification code sent to create your account.',
      );
    } catch {
      setAuthErrorCode('EMAIL_SEND_FAILED');
      showToast(
        isAr
          ? 'تعذر إرسال رمز التحقق. تحقق من البريد أو حاول لاحقاً.'
          : 'Could not send the verification code. Check the email or try later.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clerk?.signIn || !clerk.signUp || !clerk.setActive || !clerk.setSignUpActive) return;
    const email = emailInput.trim().toLowerCase();
    const storeId = activeStore?.id || '';
    if (storeId) {
      const lock = readAuthAttempts(storeId, email);
      if (lock.lockedUntil > Date.now()) {
        setAuthErrorCode('AUTH_LOCKED');
        showToast(authLockMessage(lock.lockedUntil, isAr));
        return;
      }
    }
    setIsSubmitting(true);
    setAuthErrorCode('');
    try {
      await verifyClerkEmailCode(
        emailMode,
        otpCode.trim(),
        clerk.signIn,
        clerk.signUp,
        clerk.setActive,
        clerk.setSignUpActive,
      );
      if (!activeStore?.id) {
        setAuthErrorCode('CODE_WRONG');
        return;
      }
      await saveStorefrontCustomer({
        storeId: activeStore.id,
        name: '',
        email: emailInput.trim(),
        phone: '',
        city: '',
        source: 'email',
      });
      clearAuthAttempts(activeStore.id, email);
      setOtpStep(false);
      setOtpCode('');
      const backToCheckout =
        Boolean(activeStore?.id) && consumeCoffeeCheckoutReturn(activeStore!.id);
      showToast(
        backToCheckout
          ? isAr
            ? 'تم تسجيل الدخول — نعود لإتمام الشراء ببياناتك المحفوظة.'
            : 'Signed in — returning to checkout with your saved details.'
          : isAr
            ? 'تم تسجيل الدخول — تتبع طلباتك من حسابك.'
            : 'Signed in — track orders from your profile.',
      );
      navigateTo(backToCheckout ? 'checkout' : 'profile');
      void clerk.signOut({ redirectUrl: undefined }).catch(() => undefined);
    } catch {
      if (storeId) {
        const next = bumpAuthAttempt(storeId, email);
        if (next.locked) {
          setAuthErrorCode('AUTH_LOCKED');
          showToast(authLockMessage(next.lockedUntil, isAr));
        } else {
          setAuthErrorCode('CODE_WRONG');
          showToast(
            isAr
              ? `رمز التحقق غير صحيح. محاولات متبقية: ${next.remaining}`
              : `Wrong verification code. Attempts left: ${next.remaining}`,
          );
        }
      } else {
        setAuthErrorCode('CODE_WRONG');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const googleErrorText = (code: string) => {
    if (isAr) {
      if (code === 'GOOGLE_SCRIPT_LOADING') return 'خدمة جوجل ما زالت تُحمَّل. أعد المحاولة.';
      if (code === 'GOOGLE_CANCELLED') return 'تم إلغاء تسجيل الدخول عبر جوجل.';
      if (code === 'GOOGLE_NO_EMAIL') return 'جوجل لم يُرجع بريداً لهذا الحساب.';
      if (code === 'GOOGLE_NOT_READY') return 'تسجيل جوجل غير جاهز بعد. أعد المحاولة.';
      return 'تعذر فتح تسجيل جوجل على هذا النطاق. حاول مرة أخرى.';
    }
    if (code === 'GOOGLE_SCRIPT_LOADING') return 'Google is still loading. Try again.';
    if (code === 'GOOGLE_CANCELLED') return 'Google sign-in was cancelled.';
    if (code === 'GOOGLE_NO_EMAIL') return 'Google did not return an email for this account.';
    if (code === 'GOOGLE_NOT_READY') return 'Google sign-in is not ready yet. Try again.';
    return 'Could not open Google sign-in on this domain. Try again.';
  };

  const authError = (() => {
    if (!authErrorCode) return '';
    if (authErrorCode === 'EMAIL_INVALID') return isAr ? 'أدخل بريداً إلكترونياً صحيحاً.' : 'Enter a valid email address.';
    if (authErrorCode === 'EMAIL_FAKE') {
      return isAr
        ? 'البريد المؤقت / الوهمي غير مسموح. استخدم بريداً حقيقياً.'
        : 'Temporary / fake emails are not allowed. Use a real email.';
    }
    if (authErrorCode === 'AUTH_LOCKED') {
      const email = emailInput.trim().toLowerCase();
      const storeId = activeStore?.id || '';
      const lock = storeId ? readAuthAttempts(storeId, email) : { lockedUntil: 0 };
      return authLockMessage(lock.lockedUntil || Date.now() + 60000, isAr);
    }
    if (authErrorCode === 'EMAIL_NOT_READY') return isAr ? 'إرسال رمز التحقق غير جاهز.' : 'Email verification is not ready.';
    if (authErrorCode === 'EMAIL_SEND_FAILED') return isAr ? 'تعذر إرسال رمز التحقق.' : 'Could not send the verification code.';
    if (authErrorCode === 'CODE_WRONG') return isAr ? 'رمز التحقق غير صحيح.' : 'The verification code is wrong.';
    if (authErrorCode === 'RESEND_FAILED') return isAr ? 'تعذر إعادة الإرسال.' : 'Could not resend the code.';
    return googleErrorText(authErrorCode);
  })();

  const openClerkGoogle = (storeId: string) => {
    const signIn = clerk?.signIn;
    if (!clerk?.isLoaded || !signIn) {
      setIsSubmitting(false);
      setAuthErrorCode('GOOGLE_NOT_READY');
      return;
    }
    rememberPendingCustomer({
      storeId,
      name: '',
      email: emailInput.trim(),
      phone: '',
      city: '',
      source: 'google',
    });
    const returnPage = peekCoffeeCheckoutReturn(storeId) ? 'checkout' : 'profile';
    void startClerkGoogle(signIn, returnPage).catch(() => {
      clearPendingOnFail();
      setIsSubmitting(false);
      setAuthErrorCode('GOOGLE_FAILED');
    });
  };

  const handleGoogleSignIn = () => {
    setAuthErrorCode('');
    const storeId = activeStore?.id;
    if (!storeId) {
      setAuthErrorCode('GOOGLE_FAILED');
      return;
    }
    setIsSubmitting(true);
    const clientId = getStoredGoogleClientId();
    if (hasRealGoogleClientId(clientId)) {
      startCustomerGoogleSignIn(clientId, {
        onSuccess: (profile) => {
          void saveStorefrontCustomer({
            storeId,
            name: profile.name || '',
            email: profile.email,
            phone: '',
            city: '',
            source: 'google',
          })
            .then(() => {
              const backToCheckout = consumeCoffeeCheckoutReturn(storeId);
              showToast(
                backToCheckout
                  ? isAr
                    ? 'تم تسجيل الدخول — نعود لإتمام الشراء ببياناتك المحفوظة.'
                    : 'Signed in — returning to checkout with your saved details.'
                  : isAr
                    ? 'تم تسجيل الدخول عبر جوجل.'
                    : 'Signed in with Google.',
              );
              navigateTo(backToCheckout ? 'checkout' : 'profile');
            })
            .finally(() => setIsSubmitting(false));
        },
        onError: (code) => {
          if (code === 'GOOGLE_CANCELLED' || code === 'GOOGLE_NO_EMAIL') {
            setIsSubmitting(false);
            setAuthErrorCode(code);
            return;
          }
          openClerkGoogle(storeId);
        },
      });
      return;
    }
    openClerkGoogle(storeId);
  };

  const clearPendingOnFail = () => {
    try {
      sessionStorage.removeItem('unityteck_sf_customer_pending');
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    try {
      const s = sessionStorage.getItem('coffee_profile_section') || 'account';
      sessionStorage.removeItem('coffee_profile_section');
      const el = document.getElementById(`coffee-profile-${s}`);
      if (el) {
        window.setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
      }
    } catch {
      /* ignore */
    }
  }, []);

  // Prefer live API orders for this customer + store_id; merge local lastOrder if missing.
  const apiMappedOrders = liveOrders.map((o) => {
    const loc = parseDeliveryLocation(o.delivery_location || '');
    return {
      id: o.id || o.order_number,
      orderNumber: o.order_number,
      date: o.order_date || (o.updated_at ? o.updated_at.slice(0, 10) : ''),
      paymentStatus: o.payment_status || 'pending',
      shippingStatus: o.shipping_status || '',
      trackingNumber: o.tracking_number || o.awb_number || '',
      courierCode: o.courier_code || '',
      items: (o.items || []).map((it) => ({
        id: it.id || it.product_id || 'item',
        productId: it.product_id || it.sku || it.id,
        productName: it.product_name || (isAr ? 'منتج' : 'Product'),
        unitPrice: Number(it.unit_price) || 0,
        quantity: Number(it.quantity) || 1,
        image: it.image || '',
        selectedColor: { name: '', nameAr: '', hex: '', image: it.image || '' },
        selectedStorage: { capacity: '', ram: '', priceDelta: 0 },
      })),
      total: Number(o.total_amount) || 0,
      shippingFee: typeof o.shipping_cost === 'number' ? o.shipping_cost : undefined,
      paymentMethod: String(o.payment_method || ''),
      couponCode: (o as { coupon_code?: string | null }).coupon_code || undefined,
      giftCardCode: (o as { gift_card_code?: string | null }).gift_card_code || undefined,
      customerNotes: (o as { customer_notes?: string | null }).customer_notes || undefined,
      customerEmail: o.customer_email || undefined,
      shippingAddress: {
        name: o.customer_name || user.name,
        phone: o.customer_phone || user.phone || '',
        city: loc.city,
        district: loc.district,
        street: loc.street,
      },
      status: o.status || 'pending',
      updatedAt: o.updated_at || '',
    };
  });

  const allOrders = [
    ...apiMappedOrders,
    ...(lastOrder && !apiMappedOrders.some((o) => o.orderNumber === lastOrder.orderNumber)
      ? [lastOrder as any]
      : []),
  ].filter((v, i, a) => a.findIndex((t) => t.orderNumber === v.orderNumber) === i);

  const usedCouponCodes = [
    ...new Set(
      allOrders
        .map((o: { couponCode?: string }) => String(o.couponCode || '').trim())
        .filter(Boolean),
    ),
  ];

  const pendingPaymentOrders = allOrders.filter((o: any) => {
    const ps = String(o.paymentStatus || '').toLowerCase();
    return ps === 'pending' || ps === 'unpaid' || ps === 'awaiting_payment';
  });

  if (!user.isLoggedIn) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4 sm:p-6 bg-white text-neutral-900 text-start selection:bg-neutral-900 selection:text-white">
        <div className="max-w-md w-full bg-[#F8F9FA] rounded-3xl p-6 sm:p-8 space-y-6 border border-neutral-100 shadow-sm">
          {/* Header Icon & Title */}
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-full bg-black text-white flex items-center justify-center mx-auto shadow-md">
              <Coffee className="w-7 h-7" />
            </div>
            <h2 className="honor-heading text-xl sm:text-2xl font-black text-neutral-900">
              {language === 'AR'
                ? `تسجيل الدخول إلى${storeDisplayName}`
                : `Sign in to ${storeDisplayName}`}
            </h2>
            <p className="text-xs text-neutral-500 leading-relaxed">
              {language === 'AR'
                ? 'سجل دخولك بنقرة واحدة بحساب جوجل أو عبر رمز التحقق للبريد الإلكتروني للوصول إلى طلباتك وفواتيرك.'
                : 'Sign in with Google or email to track orders, download invoices, and redeem rewards.'}
            </p>
          </div>

          {/* Google Sign-in Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSubmitting}
            className="w-full py-3.5 px-4 rounded-full bg-white hover:bg-neutral-50 border border-neutral-300 text-neutral-800 font-bold text-xs flex items-center justify-center gap-3 transition-all cursor-pointer shadow-2xs active:scale-95"
          >
            {/* Official Google G Icon */}
            <svg className="w-4.5 h-4.5" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>
              {language === 'AR'
                ? 'المتابعة والتسجيل باستخدام جوجل'
                : 'Continue with Google Account'}
            </span>
          </button>
          {authError ? (
            <p className="text-[11px] font-semibold text-red-600 text-center" role="alert">
              {authError}
            </p>
          ) : null}

          {/* Divider with OR */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-neutral-200" />
            <span className="text-[11px] font-semibold text-neutral-400 uppercase">
              {language === 'AR' ? 'أو عبر البريد الإلكتروني' : 'or with email'}
            </span>
            <div className="flex-1 h-px bg-neutral-200" />
          </div>

          {/* Step 1: Request OTP */}
          {!otpStep ? (
            <form onSubmit={handleSendOtp} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {language === 'AR' ? 'البريد الإلكتروني' : 'Email address'}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-3.5 rtl:left-auto rtl:right-3" />
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={e => setEmailInput(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full bg-white rounded-xl py-3 pl-9 pr-3 rtl:pl-3 rtl:pr-9 text-neutral-900 border border-neutral-200 focus:border-black focus:outline-hidden"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 bg-black hover:bg-neutral-800 disabled:bg-neutral-400 text-white font-bold text-xs rounded-full transition-all cursor-pointer shadow-xs active:scale-95"
              >
                {isSubmitting
                  ? language === 'AR' ? 'جارٍ الإرسال...' : 'Sending...'
                  : language === 'AR' ? 'إرسال رمز التحقق' : 'Send verification code'}
              </button>
            </form>
          ) : (
            /* Step 2: Enter OTP Code */
            <form onSubmit={handleVerifyOtp} className="space-y-4 text-xs">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-[11px] leading-relaxed">
                {language === 'AR'
                  ? `تم إرسال رمز التحقق إلى${emailInput}. راجِع الوارد.`
                  : `Verification code sent to ${emailInput}. Check your inbox.`}
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {language === 'AR' ? 'أدخل رمز التحقق' : 'Enter the verification code'}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-neutral-400 absolute left-3 top-3.5 rtl:left-auto rtl:right-3" />
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={e => setOtpCode(e.target.value)}
                    placeholder="482910"
                    className="w-full bg-white rounded-xl py-3 pl-9 pr-3 rtl:pl-3 rtl:pr-9 text-neutral-900 font-mono font-bold tracking-widest text-center border border-neutral-200 focus:border-black focus:outline-hidden text-base"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    if (!clerk?.signIn || !clerk.signUp) return;
                    void sendClerkEmailCode(clerk.signIn, clerk.signUp, emailInput.trim())
                      .then((mode) => {
                        setEmailMode(mode);
                        showToast(language === 'AR' ? 'أُعيد إرسال رمز التحقق.' : 'Verification code sent again.');
                      })
                      .catch(() => setAuthErrorCode('RESEND_FAILED'));
                  }}
                  className="text-blue-600 hover:underline font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{language === 'AR' ? 'إعادة إرسال الرمز' : 'Resend Code'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setOtpStep(false)}
                  className="text-neutral-500 hover:text-black cursor-pointer"
                >
                  {language === 'AR' ? 'تعديل البريد' : 'Change Email'}
                </button>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 bg-black hover:bg-neutral-800 text-white font-bold text-xs rounded-full transition-all cursor-pointer shadow-xs active:scale-95"
              >
                {language === 'AR' ? 'تأكيد الرمز وتسجيل الدخول' : 'Verify & Sign In'}
              </button>
            </form>
          )}

        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white py-10 text-start text-neutral-900 selection:bg-neutral-900 selection:text-white">
      <div className="max-w-[1360px] mx-auto px-4 lg:px-8 space-y-8">
        {/* User Card Header */}
        <div className="p-6 sm:p-8 rounded-3xl bg-[#F8F9FA] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 border border-neutral-100">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-black text-white flex items-center justify-center font-bold text-xl shadow-xs">
              {(user.name || user.email || '?').charAt(0)}
            </div>
            <div className="space-y-1">
              <h1 className="honor-heading text-xl sm:text-2xl font-bold text-black tracking-normal">
                {user.name || sfCustomer?.name || user.email || sfCustomer?.email}
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500 font-mono">
                {(user.email || sfCustomer?.email) ? (
                  <span>{user.email || sfCustomer?.email}</span>
                ) : null}
                {(user.phone || sfCustomer?.phone) ? (
                  <span>· {user.phone || sfCustomer?.phone}</span>
                ) : null}
                {user.city ? <span>· {user.city}</span> : null}
              </div>
              <div className="flex items-center gap-2 pt-1 text-xs">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>{language === 'AR' ? 'عضوية موثقة' : 'Verified Member'}</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[11px]">
                  <Award className="w-3 h-3 text-amber-600" />
                  <span>{loyaltyPoints} {language === 'AR' ? 'نقطة مكافآت' : 'Points'}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              onClick={() => {
                const latest = allOrders[0];
                if (latest) {
                  setLastOrder({
                    id: String(latest.id || latest.orderNumber),
                    orderNumber: String(latest.orderNumber),
                    date: String(latest.date || ''),
                    items: Array.isArray(latest.items) ? latest.items : [],
                    total: Number(latest.total) || 0,
                    shippingFee:
                      typeof latest.shippingFee === 'number' ? latest.shippingFee : undefined,
                    paymentMethod: String(latest.paymentMethod || ''),
                    shippingAddress: {
                      name: latest.shippingAddress?.name || user.name || '',
                      phone: latest.shippingAddress?.phone || user.phone || '',
                      city: latest.shippingAddress?.city || '',
                      district: latest.shippingAddress?.district || '',
                      street: latest.shippingAddress?.street || '',
                    },
                    status: String(latest.status || 'pending'),
                  });
                }
                navigateTo('thankyou');
              }}
              className="flex-1 sm:flex-initial px-4 py-2 rounded-full text-xs font-semibold text-neutral-800 hover:text-black transition-colors cursor-pointer bg-neutral-200 hover:bg-neutral-300"
            >
              {language === 'AR' ? 'آخر فاتورة' : 'Latest Invoice'}
            </button>

            <button
              onClick={logoutUser}
              className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-red-600 hover:text-red-700 transition-colors cursor-pointer bg-red-50 hover:bg-red-100"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{language === 'AR' ? 'تسجيل الخروج' : 'Log Out'}</span>
            </button>
          </div>
        </div>

        <div id="coffee-profile-account" className="scroll-mt-24" />
        <div id="coffee-profile-settings" className="scroll-mt-24" />
        <div id="coffee-profile-notifications" className="rounded-2xl border border-neutral-100 bg-[#F8F9FA] p-5 scroll-mt-24 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-neutral-900">
              {language === 'AR' ? 'الإشعارات' : 'Notifications'}
            </h2>
            <span className="text-[10px] font-mono text-neutral-500">
              {liveNotifs.length}
            </span>
          </div>
          {liveNotifs.length === 0 ? (
            <p className="text-xs text-neutral-500">
              {language === 'AR'
                ? 'لا توجد إشعارات جديدة لهذا المتجر.'
                : 'No new notifications for this store.'}
            </p>
          ) : (
            <ul className="space-y-2 max-h-56 overflow-y-auto">
              {liveNotifs.slice(0, 12).map((n) => (
                <li
                  key={n.id}
                  className="rounded-xl bg-white border border-neutral-100 px-3 py-2.5 text-xs space-y-0.5"
                >
                  <div className="font-bold text-neutral-900">
                    {customerNotificationEventLabel(n.event, isAr)}
                    {n.order_number ? (
                      <span className="font-mono text-neutral-500"> · #{n.order_number}</span>
                    ) : null}
                  </div>
                  {n.preview ? (
                    <p className="text-neutral-500 line-clamp-2">{n.preview}</p>
                  ) : null}
                  <div className="text-[10px] text-neutral-400 font-mono flex gap-2">
                    {n.created_at ? <span>{String(n.created_at).slice(0, 16).replace('T', ' ')}</span> : null}
                    {n.channel && n.channel !== 'in_app' ? <span>{n.channel}</span> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div id="coffee-profile-wishlist" className="rounded-2xl border border-neutral-100 bg-[#F8F9FA] p-5 scroll-mt-24">
          <h2 className="text-sm font-bold text-neutral-900 mb-1">
            {language === 'AR' ? 'المفضلة' : 'Wishlist'}
          </h2>
          <p className="text-xs text-neutral-500">
            {language === 'AR' ? 'قائمة المفضلة فارغة لهذا المتجر.' : 'Wishlist is empty for this store.'}
          </p>
        </div>

        <div id="coffee-profile-coupons" className="rounded-2xl border border-neutral-100 bg-[#F8F9FA] p-5 scroll-mt-24 space-y-2">
          <h2 className="text-sm font-bold text-neutral-900">
            {language === 'AR' ? 'قسائم مستخدمة على طلباتك' : 'Coupons used on your orders'}
          </h2>
          {usedCouponCodes.length === 0 ? (
            <p className="text-xs text-neutral-500">
              {language === 'AR' ? 'لم يُستخدم قسيمة على طلباتك بعد.' : 'No coupon applied on your orders yet.'}
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {usedCouponCodes.map((code) => (
                <li
                  key={code}
                  className="px-3 py-1 rounded-full bg-white border border-neutral-200 font-mono text-xs font-bold text-neutral-800"
                >
                  {code}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div id="coffee-profile-wallet" className="rounded-2xl border border-neutral-100 bg-[#F8F9FA] p-5 scroll-mt-24 space-y-2">
          <h2 className="text-sm font-bold text-neutral-900">
            {language === 'AR' ? 'بطاقات الهدايا' : 'Gift cards'}
          </h2>
          {giftCards.length === 0 ? (
            <p className="text-xs text-neutral-500">
              {language === 'AR'
                ? 'لا توجد بطاقات هدايا مرتبطة ببريدك في هذا المتجر.'
                : 'No gift cards linked to your email in this store.'}
            </p>
          ) : (
            <ul className="space-y-2">
              {giftCards.map((g) => (
                <li
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-neutral-100 px-3 py-2 text-xs"
                >
                  <span className="font-mono font-bold">{g.code}</span>
                  <span className="font-semibold text-emerald-800">
                    {isAr
                      ? `${Number(g.balance).toLocaleString()} ⃁`
                      : `⃁ ${Number(g.balance).toLocaleString()}`}
                  </span>
                  <span className="text-neutral-500">{g.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div id="coffee-profile-loyalty" className="scroll-mt-24">
          {activeStore?.id && sfCustomer?.customerId ? (
            <CustomerLoyaltyProfileSection
              storeId={activeStore.id}
              customerId={sfCustomer.customerId}
              customerName={user.name || sfCustomer.name}
              customerEmail={user.email || sfCustomer.email}
              customerPhone={user.phone || sfCustomer.phone}
              language={language === 'AR' || language === 'ar' ? 'AR' : 'EN'}
            />
          ) : (
            <div className="rounded-2xl border border-neutral-100 bg-[#F8F9FA] p-5">
              <h2 className="text-sm font-bold text-neutral-900 mb-1">
                {language === 'AR' ? 'نقاط الولاء' : 'Loyalty points'}
              </h2>
              <p className="text-xs text-neutral-500">
                {loyaltyPoints} {language === 'AR' ? 'نقطة في هذا المتجر' : 'points in this store'}
              </p>
            </div>
          )}
        </div>

        <div id="coffee-profile-pending_payment" className="space-y-3 scroll-mt-24">
          <h2 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
            <Package className="w-5 h-5 text-amber-600" />
            <span>{language === 'AR' ? 'بانتظار الدفع' : 'Pending payment'}</span>
          </h2>
          {pendingPaymentOrders.length === 0 ? (
            <p className="text-xs text-neutral-500 rounded-2xl border border-neutral-100 bg-[#F8F9FA] p-4">
              {language === 'AR' ? 'لا توجد طلبات بانتظار الدفع.' : 'No orders awaiting payment.'}
            </p>
          ) : (
            <div className="space-y-2">
              {pendingPaymentOrders.map((o: any) => (
                <div
                  key={o.orderNumber}
                  className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="font-mono font-bold">#{o.orderNumber}</span>
                  <span className="font-semibold text-amber-900">
                    {customerPaymentStatusLabel(String(o.paymentStatus || 'pending'), isAr)}
                  </span>
                  <span className="font-mono">
                    {isAr
                      ? `${Number(o.total || 0).toLocaleString()} ⃁`
                      : `⃁ ${Number(o.total || 0).toLocaleString()}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Order History — live track payment + shipping */}
        <div id="coffee-profile-orders" className="space-y-4 scroll-mt-24">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-neutral-900 flex items-center gap-2">
              <Package className="w-5 h-5 text-neutral-700" />
              <span>{language === 'AR' ? 'تتبع الطلبات والدفع والشحن' : 'Order, payment & shipping tracking'}</span>
            </h2>
            <span className="text-xs text-neutral-500 font-mono flex items-center gap-1.5">
              {ordersBusy ? <RefreshCw className="w-3 h-3 animate-spin" /> : null}
              {allOrders.length} {language === 'AR' ? 'طلبات' : 'Orders'}
            </span>
          </div>

          <div className="space-y-4">
            {allOrders.length === 0 ? (
              <p className="text-xs text-neutral-500 rounded-2xl border border-neutral-100 bg-[#F8F9FA] p-4">
                {language === 'AR' ? 'لا توجد طلبات لهذا المتجر بعد.' : 'No orders found for this store yet.'}
              </p>
            ) : null}
            {allOrders.map((order: any, oIdx: number) => (
              <div
                key={order.id || oIdx}
                className="p-5 sm:p-6 rounded-2xl bg-[#F8F9FA] border border-neutral-100 space-y-4"
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-neutral-200/70 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-neutral-900 bg-white px-2.5 py-1 rounded-md border border-neutral-200">
                      {order.orderNumber}
                    </span>
                    {order.date ? <span className="text-neutral-500 font-mono">{order.date}</span> : null}
                    {order.paymentMethod ? (
                      <span className="text-neutral-600 font-semibold">
                        · {localizePaymentMethod(order.paymentMethod, language === 'AR' ? 'ar' : 'en')}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{customerOrderStatusLabel(String(order.status || ''), isAr)}</span>
                    </span>
                    <span className="text-[11px] font-bold text-amber-900 bg-amber-100 px-2.5 py-1 rounded-full">
                      {customerPaymentStatusLabel(String(order.paymentStatus || 'pending'), isAr)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setLastOrder({
                          id: String(order.id || order.orderNumber),
                          orderNumber: String(order.orderNumber),
                          date: String(order.date || ''),
                          items: Array.isArray(order.items) ? order.items : [],
                          total: Number(order.total) || 0,
                          shippingFee:
                            typeof order.shippingFee === 'number' ? order.shippingFee : undefined,
                          paymentMethod: String(order.paymentMethod || ''),
                          shippingAddress: {
                            name: order.shippingAddress?.name || user.name || '',
                            phone: order.shippingAddress?.phone || user.phone || '',
                            city: order.shippingAddress?.city || '',
                            district: order.shippingAddress?.district || '',
                            street: order.shippingAddress?.street || '',
                          },
                          status: String(order.status || 'pending'),
                        });
                        navigateTo('thankyou');
                      }}
                      className="text-xs font-bold text-black underline hover:text-neutral-600 cursor-pointer"
                    >
                      {language === 'AR' ? 'عرض الفاتورة ومشاركتها' : 'View & Share Invoice'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-xl bg-white border border-neutral-100 px-3 py-2">
                    <div className="text-neutral-500 mb-0.5">
                      {language === 'AR' ? 'طريقة الدفع' : 'Payment method'}
                    </div>
                    <div className="font-bold text-neutral-900">
                      {order.paymentMethod
                        ? localizePaymentMethod(order.paymentMethod, language === 'AR' ? 'ar' : 'en')
                        : language === 'AR'
                          ? 'غير محدد'
                          : 'Unspecified'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-neutral-100 px-3 py-2">
                    <div className="text-neutral-500 mb-0.5">
                      {language === 'AR' ? 'الجوال' : 'Mobile'}
                    </div>
                    <div className="font-mono font-bold text-neutral-900" dir="ltr">
                      {order.shippingAddress?.phone || user.phone || (language === 'AR' ? '—' : '—')}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-neutral-100 px-3 py-2 sm:col-span-2">
                    <div className="text-neutral-500 mb-0.5">
                      {language === 'AR' ? 'موقع التوصيل' : 'Delivery location'}
                    </div>
                    <div className="font-bold text-neutral-900 break-words">
                      {[
                        order.shippingAddress?.city,
                        order.shippingAddress?.district,
                        order.shippingAddress?.street,
                      ]
                        .map((x) => String(x || '').trim())
                        .filter(Boolean)
                        .join(language === 'AR' ? ' · ' : ' · ') ||
                        (language === 'AR' ? 'بانتظار العنوان' : 'Waiting for address')}
                    </div>
                  </div>
                  {(order.couponCode || order.giftCardCode) ? (
                    <div className="rounded-xl bg-white border border-neutral-100 px-3 py-2 sm:col-span-2">
                      <div className="text-neutral-500 mb-0.5">
                        {language === 'AR' ? 'قسيمة / بطاقة هدايا' : 'Coupon / gift card'}
                      </div>
                      <div className="font-mono font-bold text-neutral-900 text-[11px]">
                        {[order.couponCode, order.giftCardCode].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                  ) : null}
                  <div className="rounded-xl bg-white border border-neutral-100 px-3 py-2">
                    <div className="text-neutral-500 mb-0.5">
                      {language === 'AR' ? 'حالة الشحن' : 'Shipping status'}
                    </div>
                    <div className="font-bold text-neutral-900">
                      {customerShippingStatusLabel(
                        String(order.shippingStatus || order.status || ''),
                        isAr,
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-neutral-100 px-3 py-2">
                    <div className="text-neutral-500 mb-0.5">
                      {language === 'AR' ? 'رقم التتبع' : 'Tracking number'}
                    </div>
                    <div className="font-mono font-bold text-neutral-900 break-all">
                      {order.trackingNumber || (language === 'AR' ? 'غير متوفر بعد' : 'Not available yet')}
                      {order.courierCode ? ` · ${order.courierCode}` : ''}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  {(Array.isArray(order.items) ? order.items : []).map((item: any, iIdx: number) => (
                    <div key={iIdx} className="flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-3 min-w-0">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.productName || ''}
                            className="w-12 h-12 object-contain rounded-xl bg-white p-1 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-white border border-neutral-100 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <h4 className="font-bold text-neutral-900 truncate">{item.productName}</h4>
                          <span className="text-[11px] text-neutral-500 block">
                            {cartChoiceLine(item, language === 'AR')}
                          </span>
                        </div>
                      </div>
                      <div className="text-end shrink-0">
                        <span className="font-mono font-bold text-neutral-900">
                          {language === 'AR'
                            ? `${(Number(item.unitPrice) * Number(item.quantity)).toLocaleString()}.00 ⃁`
                            : `⃁ ${(Number(item.unitPrice) * Number(item.quantity)).toLocaleString()}.00`}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-neutral-200/70 text-xs">
                  <span className="text-neutral-500">
                    {order.shippingAddress?.city}
                    {typeof order.shippingFee === 'number'
                      ? order.shippingFee <= 0
                        ? ` · ${language === 'AR' ? 'شحن مجاني' : 'Free shipping'}`
                        : ` · ${language === 'AR' ? `شحن ${order.shippingFee.toLocaleString()} ⃁` : `Shipping ⃁ ${order.shippingFee.toLocaleString()}`}`
                      : ''}
                  </span>
                  <div className="text-end">
                    <span className="text-neutral-500 mr-2">{language === 'AR' ? 'الإجمالي:' : 'Total:'}</span>
                    <span className="font-mono font-black text-sm text-neutral-950">
                      {language === 'AR'
                        ? `${Number(order.total || 0).toLocaleString()}.00 ⃁`
                        : `⃁ ${Number(order.total || 0).toLocaleString()}.00`}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ProfilePageClerk() {
  const { isLoaded, signIn, setActive } = useSignIn();
  const { signUp, setActive: setSignUpActive } = useSignUp();
  const { isSignedIn, user } = useUser();
  const { signOut } = useClerk();
  return (
    <ProfilePageBody
      clerk={{
        isLoaded,
        signIn,
        signUp,
        setActive: setActive ? (params) => setActive({ session: params.session }) : undefined,
        setSignUpActive: setSignUpActive ? (params) => setSignUpActive({ session: params.session }) : undefined,
        isSignedIn: Boolean(isSignedIn),
        email: user?.primaryEmailAddress?.emailAddress || '',
        name: user?.fullName || user?.firstName || '',
        signOut,
      }}
    />
  );
}

export const ProfilePage: React.FC = () => {
  if (!isClerkConfigured()) return <ProfilePageBody clerk={null} />;
  return <ProfilePageClerk />;
};
