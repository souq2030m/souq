import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useCart } from '../context/CartContext';
import { CartChoiceList } from './CartChoiceList';
import { cartProductTitle } from '../cartLine';
import { CartFulfillmentPicker } from './CartFulfillmentPicker';
import { useTenant } from '../../../context/TenantContext';
import { MapPin, Truck, ArrowRight, ArrowLeft, Tag, Gift } from 'lucide-react';
import {
  cartFulfillmentAvailability,
  moneySar,
  type CartFulfillmentChoice,
} from '../cartFulfillment';
import { PaymentGatewaySelector, type PaymentMethodId } from '../../../components/storefront/checkout/PaymentGatewaySelector';
import {
  CheckoutConfirmDialog,
  CheckoutResultDialog,
} from '../../../components/storefront/checkout/CheckoutOrderDialogs';
import {
  CheckoutShippingMethods,
  type CheckoutShippingMethodOption,
} from '../../../components/storefront/checkout/CheckoutShippingMethods';
import {
  CheckoutLocationPicker,
  type CheckoutGeoPoint,
} from '../../../components/storefront/checkout/CheckoutLocationPicker';
import { resolveCoffeeThemeSettings } from '../../settings/coffeeThemeDefaults';
import { submitPublicStorefrontOrder } from '../../../utils/submitStorefrontOrder';
import { buildCartLineSelectedOptions } from '../../../utils/storefrontPurchase';
import { readFirstTouchAttribution, readTrafficSource, readLandingPage } from '../../../utils/trafficSource';
import { trackStorefrontEvent } from '../../../utils/storefrontAnalytics';
import {
  calculateShippingRates,
  uploadStorefrontBankTransferProof,
  validateStorefrontGiftCard,
} from '../../../api/tenantApi';
import { isApiEnabled } from '../../../api/client';
import { useSaudiCityOptions } from '../../../hooks/useSaudiCityOptions';
import { SaudiMobileInput } from '../../../components/common/SaudiMobileInput';
import { isValidSaudiMobile, toSaudi00966 } from '../../../utils/phone';
import { mapApiLineToCartItem } from '../thankYouOrder';
import { readSfCustomer } from '../../flowersPremium/sfCustomerSession';
import { filterCheckoutShippingMethods } from '../checkoutShippingFilters';
import {
  clearCoffeeCheckoutDraft,
  markCoffeeCheckoutReturn,
  readCoffeeCheckoutDraft,
  saveCoffeeCheckoutDraft,
} from '../checkoutDraft';

export const CheckoutPage: React.FC = () => {
  const {
    cart,
    cartTotal,
    clearCart,
    navigateTo,
    language,
    setLastOrder,
    user,
    updateSignedInContact,
    products,
    appliedCoupon,
    couponDiscount,
    removeCoupon,
    applyCoupon,
    fulfillmentChoice,
    setFulfillmentChoice,
  } = useCart();
  const { addOrder, activeStore, syncOrderFromApi } = useTenant();
  const sfCustomer = activeStore?.id ? readSfCustomer(activeStore.id) : null;
  const { cities: saudiCities } = useSaudiCityOptions(activeStore?.id);
  const [orderError, setOrderError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resultDialog, setResultDialog] = useState<{
    variant: 'success' | 'error';
    title: string;
    message: string;
  } | null>(null);

  const [name, setName] = useState(user?.name || '');
  const [guestEmail, setGuestEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [couponCode, setCouponCode] = useState('');
  const [couponFeedback, setCouponFeedback] = useState('');
  const [giftCode, setGiftCode] = useState('');
  const [giftBalance, setGiftBalance] = useState(0);
  const [giftFeedback, setGiftFeedback] = useState('');
  const [city, setCity] = useState(language === 'AR' ? 'مكة المكرمة' : 'Makkah');
  const [district, setDistrict] = useState('');
  const [street, setStreet] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<
    'tabby' | 'tamara' | 'mada' | 'apple_pay' | 'card' | 'cod' | 'bank_transfer' | ''
  >('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [orderNote, setOrderNote] = useState('');
  const [shippingFee, setShippingFee] = useState(0);
  const [shippingHint, setShippingHint] = useState<string | null>(null);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingMethods, setShippingMethods] = useState<CheckoutShippingMethodOption[]>([]);
  const [selectedMethodId, setSelectedMethodId] = useState<string | null>(null);
  const [selectedMethodLabel, setSelectedMethodLabel] = useState<string>('');
  const [geo, setGeo] = useState<CheckoutGeoPoint | null>(null);
  const [bankProofFile, setBankProofFile] = useState<File | null>(null);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const checkoutFields = activeStore?.id
    ? resolveCoffeeThemeSettings(activeStore.id, activeStore).checkoutFields
    : undefined;
  const showShipping = checkoutFields?.showShipping !== false;
  const showOrderNote = checkoutFields?.showOrderNote === true;
  const showCoupon = checkoutFields?.showCoupon !== false;
  const showGiftCard = checkoutFields?.showGiftCard !== false;
  const allowGuestCheckout = checkoutFields?.allowGuest !== false;

  const cartWeightKg = useMemo(() => {
    let kg = 0;
    for (const line of cart) {
      const catalog = products.find((p) => String(p.id) === String(line.productId));
      const w = Number((catalog as { weight_kg?: number; weightKg?: number } | undefined)?.weight_kg
        ?? (catalog as { weightKg?: number } | undefined)?.weightKg
        ?? 1);
      kg += Math.max(0, w) * (line.quantity || 1);
    }
    return Math.max(0.1, Math.round(kg * 100) / 100);
  }, [cart, products]);

  const giftCardDiscount = Math.min(
    Math.max(0, giftBalance),
    Math.max(0, cartTotal - (Number(couponDiscount) || 0)),
  );
  const discountedSubtotal = Math.max(0, cartTotal - (Number(couponDiscount) || 0) - giftCardDiscount);
  const orderGrandTotal = discountedSubtotal + (Number.isFinite(shippingFee) ? shippingFee : 0);

  const moneyFmt = useMemo(
    () => (n: number) =>
      language === 'AR' ? `${n.toLocaleString()}⃁` : `⃁ ${n.toLocaleString()}`,
    [language],
  );

  const distanceKm = useMemo(() => {
    if (!geo) return undefined;
    // Approx distance from Makkah Haram center as local-delivery reference
    const makkah = { lat: 21.4225, lng: 39.8262 };
    const toRad = (d: number) => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(geo.lat - makkah.lat);
    const dLng = toRad(geo.lng - makkah.lng);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(makkah.lat)) * Math.cos(toRad(geo.lat)) * Math.sin(dLng / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
  }, [geo]);

  useEffect(() => {
    if (!activeStore?.id || cart.length === 0) return;
    const first = cart[0];
    trackStorefrontEvent(activeStore.id, 'begin_checkout', {
      path: typeof location !== 'undefined' ? location.pathname : '/checkout',
      meta: {
        product_id: first?.productId || undefined,
        product_name: first?.productName || undefined,
        product_ids: cart.map((it) => it.productId).filter(Boolean),
        items_count: cart.reduce((acc, curr) => acc + (curr.quantity || 1), 0),
        cart_total: cartTotal,
      },
    });
  }, [activeStore?.id]);

  useEffect(() => {
    if (!activeStore?.id || !selectedMethodId) return;
    trackStorefrontEvent(activeStore.id, 'add_shipping_info', {
      path: typeof location !== 'undefined' ? location.pathname : '/checkout',
      meta: {
        shipping_method_id: selectedMethodId,
        shipping_method: selectedMethodLabel || undefined,
        shipping_fee: shippingFee,
        city,
      },
    });
  }, [activeStore?.id, selectedMethodId]);

  useEffect(() => {
    if (!activeStore?.id || !paymentMethod) return;
    trackStorefrontEvent(activeStore.id, 'add_payment_info', {
      path: typeof location !== 'undefined' ? location.pathname : '/checkout',
      meta: { payment_method: paymentMethod },
    });
  }, [activeStore?.id, paymentMethod]);

  // Restore draft after Google / OTP signup (fields must not wipe when returning to checkout).
  useEffect(() => {
    if (!activeStore?.id || draftHydrated) return;
    const draft = readCoffeeCheckoutDraft(activeStore.id);
    if (draft) {
      if (draft.name) setName(draft.name);
      if (draft.guestEmail) setGuestEmail(draft.guestEmail);
      if (draft.phone) setPhone(draft.phone);
      if (draft.city) setCity(draft.city);
      if (draft.district) setDistrict(draft.district);
      if (draft.street) setStreet(draft.street);
      if (draft.orderNote) setOrderNote(draft.orderNote);
      if (draft.couponCode) setCouponCode(draft.couponCode);
      if (draft.giftCode) setGiftCode(draft.giftCode);
      if (draft.paymentMethod) {
        setPaymentMethod(draft.paymentMethod as typeof paymentMethod);
      }
      if (draft.selectedMethodId) setSelectedMethodId(draft.selectedMethodId);
      if (draft.fulfillmentChoice) {
        setFulfillmentChoice(draft.fulfillmentChoice as CartFulfillmentChoice);
      }
      if (draft.geo && Number.isFinite(draft.geo.lat) && Number.isFinite(draft.geo.lng)) {
        setGeo({ lat: draft.geo.lat, lng: draft.geo.lng });
      }
    }
    setDraftHydrated(true);
  }, [activeStore?.id, draftHydrated, setFulfillmentChoice]);

  const couponRestoreTried = useRef(false);
  useEffect(() => {
    if (!draftHydrated || couponRestoreTried.current || appliedCoupon?.code) return;
    const code = (couponCode || '').trim();
    if (!code) return;
    couponRestoreTried.current = true;
    void applyCoupon(code);
  }, [draftHydrated, appliedCoupon?.code, couponCode, applyCoupon]);

  // Persist draft while customer fills checkout (survives profile / Google / OTP round-trip).
  useEffect(() => {
    if (!activeStore?.id || !draftHydrated) return;
    saveCoffeeCheckoutDraft(activeStore.id, {
      name,
      guestEmail,
      phone,
      city,
      district,
      street,
      orderNote,
      paymentMethod: paymentMethod || undefined,
      selectedMethodId,
      fulfillmentChoice,
      couponCode,
      giftCode,
      geo,
    });
  }, [
    activeStore?.id,
    draftHydrated,
    name,
    guestEmail,
    phone,
    city,
    district,
    street,
    orderNote,
    paymentMethod,
    selectedMethodId,
    fulfillmentChoice,
    couponCode,
    giftCode,
    geo,
  ]);

  useEffect(() => {
    if (!showShipping || !activeStore?.id || !city.trim() || !isApiEnabled()) {
      setShippingFee(0);
      setShippingMethods([]);
      return;
    }
    let cancelled = false;
    setShippingLoading(true);
    const productIds = cart.map((it) => it.productId).filter(Boolean) as string[];
    // Drive API filter from fulfillment choice — never sticky shippingHint (that emptied lists).
    const fulfillmentMode =
      fulfillmentChoice === 'local_delivery'
        ? ('own_delivery' as const)
        : fulfillmentChoice === 'shipping'
          ? ('courier' as const)
          : undefined;
    void calculateShippingRates(activeStore.id, {
      city: city.trim(),
      order_total: cartTotal,
      total_weight_kg: cartWeightKg,
      distance_km: distanceKm,
      fulfillment_mode: fulfillmentMode,
      product_ids: productIds.length ? productIds : undefined,
    })
      .then((res) => {
        if (cancelled) return;
        const methods = (Array.isArray(res?.available_methods) ? res.available_methods : [])
          .map((row: any) => ({
            id: String(row?.id || ''),
            name: String(row?.name || ''),
            name_ar: row?.name_ar ?? null,
            type: row?.type ? String(row.type) : null,
            fee: Number(row?.fee ?? row?.rate ?? 0) || 0,
            is_free: Boolean(row?.is_free),
            estimated_delivery: row?.estimated_delivery ?? null,
            courier_code: row?.courier_code ?? null,
            fulfillment_mode: row?.fulfillment_mode ?? null,
            logo_url: row?.logo_url ?? null,
            is_cod_allowed: row?.is_cod_allowed !== false,
          }))
          .filter((m: CheckoutShippingMethodOption) => Boolean(m.id && m.name));
        setShippingMethods(methods);
        if (fulfillmentChoice === 'local_delivery') {
          setShippingHint('own_delivery');
        } else if (fulfillmentChoice === 'shipping') {
          setShippingHint('courier');
        } else if (res?.fulfillment_hint) {
          setShippingHint(String(res.fulfillment_hint));
        }

        const isPickupRow = (m: CheckoutShippingMethodOption) => {
          const type = String((m as { type?: string | null }).type || '');
          const mode = String(m.fulfillment_mode || '');
          const name = `${m.name || ''} ${m.name_ar || ''}`;
          return (
            type === 'local_pickup' ||
            mode === 'local_pickup' ||
            /pickup|استلام/i.test(name)
          );
        };

        setSelectedMethodId((prevId) => {
          const still = prevId && methods.some((m) => m.id === prevId);
          if (still) {
            const picked = methods.find((m) => m.id === prevId)!;
            setShippingFee(Number(picked.fee) || 0);
            setSelectedMethodLabel(
              language === 'AR' ? picked.name_ar || picked.name : picked.name,
            );
            return picked.id;
          }
          if (fulfillmentChoice === 'pickup') {
            const pickup = methods.find(isPickupRow);
            if (pickup) {
              setShippingFee(0);
              setSelectedMethodLabel(
                language === 'AR' ? pickup.name_ar || pickup.name : pickup.name,
              );
              return pickup.id;
            }
          }
          setSelectedMethodLabel('');
          setShippingFee(0);
          return null;
        });
      })
      .catch(() => {
        if (cancelled) return;
        setShippingFee(0);
        setShippingMethods([]);
      })
      .finally(() => {
        if (!cancelled) setShippingLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeStore?.id, city, cartTotal, showShipping, cart, distanceKm, language, cartWeightKg, fulfillmentChoice]);

  useEffect(() => {
    if (fulfillmentChoice === 'cod') {
      setPaymentMethod('cod');
    }
  }, [fulfillmentChoice]);

  const fulfillmentAvailability = useMemo(() => {
    const enriched = cart.map((item) => {
      if (item.allowShippingCompany != null || item.shippingMode != null) return item;
      const p = (products || []).find((x) => x.id === item.productId);
      if (!p) return item;
      const mode = p.shippingMode ?? null;
      const allowOwn = p.allowOwnDelivery !== false;
      return {
        ...item,
        shippingMode: mode,
        allowOwnDelivery: allowOwn,
        allowShippingCompany: p.allowShippingCompany !== false,
        allowPickup: mode === 'shipping_company' ? false : allowOwn,
        shippingPaymentOptions: p.shippingPaymentOptions ?? null,
      };
    });
    return cartFulfillmentAvailability(enriched);
  }, [cart, products]);

  const checkoutSignedIn =
    Boolean(user?.isLoggedIn) && Boolean(sfCustomer?.customerId);
  const canPlaceOrder = checkoutSignedIn || allowGuestCheckout;

  const visibleShippingMethods = useMemo(
    () =>
      filterCheckoutShippingMethods(
        shippingMethods,
        city,
        fulfillmentChoice,
      ),
    [shippingMethods, city, fulfillmentChoice],
  );

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponFeedback('');
    const res = await applyCoupon(couponCode);
    setCouponFeedback(res.message);
    if (res.success) setCouponCode('');
  };

  const handleApplyGiftCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setGiftFeedback('');
    if (!activeStore?.id) return;
    const res = await validateStorefrontGiftCard(activeStore.id, giftCode);
    if (!res.valid) {
      setGiftBalance(0);
      setGiftFeedback(
        language === 'AR'
          ? res.message?.includes('not found')
            ? 'بطاقة الهدايا غير صالحة'
            : 'بطاقة الهدايا غير نشطة أو رصيدها صفر'
          : res.message || 'Invalid or inactive gift card',
      );
      return;
    }
    setGiftBalance(res.balance);
    setGiftFeedback(
      language === 'AR'
        ? `تم تطبيق بطاقة الهدايا — الرصيد ${res.balance.toLocaleString()} ⃁`
        : `Gift card applied — balance SAR ${res.balance.toLocaleString()}`,
    );
  };

  const addressReady = Boolean(
    city.trim() && district.trim(),
  ) || Boolean(geo && Number.isFinite(geo.lat) && Number.isFinite(geo.lng));

  const paymentMethodLabel = (id: PaymentMethodId | '' | string | null | undefined): string => {
    const map: Record<PaymentMethodId, { ar: string; en: string }> = {
      mada: { ar: 'مدى', en: 'Mada' },
      apple_pay: { ar: 'آبل باي', en: 'Apple Pay' },
      card: { ar: 'بطاقة', en: 'Card' },
      tabby: { ar: 'تابي', en: 'Tabby' },
      tamara: { ar: 'تمارا', en: 'Tamara' },
      cod: { ar: 'الدفع عند الاستلام', en: 'Cash on Delivery' },
      bank_transfer: { ar: 'تحويل بنكي', en: 'Bank Transfer' },
    };
    const row = id && map[id as PaymentMethodId] ? map[id as PaymentMethodId] : null;
    if (!row) return language === 'AR' ? 'غير محدد' : 'Not selected';
    return language === 'AR' ? row.ar : row.en;
  };

  const showValidationAlert = (msg: string) => {
    setOrderError(msg);
    setResultDialog({
      variant: 'error',
      title: language === 'AR' ? 'حقل مطلوب' : 'Required field',
      message: msg,
    });
  };

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore?.id) return;
    if (!canPlaceOrder) {
      if (activeStore?.id) {
        markCoffeeCheckoutReturn(activeStore.id);
        saveCoffeeCheckoutDraft(activeStore.id, {
          name,
          guestEmail,
          phone,
          city,
          district,
          street,
          orderNote,
          paymentMethod: paymentMethod || undefined,
          selectedMethodId,
          fulfillmentChoice,
          couponCode,
          giftCode,
          geo,
          returnToCheckout: true,
        });
      }
      showValidationAlert(
        language === 'AR'
          ? 'يلزم تسجيل الدخول لإتمام الطلب. استخدم زر حسابي أعلاه — بياناتك محفوظة.'
          : 'Sign in is required to place an order. Use Account above — your details are saved.',
      );
      return;
    }
    if (!name.trim()) {
      showValidationAlert(
        language === 'AR' ? 'أدخل الاسم الكامل.' : 'Enter your full name.',
      );
      return;
    }
    const normalizedPhone = toSaudi00966(phone);
    if (!isValidSaudiMobile(normalizedPhone)) {
      showValidationAlert(
        language === 'AR'
          ? 'أدخل رقم جوال صحيح يبدأ بـ 5 (9 أرقام بعد 00966).'
          : 'Enter a valid mobile number starting with 5 (9 digits after 00966).',
      );
      return;
    }
    if (showShipping && !addressReady) {
      showValidationAlert(
        language === 'AR'
          ? 'أدخل المدينة والحي أو ثبّت الموقع على الخريطة.'
          : 'Enter city and district, or set your map pin.',
      );
      return;
    }
    if (!fulfillmentChoice) {
      showValidationAlert(
        language === 'AR'
          ? 'اختر الاستلام أو التوصيل المحلي أو الشحن أو الدفع عند الاستلام أولاً.'
          : 'Choose Pickup, Local Delivery, Shipping, or COD first.',
      );
      return;
    }
    if (showShipping && fulfillmentChoice !== 'pickup' && visibleShippingMethods.length > 0 && !selectedMethodId) {
      showValidationAlert(
        language === 'AR'
          ? fulfillmentChoice === 'local_delivery'
            ? 'اختر طريقة التوصيل المحلي للمتابعة.'
            : 'اختر طريقة الشحن للمتابعة.'
          : fulfillmentChoice === 'local_delivery'
            ? 'Select a local delivery option to continue.'
            : 'Select a shipping method to continue.',
      );
      return;
    }
    if (!paymentMethod) {
      showValidationAlert(
        language === 'AR'
          ? 'اختر وسيلة دفع متاحة (الوسائل غير المفعّلة تظهر كـ قريباً).'
          : 'Select an available payment method (disabled ones show Coming Soon).',
      );
      return;
    }
    if (paymentMethod === 'bank_transfer' && !bankProofFile) {
      showValidationAlert(
        language === 'AR'
          ? 'لقطة شاشة / إثبات التحويل البنكي إلزامي قبل إتمام الشراء.'
          : 'Bank transfer screenshot / proof is required before checkout can continue.',
      );
      return;
    }
    setOrderError('');
    setConfirmOpen(true);
  };

  const executePlaceOrder = () => {
    if (!activeStore?.id) return;
    if (!canPlaceOrder) {
      markCoffeeCheckoutReturn(activeStore.id);
      saveCoffeeCheckoutDraft(activeStore.id, {
        name,
        guestEmail,
        phone,
        city,
        district,
        street,
        orderNote,
        paymentMethod: paymentMethod || undefined,
        selectedMethodId,
        fulfillmentChoice,
        couponCode,
        giftCode,
        geo,
        returnToCheckout: true,
      });
      navigateTo('profile');
      return;
    }
    const normalizedPhone = toSaudi00966(phone);
    if (!isValidSaudiMobile(normalizedPhone)) return;
    setConfirmOpen(false);
    setIsProcessing(true);
    setOrderError('');
    const traffic = readTrafficSource();
    const firstTouch = readFirstTouchAttribution(activeStore?.id);
    const paymentLabel =
      paymentMethod === 'cod'
        ? 'Cash on Delivery'
        : paymentMethod === 'mada'
        ? 'Mada'
        : paymentMethod === 'apple_pay'
        ? 'Apple Pay'
        : paymentMethod === 'tabby'
        ? 'Tabby'
        : paymentMethod === 'tamara'
        ? 'Tamara'
        : paymentMethod === 'bank_transfer'
        ? 'Bank Transfer'
        : paymentMethod === 'card'
        ? 'Credit Card'
        : 'Credit Card';
    const cartSnapshot = cart.map((it) => ({ ...it }));
    const lineItems = cartSnapshot.map((it) => ({
      id: it.productId || it.id,
      sku: it.productId || it.id,
      name:
        cartProductTitle(
          it,
          language === 'AR',
          products.find((p) => String(p.id) === String(it.productId)),
        ) || (language === 'AR' ? 'منتج' : 'Product'),
      price: it.unitPrice || 0,
      quantity: it.quantity || 1,
      total: (it.unitPrice || 0) * (it.quantity || 1),
      image: it.image || it.selectedColor?.image || '',
    }));
    const customerNotes = [
      language === 'AR' ? `المدينة: ${city}` : `City: ${city}`,
      language === 'AR' ? `الحي: ${district}` : `District: ${district}`,
      language === 'AR' ? `الشارع: ${street}` : `Street: ${street}`,
      selectedMethodLabel
        ? language === 'AR'
          ? `الشحن: ${selectedMethodLabel}`
          : `Shipping: ${selectedMethodLabel}`
        : null,
      geo ? `Geo: ${geo.lat.toFixed(5)},${geo.lng.toFixed(5)}` : null,
      distanceKm != null ? `DistanceKm: ${distanceKm}` : null,
      appliedCoupon?.code
        ? language === 'AR'
          ? `قسيمة: ${appliedCoupon.code}`
          : `Coupon: ${appliedCoupon.code}`
        : null,
      orderNote.trim()
        ? language === 'AR'
          ? `ملاحظة: ${orderNote.trim()}`
          : `Note: ${orderNote.trim()}`
        : null,
    ]
      .filter(Boolean)
      .join(' · ');
    const selectedCourier =
      shippingMethods.find((m) => m.id === selectedMethodId)?.courier_code || null;
    const payload = {
      customerName: name,
      customerPhone: normalizedPhone,
      customerEmail: user?.email || guestEmail.trim() || undefined,
      deliveryLocation: `${city} - ${district}, ${street}${
        geo ? ` · ${geo.lat.toFixed(5)},${geo.lng.toFixed(5)}` : ''
      }`,
      itemsCount: cartSnapshot.reduce((acc, curr) => acc + (curr.quantity || 1), 0),
      items: lineItems,
      subtotal: discountedSubtotal,
      shippingFee,
      shippingMethodId: selectedMethodId || undefined,
      total: orderGrandTotal,
      deliveryMode: shippingHint === 'own_delivery' ? ('own_delivery' as const) : undefined,
      shippingCompany: selectedCourier || selectedMethodLabel || undefined,
      shippingStatus: 'pending' as const,
      status: 'pending' as const,
      paymentMethod: paymentLabel as any,
      paymentStatus: 'Pending' as const,
      source: traffic.source as any,
      sourceDetails: traffic.details,
      medium: traffic.medium,
      campaign: traffic.campaign,
      utmTerm: traffic.utmTerm,
      utmContent: traffic.utmContent,
      firstTouchSource: firstTouch.source,
      firstTouchMedium: firstTouch.medium,
      firstTouchCampaign: firstTouch.campaign,
      firstTouchUtmTerm: firstTouch.utmTerm,
      firstTouchUtmContent: firstTouch.utmContent,
      landingPage: readLandingPage() || firstTouch.landingPage,
      referralHost: traffic.referralHost || firstTouch.referralHost,
      customerNotes,
    };

    const selectedShippingRow = shippingMethods.find((m) => m.id === selectedMethodId);
    void submitPublicStorefrontOrder(
      activeStore.id,
      {
        customerName: name,
        customerPhone: normalizedPhone,
        customerEmail: user?.email || guestEmail.trim() || undefined,
        customerId: sfCustomer?.customerId || undefined,
        total: orderGrandTotal,
        deliveryLocation: payload.deliveryLocation,
        status: 'pending',
        paymentMethod: paymentLabel,
        paymentStatus: 'pending',
        source: traffic.source,
        sourceDetails: traffic.details,
        medium: traffic.medium,
        campaign: traffic.campaign,
        utmTerm: traffic.utmTerm,
        utmContent: traffic.utmContent,
        shippingFee: Number.isFinite(shippingFee) ? Number(shippingFee) : undefined,
        shippingMethodId: selectedMethodId || undefined,
        courierCode: selectedShippingRow?.courier_code || undefined,
        shippingStatus: 'pending',
        deliveryMode:
          shippingHint === 'own_delivery' || selectedShippingRow?.fulfillment_mode === 'own_delivery'
            ? 'own_delivery'
            : selectedShippingRow?.fulfillment_mode === 'courier'
              ? 'shipping_company'
              : undefined,
        customerNotes,
        couponCode: appliedCoupon?.code || undefined,
        couponDiscountType: appliedCoupon?.discountType,
        couponDiscountValue: appliedCoupon?.discountValue,
        giftCardCode: giftBalance > 0 && giftCode.trim() ? giftCode.trim().toUpperCase() : undefined,
        items: cartSnapshot.map((it) => {
          const catalog = products.find((p) => String(p.id) === String(it.productId));
          const selected = buildCartLineSelectedOptions(it, language === 'AR');
          const optionBits = Object.values(selected).filter(Boolean);
          const lineTitle =
            cartProductTitle(it, language === 'AR', catalog) ||
            (language === 'AR' ? 'منتج' : 'Product');
          const displayName = optionBits.length
            ? `${lineTitle} (${optionBits.slice(0, 3).join(' · ')})`
            : lineTitle;
          return {
            id: it.productId,
            name: displayName,
            quantity: it.quantity || 1,
            price: it.unitPrice || 0,
            variationId: it.variationId || null,
            selectedOptions: Object.keys(selected).length ? selected : null,
            sku: (catalog as { sku?: string } | undefined)?.sku || null,
            brand: (catalog as { brand?: string } | undefined)?.brand || null,
            category: (catalog as { category?: string } | undefined)?.category || null,
            imageUrl: it.image || (catalog as { images?: string[] } | undefined)?.images?.[0] || null,
          };
        }),
      },
      {
        syncOrderFromApi,
        addOrder,
        toAddOrderPayload: () => payload,
      },
    )
      .then(async (order) => {
        if (paymentMethod === 'bank_transfer' && bankProofFile && order?.id) {
          try {
            await uploadStorefrontBankTransferProof({
              store_id: activeStore.id,
              order_id: String(order.id),
              proof: bankProofFile,
            });
          } catch {
            setOrderError(
              language === 'AR'
                ? 'تم إنشاء الطلب لكن تعذر رفع إثبات التحويل — ارفعه من حسابك.'
                : 'Order created but transfer proof upload failed — upload it from your account.',
            );
          }
        }
        const apiItems = Array.isArray(order.items)
          ? order.items.map((it: any, idx: number) => mapApiLineToCartItem(it, idx, language === 'AR'))
          : [];
        const placedItems = cartSnapshot.length > 0 ? cartSnapshot : apiItems;
        const placed = {
          id: order.id,
          orderNumber: order.orderNumber,
          date: order.date,
          items: placedItems,
          total: orderGrandTotal,
          shippingFee: Number.isFinite(shippingFee) ? Number(shippingFee) : order.shippingFee,
          // Prefer API canonical method (Mada / COD / Tabby / Tamara / Bank Transfer / Visa/MC)
          paymentMethod: String(order.paymentMethod || paymentLabel || paymentMethod),
          shippingMethodLabel: selectedMethodLabel || undefined,
          customerEmail: user?.email || guestEmail.trim() || undefined,
          customerNotes: customerNotes || undefined,
          shippingAddress: { name, phone: normalizedPhone, city, district, street },
          status: 'Confirmed',
        };
        // Prefer API lines when cart snapshot somehow empty but API has rows
        if ((!placed.items || placed.items.length === 0) && apiItems.length > 0) {
          placed.items = apiItems;
        }
        if (user?.isLoggedIn) {
          updateSignedInContact(name, normalizedPhone, city, placed);
        }
        setLastOrder(placed);
        removeCoupon();
        clearCart();
        clearCoffeeCheckoutDraft(activeStore.id);
        setBankProofFile(null);
        if (activeStore?.id) {
          window.dispatchEvent(
            new CustomEvent('unityteck-order-updated', { detail: { storeId: activeStore.id } }),
          );
        }
        setResultDialog({
          variant: 'success',
          title: language === 'AR' ? 'تم استلام الطلب بنجاح' : 'Order placed successfully',
          message:
            language === 'AR'
              ? `رقم الطلب: ${order.orderNumber || order.id}\nوسيلة الدفع: ${paymentMethodLabel(paymentMethod)}\nالحالة: بانتظار تأكيد الدفع إن لزم.`
              : `Order: ${order.orderNumber || order.id}\nPayment: ${paymentMethodLabel(paymentMethod)}\nStatus: awaiting gateway confirmation when required.`,
        });
      })
      .catch(() => {
        const msg =
          language === 'AR' ? 'تعذر حفظ الطلب. حاول مرة أخرى.' : 'The order could not be saved. Try again.';
        setOrderError(msg);
        setResultDialog({
          variant: 'error',
          title: language === 'AR' ? 'فشل الطلب' : 'Order failed',
          message: msg,
        });
      })
      .finally(() => setIsProcessing(false));
  };

  if (cart.length === 0 && !resultDialog) {
    return (
      <div
        dir={language === 'AR' ? 'rtl' : 'ltr'}
        className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center bg-white text-neutral-900 selection:bg-neutral-900 selection:text-white"
      >
        <div className="w-20 h-20 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-800 mb-4">
          <Truck className="w-10 h-10" />
        </div>
        <h2 className="text-2xl font-bold text-neutral-900 mb-2">
          {language === 'AR' ? 'سلة التسوق فارغة' : 'Your Shopping Bag is Empty'}
        </h2>
        <p className="text-sm text-neutral-500 max-w-sm mb-6">
          {language === 'AR'
            ? 'يرجى إضافة منتجات إلى السلة قبل إتمام عملية الدفع.'
            : 'Please add equipment to your shopping bag before proceeding to checkout.'}
        </p>
        <button
          onClick={() => navigateTo('products')}
          className="px-8 py-3 bg-black hover:bg-neutral-800 text-white font-bold text-xs rounded-full transition-all flex items-center gap-2 cursor-pointer shadow-md"
        >
          <span>{language === 'AR' ? 'استكشف المنتجات' : 'Explore Products'}</span>
          <ArrowRight className={`w-4 h-4 shrink-0 ${language === 'AR' ? 'rotate-180' : ''}`} />
        </button>
      </div>
    );
  }

  return (
    <div
      dir={language === 'AR' ? 'rtl' : 'ltr'}
      className="min-h-screen bg-white py-4 sm:py-10 text-start text-neutral-900 selection:bg-neutral-900 selection:text-white overflow-x-hidden"
    >
      <div className="max-w-[1360px] mx-auto px-3 sm:px-4 lg:px-8 w-full min-w-0">
        <button
          type="button"
          onClick={() => navigateTo('cart')}
          className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-900 mb-4 sm:mb-6 transition-colors cursor-pointer"
        >
          <ArrowLeft className={`w-3.5 h-3.5 shrink-0 ${language === 'AR' ? 'rotate-180' : ''}`} />
          <span>{language === 'AR' ? 'العودة إلى سلة المشتريات' : 'Back to Shopping Bag'}</span>
        </button>

        <h1 className={`honor-heading text-xl sm:text-3xl font-bold text-black mb-5 sm:mb-8 ${
          language === 'AR' ? 'leading-[1.38] tracking-normal' : 'leading-tight tracking-[-0.01em]'
        }`}>
          {language === 'AR' ? 'إتمام الشراء والدفع الآمن' : 'Express Secure Checkout'}
        </h1>

        {!canPlaceOrder ? (
          <div className="mb-4 sm:mb-6 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs sm:text-sm text-amber-950 font-medium">
              {language === 'AR'
                ? 'يلزم تسجيل الدخول لإتمام الطلب (مرة واحدة). إن كنت مسجلاً مسبقاً فسجّل الدخول من حسابي.'
                : 'Sign in is required to place an order (one time). If you already have an account, sign in via Account.'}
            </p>
            <button
              type="button"
              onClick={() => {
                if (activeStore?.id) {
                  markCoffeeCheckoutReturn(activeStore.id);
                  saveCoffeeCheckoutDraft(activeStore.id, {
                    name,
                    guestEmail,
                    phone,
                    city,
                    district,
                    street,
                    orderNote,
                    paymentMethod: paymentMethod || undefined,
                    selectedMethodId,
                    fulfillmentChoice,
                    couponCode,
                    giftCode,
                    geo,
                    returnToCheckout: true,
                  });
                }
                navigateTo('profile');
              }}
              className="shrink-0 px-4 py-2 rounded-full bg-neutral-900 text-white text-xs font-bold cursor-pointer hover:bg-neutral-800"
            >
              {language === 'AR' ? 'حسابي / تسجيل الدخول' : 'Account / Sign in'}
            </button>
          </div>
        ) : null}

        <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-start">
          {/* Left Form: Shipping + Payment (8 cols) */}
          <div className="lg:col-span-8 space-y-4 sm:space-y-6 min-w-0 order-1">
            {/* 1. Delivery Address */}
            <div className="bg-[#F8F9FA] rounded-2xl sm:rounded-3xl p-4 sm:p-8 space-y-4 sm:space-y-5">
              <h3 className="font-extrabold text-sm sm:text-base text-neutral-900 flex items-center gap-2 pb-3 border-b border-neutral-200/50">
                <MapPin className="w-4 h-4 text-neutral-700 shrink-0" />
                <span>{language === 'AR' ? 'بيانات الشحن والتوصيل' : 'Shipping & Delivery Address'}</span>
              </h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 text-xs">
                <div className="min-w-0">
                  <label className="block font-semibold text-neutral-700 mb-1">
                    {language === 'AR' ? 'الاسم الكامل' : 'Full Name'}
                    <span className="text-rose-600 ms-0.5" aria-hidden="true">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    autoComplete="name"
                    className="w-full min-w-0 bg-white rounded-xl p-3.5 sm:p-3 text-sm sm:text-xs text-neutral-900 border border-neutral-200/90 focus:border-neutral-900 focus:outline-hidden"
                  />
                </div>

                <div className="min-w-0">
                  <label className="block font-semibold text-neutral-700 mb-1">
                    {language === 'AR' ? 'رقم الجوال' : 'Mobile Number'}
                    <span className="text-rose-600 ms-0.5" aria-hidden="true">*</span>
                  </label>
                  <SaudiMobileInput
                    value={phone}
                    onChange={setPhone}
                    isAr={language === 'AR'}
                    required
                  />
                </div>

                <div className="min-w-0 sm:col-span-2">
                  <label className="block font-semibold text-neutral-700 mb-1">
                    {language === 'AR' ? 'البريد الإلكتروني' : 'Email'}
                    <span className="ms-1 font-medium text-neutral-400">
                      ({language === 'AR' ? 'اختياري' : 'optional'})
                    </span>
                  </label>
                  <input
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    autoComplete="email"
                    className="w-full min-w-0 bg-white rounded-xl p-3 text-neutral-900 border border-neutral-200/90 focus:border-neutral-900 focus:outline-hidden"
                  />
                </div>

                {showShipping ? (
                  <div className="sm:col-span-2 space-y-5">
                    <CheckoutLocationPicker
                      isAr={language === 'AR'}
                      city={city}
                      district={district}
                      street={street}
                      onCityChange={setCity}
                      onDistrictChange={setDistrict}
                      onStreetChange={setStreet}
                      geo={geo}
                      onGeoChange={setGeo}
                      cities={saudiCities}
                      compactAddress
                    />
                    <CartFulfillmentPicker
                      isAr={language === 'AR'}
                      compact
                      value={fulfillmentChoice}
                      availability={fulfillmentAvailability}
                      onChange={(next: CartFulfillmentChoice) => {
                        setFulfillmentChoice(next);
                        setSelectedMethodId(null);
                        setShippingFee(0);
                        setSelectedMethodLabel('');
                        if (next === 'local_delivery') setShippingHint('own_delivery');
                        else if (next === 'shipping') setShippingHint('courier');
                        else setShippingHint(null);
                        if (next === 'cod' && fulfillmentAvailability.cod) {
                          setPaymentMethod('cod');
                        }
                        if (next === 'pickup') {
                          const pickup = shippingMethods.find((m) => {
                            const type = String((m as { type?: string | null }).type || '');
                            const nm = `${m.name || ''} ${m.name_ar || ''}`;
                            return type === 'local_pickup' || /pickup|استلام/i.test(nm);
                          });
                          if (pickup) {
                            setSelectedMethodId(pickup.id);
                            setShippingFee(0);
                            setSelectedMethodLabel(
                              language === 'AR' ? pickup.name_ar || pickup.name : pickup.name,
                            );
                          }
                        }
                      }}
                    />
                    {fulfillmentChoice === 'pickup' || !fulfillmentChoice ? null : (
                      <CheckoutShippingMethods
                        isAr={language === 'AR'}
                        methods={visibleShippingMethods}
                        selectedId={selectedMethodId}
                        loading={shippingLoading}
                        money={moneyFmt}
                        sectionTitle={
                          fulfillmentChoice === 'local_delivery'
                            ? language === 'AR'
                              ? 'خيارات التوصيل المحلي'
                              : 'Local Delivery Options'
                            : fulfillmentChoice === 'cod'
                              ? language === 'AR'
                                ? 'خيارات التوصيل للدفع عند الاستلام'
                                : 'Delivery Options for COD'
                              : language === 'AR'
                                ? 'طرق الشحن (شركات الشحن)'
                                : 'Shipping Methods (Couriers)'
                        }
                        onSelect={(m) => {
                          setSelectedMethodId(m.id);
                          setShippingFee(Number(m.fee) || 0);
                          setSelectedMethodLabel(
                            language === 'AR' ? m.name_ar || m.name : m.name,
                          );
                          if (m.fulfillment_mode === 'own_delivery') {
                            setShippingHint('own_delivery');
                          } else {
                            setShippingHint('courier');
                          }
                        }}
                      />
                    )}
                  </div>
                ) : null}
              </div>
              {showOrderNote ? (
                <label className="block text-xs font-semibold text-neutral-700 space-y-1">
                  <span>{language === 'AR' ? 'ملاحظة الطلب' : 'Order note'}</span>
                  <textarea
                    value={orderNote}
                    onChange={(e) => setOrderNote(e.target.value)}
                    data-checkout-note="on"
                    className="w-full bg-white rounded-xl p-3 text-neutral-900 border border-neutral-200/90 focus:border-neutral-900 focus:outline-hidden"
                  />
                </label>
              ) : null}
            </div>

            {/* 2. Authorized Payment Gateways */}
            <div className="bg-[#F8F9FA] rounded-2xl sm:rounded-3xl p-4 sm:p-8 min-w-0">
              {activeStore?.id ? (
              <PaymentGatewaySelector
                storeId={activeStore.id}
                totalAmount={orderGrandTotal}
                selectedMethod={(paymentMethod || 'mada') as PaymentMethodId}
                onMethodChange={(m) => {
                  setPaymentMethod(m);
                  if (m !== 'bank_transfer') setBankProofFile(null);
                }}
                language={language === 'AR' ? 'ar' : 'en'}
                customerName={name}
                customerPhone={phone}
                allowCod={fulfillmentAvailability.cod}
                requireBankProof
                bankProofFileName={bankProofFile?.name || null}
                onBankProofFileChange={setBankProofFile}
              />
              ) : (
                <div className="text-sm text-neutral-500 py-4 text-center">
                  {language === 'AR' ? 'بانتظار بيانات المتجر' : 'Waiting for store data'}
                </div>
              )}
            </div>
          </div>

          {/* Right Summary Box (4 cols) — on mobile sits under address, before payment via order */}
          <div className="lg:col-span-4 space-y-4 sm:space-y-6 min-w-0 order-2 lg:order-none lg:sticky lg:top-4">
            <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-[#F8F9FA] space-y-4 sm:space-y-5">
              <h2 className="text-base sm:text-lg font-bold text-neutral-900 pb-2 sm:pb-3 border-b border-neutral-200/50">
                {language === 'AR' ? 'ملخص ومحتويات الطلب' : 'Order Summary'}
              </h2>

              <div className="space-y-3 max-h-56 overflow-y-auto">
                {cart.map(item => {
                  const title = cartProductTitle(
                    item,
                    language === 'AR',
                    products.find((p) => String(p.id) === String(item.productId)),
                  );
                  return (
                  <div key={item.id} className="flex items-center gap-3 text-xs">
                    <img
                      src={item.image}
                      alt={title}
                      className="w-12 h-12 object-contain rounded-xl bg-white p-1 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-neutral-900 break-words">{title}</h4>
                      <span className="text-[11px] text-neutral-500 block">{item.quantity}x</span>
                      <CartChoiceList item={item} isAr={language === 'AR'} />
                      {item.customCornerSpecs && (
                        <span className="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded font-mono inline-block mt-0.5 break-words">
                          {item.customCornerSpecs.dimensions.width}×{item.customCornerSpecs.dimensions.depth}×{item.customCornerSpecs.dimensions.height} cm · {language === 'AR' ? item.customCornerSpecs.woodTypeNameAr : item.customCornerSpecs.woodTypeName}
                        </span>
                      )}
                    </div>
                    <span className="font-bold font-sans text-neutral-900 shrink-0">
                      {moneySar(item.unitPrice * item.quantity, language === 'AR')}
                    </span>
                  </div>
                  );
                })}
              </div>

              <div className="pt-3 space-y-2 text-xs text-neutral-600 border-t border-neutral-200/60">
                <div className="flex justify-between items-center">
                  <span>{language === 'AR' ? 'المجموع' : 'Subtotal'}</span>
                  <span className="font-sans font-semibold text-neutral-900">
                    {language === 'AR' ? `${cartTotal.toLocaleString()}.00 ⃁` : `⃁ ${cartTotal.toLocaleString()}.00`}
                  </span>
                </div>
                {giftCardDiscount > 0 ? (
                  <div className="flex justify-between items-center text-violet-700 font-medium">
                    <span>
                      {language === 'AR' ? 'بطاقة الهدايا' : 'Gift card'}
                    </span>
                    <span className="font-sans shrink-0">
                      {language === 'AR'
                        ? `−${giftCardDiscount.toLocaleString()}.00 ⃁`
                        : `−⃁ ${giftCardDiscount.toLocaleString()}.00`}
                    </span>
                  </div>
                ) : null}
                {couponDiscount > 0 && appliedCoupon?.code ? (
                  <div className="flex justify-between items-center text-emerald-700 font-medium">
                    <span>
                      {language === 'AR'
                        ? `خصم القسيمة (${appliedCoupon.code})`
                        : `Discount (${appliedCoupon.code})`}
                    </span>
                    <span className="font-sans shrink-0">
                      {language === 'AR'
                        ? `−${couponDiscount.toLocaleString()}.00 ⃁`
                        : `−⃁ ${couponDiscount.toLocaleString()}.00`}
                    </span>
                  </div>
                ) : null}
                {showShipping ? (
                  <div className="flex justify-between items-start gap-2 text-emerald-700 font-medium">
                    <span className="min-w-0">
                      {selectedMethodLabel
                        || (shippingHint === 'own_delivery'
                          ? language === 'AR'
                            ? 'التوصيل بواسطة المتجر'
                            : 'Store delivery'
                          : language === 'AR'
                            ? 'الشحن'
                            : 'Shipping')}
                      {shippingLoading ? '…' : ''}
                    </span>
                    <span className="font-sans shrink-0">
                      {shippingLoading
                        ? '—'
                        : !selectedMethodId && fulfillmentChoice !== 'pickup'
                          ? language === 'AR'
                            ? 'اختر طريقة'
                            : 'Select method'
                        : shippingFee <= 0 && fulfillmentChoice === 'pickup'
                          ? language === 'AR'
                            ? 'استلام'
                            : 'Pickup'
                        : shippingFee <= 0
                          ? language === 'AR'
                            ? 'مجاني'
                            : 'FREE'
                          : language === 'AR'
                            ? `${shippingFee.toLocaleString()}⃁`
                            : `⃁ ${shippingFee.toLocaleString()}`}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between items-center text-sm sm:text-base font-black text-neutral-900 pt-2 border-t border-neutral-200/60">
                  <span>{language === 'AR' ? 'المبلغ المطلوب سداده' : 'Total Amount'}</span>
                  <span className="font-sans text-base sm:text-lg text-neutral-900">
                    {language === 'AR'
                      ? `${orderGrandTotal.toLocaleString()}⃁`
                      : `⃁ ${orderGrandTotal.toLocaleString()}`}
                  </span>
                </div>
              </div>

              {showCoupon ? (
                <div data-checkout-coupon="on" className="pt-1 space-y-1">
                  <div className="flex gap-2">
                    <div className="relative flex-1 min-w-0">
                      <Tag
                        className={`w-4 h-4 text-neutral-500 absolute top-3 pointer-events-none ${
                          language === 'AR' ? 'right-3' : 'left-3'
                        }`}
                      />
                      <input
                        type="text"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        placeholder={language === 'AR' ? 'كود الخصم' : 'Coupon code'}
                        className={`w-full py-2.5 rounded-xl bg-white border border-neutral-200/90 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden uppercase font-mono ${
                          language === 'AR' ? 'pr-9 pl-3 text-right' : 'pl-9 pr-3 text-left'
                        }`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleApplyCoupon({ preventDefault() {} } as React.FormEvent)}
                      className="px-3 py-2.5 rounded-xl bg-neutral-900 text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      {language === 'AR' ? 'تطبيق' : 'Apply'}
                    </button>
                  </div>
                  {couponFeedback ? (
                    <p className="text-[10px] text-neutral-600">{couponFeedback}</p>
                  ) : null}
                </div>
              ) : null}

              {showGiftCard ? (
                <div data-checkout-gift-card="on" className="pt-1 space-y-1">
                  <div className="flex gap-2">
                    <div className="relative flex-1 min-w-0">
                      <Gift
                        className={`w-4 h-4 text-neutral-500 absolute top-3 pointer-events-none ${
                          language === 'AR' ? 'right-3' : 'left-3'
                        }`}
                      />
                      <input
                        type="text"
                        value={giftCode}
                        onChange={(e) => setGiftCode(e.target.value)}
                        placeholder={language === 'AR' ? 'بطاقة الهدايا' : 'Gift card code'}
                        className={`w-full py-2.5 rounded-xl bg-white border border-neutral-200/90 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden uppercase font-mono ${
                          language === 'AR' ? 'pr-9 pl-3 text-right' : 'pl-9 pr-3 text-left'
                        }`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleApplyGiftCard({ preventDefault() {} } as React.FormEvent)}
                      className="px-3 py-2.5 rounded-xl bg-neutral-800 text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      {language === 'AR' ? 'تحقق' : 'Verify'}
                    </button>
                  </div>
                  {giftFeedback ? (
                    <p className="text-[10px] text-neutral-600">{giftFeedback}</p>
                  ) : null}
                </div>
              ) : null}

              {!canPlaceOrder ? (
                <p className="text-[10px] text-amber-800 leading-relaxed font-semibold">
                  {language === 'AR'
                    ? 'يلزم تسجيل الدخول لإتمام الطلب. افتح حسابي ثم عد إلى إتمام الشراء.'
                    : 'Sign in is required to place an order. Open Account, then return to checkout.'}
                </p>
              ) : null}

              {orderError ? (
                <p className="text-[11px] text-rose-700">{orderError}</p>
              ) : null}

              <button
                type="submit"
                disabled={isProcessing}
                className="w-full py-3.5 sm:py-4 bg-black hover:bg-neutral-800 disabled:bg-neutral-400 text-white font-extrabold text-xs sm:text-sm rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                {isProcessing ? (
                  <span>{language === 'AR' ? 'جاري تأكيد ومعالجة الطلب...' : 'Processing order...'}</span>
                ) : (
                  <>
                    <span>{language === 'AR' ? 'تأكيد الطلب الآن' : 'Place Order Now'}</span>
                    <ArrowRight className={`w-4 h-4 shrink-0 ${language === 'AR' ? 'rotate-180' : ''}`} />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        <CheckoutConfirmDialog
          open={confirmOpen}
          locale={language === 'AR' ? 'ar' : 'en'}
          paymentLabel={paymentMethodLabel(paymentMethod)}
          totalLabel={
            language === 'AR'
              ? `${Number(orderGrandTotal || 0).toFixed(2)} ر.س`
              : `SAR ${Number(orderGrandTotal || 0).toFixed(2)}`
          }
          busy={isProcessing}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={executePlaceOrder}
        />
        <CheckoutResultDialog
          open={Boolean(resultDialog)}
          locale={language === 'AR' ? 'ar' : 'en'}
          variant={resultDialog?.variant || 'success'}
          title={resultDialog?.title || ''}
          message={resultDialog?.message || ''}
          onClose={() => {
            const wasSuccess = resultDialog?.variant === 'success';
            setResultDialog(null);
            if (wasSuccess) navigateTo('thankyou');
          }}
          primaryLabel={
            resultDialog?.variant === 'success'
              ? language === 'AR'
                ? 'متابعة التسوق'
                : 'Continue shopping'
              : undefined
          }
          onPrimary={() => {
            setResultDialog(null);
            if (resultDialog?.variant === 'success') navigateTo('products');
          }}
          secondaryLabel={
            resultDialog?.variant === 'success'
              ? language === 'AR'
                ? 'الرئيسية'
                : 'Home'
              : undefined
          }
          onSecondary={() => {
            setResultDialog(null);
            if (resultDialog?.variant === 'success') navigateTo('home');
          }}
        />
      </div>
    </div>
  );
};
