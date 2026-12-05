import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  LucideAngularModule,
  Search,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Droplets,
  Sparkles,
  BellRing,
  Receipt,
  Clock,
  CheckCircle2,
  X,
  Wifi,
  WifiOff,
  UtensilsCrossed,
  Star,
  Flame,
  AlertTriangle
} from 'lucide-angular';
import { ApiService } from '../../core/services/api.service';
import { I18nService } from '../../core/services/i18n.service';
import { SocketService } from '../../core/services/socket.service';
import { ToastService } from '../../core/services/toast.service';
import {
  CartItem,
  Category,
  FoodItem,
  Order,
  OrderStatus,
  PublicRestaurantInfo,
  PublicTableInfo,
  RestaurantTable,
  ServiceRequest,
  ServiceRequestType,
  SupportedLanguage
} from '../../core/models/types';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

interface MenuPayload {
  restaurant: PublicRestaurantInfo;
  table: PublicTableInfo;
  categories: Category[];
  foodItems: FoodItem[];
  activeOrders: Order[];
  activeServiceRequests: ServiceRequest[];
}

@Component({
  selector: 'app-customer-menu',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, StatusBadgeComponent],
  templateUrl: './customer-menu.component.html',
  styleUrl: './customer-menu.component.scss'
})
export class CustomerMenuComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private socket = inject(SocketService);
  private toast = inject(ToastService);
  readonly i18n = inject(I18nService);

  readonly Search = Search;
  readonly ShoppingBag = ShoppingBag;
  readonly Plus = Plus;
  readonly Minus = Minus;
  readonly Trash2 = Trash2;
  readonly Droplets = Droplets;
  readonly Sparkles = Sparkles;
  readonly BellRing = BellRing;
  readonly Receipt = Receipt;
  readonly Clock = Clock;
  readonly CheckCircle2 = CheckCircle2;
  readonly X = X;
  readonly Wifi = Wifi;
  readonly WifiOff = WifiOff;
  readonly UtensilsCrossed = UtensilsCrossed;
  readonly Star = Star;
  readonly Flame = Flame;
  readonly AlertTriangle = AlertTriangle;

  restaurantSlug = '';
  tableToken = '';

  readonly loading = signal(true);
  readonly qrError = signal('');
  readonly restaurant = signal<PublicRestaurantInfo | null>(null);
  readonly table = signal<PublicTableInfo | null>(null);
  readonly categories = signal<Category[]>([]);
  readonly foodItems = signal<FoodItem[]>([]);
  readonly tableOrders = signal<Order[]>([]);
  readonly serviceRequests = signal<ServiceRequest[]>([]);

  readonly searchQuery = signal('');
  readonly selectedCategoryId = signal<number | 'all'>('all');
  readonly vegOnly = signal(false);

  readonly cart = signal<CartItem[]>([]);
  readonly cartOpen = signal(false);
  readonly ordersDrawerOpen = signal(false);
  readonly trackedOrder = signal<Order | null>(null);
  readonly submittingOrder = signal(false);

  guestName = '';
  guestPhone = '';
  specialInstructions = '';
  private currentIdempotencyKey = this.generateKey();

  // Service request modal
  readonly pendingServiceType = signal<ServiceRequestType | null>(null);
  serviceNote = '';
  readonly sendingServiceReq = signal(false);
  readonly cooldownMap = signal<Record<ServiceRequestType, number>>({
    water_bottle: 0,
    table_cleaning: 0,
    call_waiter: 0,
    request_bill: 0
  });

  readonly socketState = this.socket.connectionState;

  private subs = new Subscription();
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  readonly featuredItems = computed(() =>
    this.foodItems().filter((i) => Boolean(i.is_featured) && Boolean(i.is_available))
  );

  readonly popularItems = computed(() =>
    this.foodItems().filter((i) => Boolean(i.is_popular) && Boolean(i.is_available))
  );

  readonly filteredItems = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const catId = this.selectedCategoryId();
    const veg = this.vegOnly();
    return this.foodItems().filter((item) => {
      if (catId !== 'all' && item.category_id !== catId) return false;
      if (veg && !item.is_veg) return false;
      if (q) {
        const hay = `${item.name} ${item.name_hi || ''} ${item.name_mr || ''} ${item.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  readonly cartCount = computed(() => this.cart().reduce((acc, c) => acc + c.quantity, 0));

  readonly cartSubtotal = computed(() =>
    Number(this.cart().reduce((acc, c) => acc + Number(c.foodItem.price) * c.quantity, 0).toFixed(2))
  );

  readonly cartTax = computed(() => {
    const rate = this.restaurant()?.taxRate || 0;
    return Number(((this.cartSubtotal() * rate) / 100).toFixed(2));
  });

  readonly cartServiceCharge = computed(() => {
    const rate = this.restaurant()?.serviceChargeRate || 0;
    return Number(((this.cartSubtotal() * rate) / 100).toFixed(2));
  });

  readonly cartTotal = computed(() =>
    Number((this.cartSubtotal() + this.cartTax() + this.cartServiceCharge()).toFixed(2))
  );

  readonly trackingSteps: OrderStatus[] = ['pending', 'accepted', 'preparing', 'ready', 'served', 'completed'];

  readonly serviceCards: { type: ServiceRequestType; labelKey: string; descKey: string }[] = [
    { type: 'water_bottle', labelKey: 'waterBottle', descKey: 'waterBottleDesc' },
    { type: 'table_cleaning', labelKey: 'tableCleaning', descKey: 'tableCleaningDesc' },
    { type: 'call_waiter', labelKey: 'callWaiter', descKey: 'callWaiterDesc' },
    { type: 'request_bill', labelKey: 'requestBill', descKey: 'requestBillDesc' }
  ];

  ngOnInit(): void {
    this.subs.add(
      this.route.paramMap.subscribe((params) => {
        this.restaurantSlug = params.get('restaurantSlug') || '';
        this.tableToken = params.get('tableToken') || '';
        const orderNumberParam = params.get('orderNumber');
        this.loadMenu(orderNumberParam || undefined);
      })
    );

    this.subs.add(
      this.socket.orderUpdated$.subscribe((updated) => {
        this.tableOrders.update((list) => {
          const exists = list.some((o) => o.order_number === updated.order_number);
          return exists
            ? list.map((o) => (o.order_number === updated.order_number ? updated : o))
            : [updated, ...list];
        });
        if (this.trackedOrder()?.order_number === updated.order_number) {
          this.trackedOrder.set(updated);
        }
        this.toast.info(`Order ${updated.order_number}`, `Status: ${this.i18n.t('status_' + updated.status)}`);
      })
    );

    this.subs.add(
      this.socket.serviceRequestUpdated$.subscribe((req) => {
        this.serviceRequests.update((list) =>
          list.map((r) => (r.id === req.id ? { ...r, ...req } : r))
        );
        this.toast.info('Service Request Update', `${req.request_type.replace('_', ' ')} is now ${req.status.replace('_', ' ')}`);
      })
    );

    this.cooldownTimer = setInterval(() => {
      this.cooldownMap.update((map) => {
        let changed = false;
        const next = { ...map };
        (Object.keys(next) as ServiceRequestType[]).forEach((k) => {
          if (next[k] > 0) {
            next[k] -= 1;
            changed = true;
          }
        });
        return changed ? next : map;
      });
    }, 1000);
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    if (this.cooldownTimer) clearInterval(this.cooldownTimer);
    this.socket.disconnect();
  }

  private generateKey(): string {
    return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  resolveImage(url?: string | null): string {
    return this.api.resolveMediaUrl(url);
  }

  loadMenu(openTrackOrderNumber?: string): void {
    this.loading.set(true);
    this.qrError.set('');
    this.api.get<MenuPayload>(`/public/menu/${this.restaurantSlug}/${this.tableToken}`).subscribe({
      next: (res) => {
        const d = res.data;
        this.restaurant.set(d.restaurant);
        this.table.set(d.table);
        this.categories.set(d.categories);
        this.foodItems.set(d.foodItems);
        this.serviceRequests.set(d.activeServiceRequests);
        this.i18n.setLanguage(d.restaurant.defaultLanguage || 'en');

        const cdMap: Record<ServiceRequestType, number> = {
          water_bottle: 0,
          table_cleaning: 0,
          call_waiter: 0,
          request_bill: 0
        };
        for (const sr of d.activeServiceRequests) {
          if ((sr.cooldown_remaining_seconds || 0) > cdMap[sr.request_type]) {
            cdMap[sr.request_type] = sr.cooldown_remaining_seconds || 0;
          }
        }
        this.cooldownMap.set(cdMap);

        this.loadTableOrders(openTrackOrderNumber);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.qrError.set(err?.error?.message || 'This QR code is invalid, revoked, or expired.');
      }
    });
  }

  loadTableOrders(openTrackOrderNumber?: string): void {
    this.api.get<Order[]>(`/public/orders/${this.restaurantSlug}/${this.tableToken}`).subscribe({
      next: (res) => {
        const orders = res.data || [];
        this.tableOrders.set(orders);
        const orderNumbers = orders.map((o) => o.order_number);
        this.socket.connectCustomer(this.restaurantSlug, this.tableToken, orderNumbers);
        if (openTrackOrderNumber) {
          this.openOrderTracking(openTrackOrderNumber);
        }
      }
    });
  }

  setLanguage(lang: SupportedLanguage): void {
    this.i18n.setLanguage(lang);
  }

  getWelcomeText(): string {
    const r = this.restaurant();
    if (!r) return '';
    return this.i18n.pickLocalized(r as unknown as Record<string, unknown>, 'welcomeMessage');
  }

  getQty(foodItemId: number): number {
    return this.cart().find((c) => c.foodItem.id === foodItemId)?.quantity || 0;
  }

  addToCart(item: FoodItem): void {
    if (!item.is_available) return;
    this.cart.update((list) => {
      const idx = list.findIndex((c) => c.foodItem.id === item.id);
      if (idx >= 0) {
        return list.map((c, i) => (i === idx ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...list, { foodItem: item, quantity: 1 }];
    });
  }

  decrementFromCart(foodItemId: number): void {
    this.cart.update((list) =>
      list
        .map((c) => (c.foodItem.id === foodItemId ? { ...c, quantity: c.quantity - 1 } : c))
        .filter((c) => c.quantity > 0)
    );
  }

  removeFromCart(foodItemId: number): void {
    this.cart.update((list) => list.filter((c) => c.foodItem.id !== foodItemId));
  }

  placeOrder(): void {
    if (!this.cart().length || this.submittingOrder()) return;
    this.submittingOrder.set(true);

    const payload = {
      restaurantSlug: this.restaurantSlug,
      tableToken: this.tableToken,
      idempotencyKey: this.currentIdempotencyKey,
      customerName: this.guestName || undefined,
      customerPhone: this.guestPhone || undefined,
      language: this.i18n.lang(),
      specialInstructions: this.specialInstructions || undefined,
      items: this.cart().map((c) => ({
        foodItemId: c.foodItem.id,
        quantity: c.quantity,
        specialNote: c.specialNote || undefined
      }))
    };

    this.api.post<Order>('/public/orders', payload).subscribe({
      next: (res) => {
        this.submittingOrder.set(false);
        const order = res.data;
        this.cart.set([]);
        this.specialInstructions = '';
        this.currentIdempotencyKey = this.generateKey();
        this.cartOpen.set(false);

        this.tableOrders.update((list) => {
          const exists = list.some((o) => o.order_number === order.order_number);
          return exists ? list : [order, ...list];
        });
        this.socket.joinOrderRoom(this.restaurantSlug, this.tableToken, order.order_number);
        this.trackedOrder.set(order);
        this.toast.success(this.i18n.t('orderConfirmed'), `#${order.order_number}`);
      },
      error: (err) => {
        this.submittingOrder.set(false);
        this.toast.error('Order Could Not Be Placed', err?.error?.message || 'Please check your cart items.');
      }
    });
  }

  openOrderTracking(orderNumber: string): void {
    this.api.get<{ order: Order }>(`/public/orders/${this.restaurantSlug}/${this.tableToken}/${orderNumber}`).subscribe({
      next: (res) => {
        this.trackedOrder.set(res.data.order);
        this.ordersDrawerOpen.set(false);
        this.socket.joinOrderRoom(this.restaurantSlug, this.tableToken, orderNumber);
      },
      error: () => {
        this.toast.error('Order Not Found', `Could not load order ${orderNumber}`);
      }
    });
  }

  openServicePrompt(type: ServiceRequestType): void {
    if ((this.cooldownMap()[type] || 0) > 0) {
      this.toast.warning(
        'Cooldown Active',
        `${this.i18n.t('cooldownActive')} ${this.cooldownMap()[type]}s`
      );
      return;
    }
    this.serviceNote = '';
    this.pendingServiceType.set(type);
  }

  submitServiceRequest(): void {
    const type = this.pendingServiceType();
    if (!type || this.sendingServiceReq()) return;
    this.sendingServiceReq.set(true);

    this.api
      .post<ServiceRequest>('/public/service-requests', {
        restaurantSlug: this.restaurantSlug,
        tableToken: this.tableToken,
        requestType: type,
        customerNote: this.serviceNote || undefined
      })
      .subscribe({
        next: (res) => {
          this.sendingServiceReq.set(false);
          this.pendingServiceType.set(null);
          const created = res.data;
          this.serviceRequests.update((list) => [created, ...list]);
          const cd = created.cooldown_remaining_seconds || this.restaurant()?.serviceRequestCooldownSeconds || 120;
          this.cooldownMap.update((m) => ({ ...m, [type]: cd }));
          this.toast.success('Request Sent', 'Our staff has been notified.');
        },
        error: (err) => {
          this.sendingServiceReq.set(false);
          const retryAfter = err?.error?.details?.retryAfterSeconds;
          if (retryAfter) {
            this.cooldownMap.update((m) => ({ ...m, [type]: retryAfter }));
          }
          this.toast.error('Request Not Sent', err?.error?.message || 'Please try again shortly.');
        }
      });
  }

  isStepReached(currentStatus: OrderStatus, step: OrderStatus): boolean {
    if (currentStatus === 'cancelled') return false;
    return this.trackingSteps.indexOf(currentStatus) >= this.trackingSteps.indexOf(step);
  }
}
