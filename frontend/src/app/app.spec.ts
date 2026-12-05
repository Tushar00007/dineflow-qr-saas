import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { App } from './app';
import { LandingPageComponent } from './features/landing/landing-page.component';
import { I18nService } from './core/services/i18n.service';
import { AuthService } from './core/services/auth.service';
import { VoiceAlertService } from './core/services/voice-alert.service';
import { CustomerMenuComponent } from './features/customer/customer-menu.component';

describe('DineFlow Frontend Suite', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App, LandingPageComponent, CustomerMenuComponent],
      providers: [provideRouter([]), provideHttpClient()]
    }).compileComponents();
  });

  it('should create root App component', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render LandingPageComponent with DineFlow branding', () => {
    const fixture = TestBed.createComponent(LandingPageComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('DineFlow');
    expect(el.textContent).toContain('Restaurant Admin');
    expect(el.textContent).toContain('Kitchen Display (KDS)');
  });

  it('should switch languages cleanly between English, Marathi, and Hindi', () => {
    const i18n = TestBed.inject(I18nService);
    const dish = { name: 'Paneer Tikka', name_mr: 'पनीर टिक्का', name_hi: 'पनीर टिक्का (हिंदी)' };

    i18n.setLanguage('en');
    expect(i18n.pickLocalized(dish, 'name')).toBe('Paneer Tikka');

    i18n.setLanguage('mr');
    expect(i18n.pickLocalized(dish, 'name')).toBe('पनीर टिक्का');
    expect(i18n.t('waterBottle')).toBe('पाण्याची बाटली');

    i18n.setLanguage('hi');
    expect(i18n.pickLocalized(dish, 'name')).toBe('पनीर टिक्का (हिंदी)');
    expect(i18n.t('waterBottle')).toBe('पानी की बोतल');
  });

  it('should enforce RBAC permissions and default role routing in AuthService', () => {
    const auth = TestBed.inject(AuthService);
    auth.setSession('fake-jwt', {
      id: 5,
      restaurantId: 1,
      roleId: 5,
      role: 'kitchen_staff',
      roleDisplayName: 'Kitchen Staff',
      fullName: 'Chef Vikram',
      email: 'kitchen@saffronsage.in',
      permissions: ['kds:view', 'kds:update']
    });

    expect(auth.hasPermission('kds:view')).toBe(true);
    expect(auth.hasPermission('reports:view')).toBe(false);
    expect(auth.hasPermission('settings:manage')).toBe(false);
    expect(auth.getDefaultRoute()).toBe('/kds');
  });

  it('should prevent unavailable food items from being added to cart in CustomerMenuComponent', () => {
    const fixture = TestBed.createComponent(CustomerMenuComponent);
    const comp = fixture.componentInstance;

    comp.addToCart({
      id: 12,
      category_id: 1,
      name: 'Sold Out Dish',
      price: 360,
      is_veg: 1,
      is_available: 0,
      is_featured: 0,
      is_popular: 0,
      prep_time_minutes: 15,
      stock_quantity: 0,
      display_order: 1
    });
    expect(comp.cartCount()).toBe(0);

    comp.addToCart({
      id: 1,
      category_id: 1,
      name: 'Smoked Paneer Tikka',
      price: 340,
      is_veg: 1,
      is_available: 1,
      is_featured: 1,
      is_popular: 1,
      prep_time_minutes: 16,
      stock_quantity: 40,
      display_order: 1
    });
    expect(comp.cartCount()).toBe(1);
    expect(comp.cartSubtotal()).toBe(340);
  });

  it('should format spoken order announcements in English, Marathi, and Hindi', () => {
    const voice = TestBed.inject(VoiceAlertService);
    const sampleOrder: any = {
      table_number: 'T-01',
      special_instructions: 'Less spicy',
      items: [
        { quantity: 2, item_name_snapshot: 'Smoked Paneer Tikka' },
        { quantity: 1, item_name_snapshot: 'Mango Lassi' }
      ]
    };

    voice.setVoiceLang('en');
    expect(voice.formatOrderSpeech(sampleOrder)).toContain('New order for Table T-01');
    expect(voice.formatOrderSpeech(sampleOrder)).toContain('2 Smoked Paneer Tikka');

    voice.setVoiceLang('mr');
    expect(voice.formatOrderSpeech(sampleOrder)).toContain('नवीन ऑर्डर! टेबल T-01');

    voice.setVoiceLang('hi');
    expect(voice.formatOrderSpeech(sampleOrder)).toContain('नया ऑर्डर! टेबल T-01');
  });
});
