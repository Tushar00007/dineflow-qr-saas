import { Injectable, signal } from '@angular/core';
import { SupportedLanguage } from '../models/types';

const TRANSLATIONS: Record<SupportedLanguage, Record<string, string>> = {
  en: {
    searchPlaceholder: 'Search dishes, curries, beverages...',
    vegOnly: 'Veg Only',
    allCategories: 'All Dishes',
    featuredDishes: 'Chef Featured',
    popularDishes: 'Guest Favorites',
    menuTitle: 'Crafted Menu',
    unavailable: 'Currently Unavailable',
    addToCart: 'Add',
    viewCart: 'View Cart',
    yourOrder: 'Your Table Cart',
    emptyCart: 'Your cart is empty. Tap + Add on any dish to begin.',
    subtotal: 'Subtotal',
    tax: 'Tax',
    serviceCharge: 'Service Charge',
    grandTotal: 'Grand Total',
    guestName: 'Your Name (Optional)',
    guestPhone: 'Phone Number (Optional)',
    specialInstructions: 'Special Cooking Instructions',
    placeOrder: 'Confirm & Place Order',
    placingOrder: 'Sending to Kitchen...',
    orderConfirmed: 'Order Confirmed!',
    trackOrder: 'Track Live Order',
    activeOrders: 'Active Table Orders',
    tableServices: 'Table Assistance',
    waterBottle: 'Water Bottle',
    waterBottleDesc: 'Chilled or room-temp water',
    tableCleaning: 'Table Cleaning',
    tableCleaningDesc: 'Quick wipe & reset',
    callWaiter: 'Call Waiter',
    callWaiterDesc: 'Speak with our host',
    requestBill: 'Request Bill',
    requestBillDesc: 'Bring table check',
    optionalNote: 'Add a quick note (optional)',
    sendRequest: 'Send Request',
    cooldownActive: 'Available in',
    estPrep: 'Est. Prep Time',
    mins: 'mins',
    status_pending: 'Order Received',
    status_accepted: 'Accepted by Kitchen',
    status_preparing: 'Being Prepared',
    status_ready: 'Ready for Pickup / Pass',
    status_served: 'Served to Table',
    status_completed: 'Completed',
    status_cancelled: 'Cancelled'
  },
  mr: {
    searchPlaceholder: 'पदार्थ, करी, पेये शोधा...',
    vegOnly: 'फक्त शाकाहारी',
    allCategories: 'सर्व पदार्थ',
    featuredDishes: 'शेफ स्पेशल',
    popularDishes: 'लोकप्रिय पदार्थ',
    menuTitle: 'आमचा मेनू',
    unavailable: 'सध्या उपलब्ध नाही',
    addToCart: 'जोडा',
    viewCart: 'कार्ट पहा',
    yourOrder: 'तुमची ऑर्डर',
    emptyCart: 'तुमची कार्ट रिकामी आहे. ऑर्डर करण्यासाठी पदार्थ निवडा.',
    subtotal: 'उप-एकूण',
    tax: 'कर',
    serviceCharge: 'सेवा शुल्क',
    grandTotal: 'एकूण रक्कम',
    guestName: 'तुमचे नाव (ऐच्छिक)',
    guestPhone: 'मोबाईल नंबर (ऐच्छिक)',
    specialInstructions: 'विशेष सूचना (उदा. कमी तिखट)',
    placeOrder: 'ऑर्डर निश्चित करा',
    placingOrder: 'किचनकडे पाठवत आहे...',
    orderConfirmed: 'ऑर्डर निश्चित झाली!',
    trackOrder: 'लाईव्ह ट्रॅकिंग पहा',
    activeOrders: 'सुरू असलेल्या ऑर्डर्स',
    tableServices: 'टेबल सेवा',
    waterBottle: 'पाण्याची बाटली',
    waterBottleDesc: 'थंड किंवा साधे पाणी',
    tableCleaning: 'टेबल स्वच्छता',
    tableCleaningDesc: 'त्वरित साफसफाई',
    callWaiter: 'वेटर बोलवा',
    callWaiterDesc: 'कर्मचाऱ्याशी बोला',
    requestBill: 'बिल मागवा',
    requestBillDesc: 'टेबलचे बिल आणा',
    optionalNote: 'टीप लिहा (ऐच्छिक)',
    sendRequest: 'विनंती पाठवा',
    cooldownActive: 'पुन्हा उपलब्ध:',
    estPrep: 'अंदाजे वेळ',
    mins: 'मिनिटे',
    status_pending: 'ऑर्डर प्राप्त झाली',
    status_accepted: 'किचनने स्वीकारली',
    status_preparing: 'तयार होत आहे',
    status_ready: 'सर्व्ह करण्यासाठी तयार',
    status_served: 'टेबलवर दिली',
    status_completed: 'पूर्ण झाली',
    status_cancelled: 'रद्द केली'
  },
  hi: {
    searchPlaceholder: 'व्यंजन, करी, पेय खोजें...',
    vegOnly: 'केवल शाकाहारी',
    allCategories: 'सभी व्यंजन',
    featuredDishes: 'शेफ स्पेशल',
    popularDishes: 'लोकप्रिय व्यंजन',
    menuTitle: 'हमारा मेनू',
    unavailable: 'अभी उपलब्ध नहीं',
    addToCart: 'जोड़ें',
    viewCart: 'कार्ट देखें',
    yourOrder: 'आपका ऑर्डर',
    emptyCart: 'आपका कार्ट खाली है। शुरू करने के लिए कोई व्यंजन चुनें।',
    subtotal: 'उप-कुल',
    tax: 'कर',
    serviceCharge: 'सर्विस चार्ज',
    grandTotal: 'कुल राशि',
    guestName: 'आपका नाम (वैकल्पिक)',
    guestPhone: 'फ़ोन नंबर (वैकल्पिक)',
    specialInstructions: 'विशेष निर्देश (जैसे कम मसालेदार)',
    placeOrder: 'ऑर्डर कन्फर्म करें',
    placingOrder: 'किचन में भेजा जा रहा है...',
    orderConfirmed: 'ऑर्डर कन्फर्म हो गया!',
    trackOrder: 'लाइव ट्रैक करें',
    activeOrders: 'चालू ऑर्डर्स',
    tableServices: 'टेबल सहायता',
    waterBottle: 'पानी की बोतल',
    waterBottleDesc: 'ठंडा या सामान्य पानी',
    tableCleaning: 'टेबल सफ़ाई',
    tableCleaningDesc: 'तुरंत सफ़ाई कराएं',
    callWaiter: 'वेटर बुलाएं',
    callWaiterDesc: 'स्टाफ से बात करें',
    requestBill: 'बिल मांगें',
    requestBillDesc: 'टेबल का बिल लाएं',
    optionalNote: 'नोट लिखें (वैकल्पिक)',
    sendRequest: 'अनुरोध भेजें',
    cooldownActive: 'पुनः उपलब्ध:',
    estPrep: 'अनुमानित समय',
    mins: 'मिनट',
    status_pending: 'ऑर्डर प्राप्त हुआ',
    status_accepted: 'किचन ने स्वीकार किया',
    status_preparing: 'तैयार हो रहा है',
    status_ready: 'परोसने के लिए तैयार',
    status_served: 'टेबल पर परोसा गया',
    status_completed: 'पूर्ण हुआ',
    status_cancelled: 'रद्द किया गया'
  }
};

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly lang = signal<SupportedLanguage>('en');

  setLanguage(lang: SupportedLanguage): void {
    this.lang.set(lang);
  }

  t(key: string): string {
    const current = this.lang();
    return TRANSLATIONS[current]?.[key] || TRANSLATIONS.en[key] || key;
  }

  pickLocalized(record: Record<string, any> | null | undefined, baseField: string): string {
    if (!record) return '';
    const l = this.lang();
    if (l === 'hi' && record[`${baseField}_hi`]) return record[`${baseField}_hi`];
    if (l === 'mr' && record[`${baseField}_mr`]) return record[`${baseField}_mr`];
    if (l === 'hi' && record[`${baseField}Hi`]) return record[`${baseField}Hi`];
    if (l === 'mr' && record[`${baseField}Mr`]) return record[`${baseField}Mr`];
    return record[baseField] || '';
  }
}
