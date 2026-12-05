import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  LucideAngularModule,
  ChefHat,
  Volume2,
  VolumeX,
  Clock,
  Check,
  Flame,
  Bell,
  ArrowLeft,
  LogOut,
  Wifi,
  WifiOff
} from 'lucide-angular';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { SocketService } from '../../core/services/socket.service';
import { ToastService } from '../../core/services/toast.service';
import { VoiceAlertService } from '../../core/services/voice-alert.service';
import { Order, SupportedLanguage } from '../../core/models/types';

@Component({
  selector: 'app-kds-board',
  standalone: true,
  imports: [CommonModule, RouterLink, LucideAngularModule],
  template: `
    <div class="kds-shell">
      <header class="kds-header">
        <div class="kds-brand">
          <div class="kds-icon"><lucide-icon [img]="ChefHat" [size]="24"></lucide-icon></div>
          <div>
            <h1>Kitchen Display System</h1>
            <span>{{ auth.currentUser()?.restaurantName }} • {{ auth.currentUser()?.fullName }}</span>
          </div>
        </div>

        <div class="kds-filters">
          @for (f of filters; track f.value) {
            <button
              type="button"
              class="f-pill"
              [class.active]="statusFilter() === f.value"
              (click)="statusFilter.set(f.value)"
            >
              {{ f.label }}
            </button>
          }
        </div>

        <div class="kds-tools">
          <div class="conn" [class.online]="socket.connectionState() === 'connected'">
            <lucide-icon [img]="socket.connectionState() === 'connected' ? Wifi : WifiOff" [size]="15"></lucide-icon>
            {{ socket.connectionState() === 'connected' ? 'LIVE' : 'SYNCING' }}
          </div>
          <div class="voice-lang-group">
            @for (l of voiceLangs; track l.code) {
              <button
                type="button"
                class="vl-pill"
                [class.active]="voice.voiceLang() === l.code"
                (click)="voice.setVoiceLang(l.code)"
              >
                {{ l.label }}
              </button>
            }
          </div>
          <button type="button" class="tool-btn" (click)="voice.toggleEnabled()">
            <lucide-icon [img]="voice.enabled() ? Volume2 : VolumeX" [size]="18"></lucide-icon>
            {{ voice.enabled() ? 'Voice On' : 'Muted' }}
          </button>
          <button type="button" class="tool-btn" (click)="testVoiceAlert()">
            <lucide-icon [img]="Bell" [size]="16"></lucide-icon> Test Voice
          </button>
          @if (auth.hasPermission('dashboard:view')) {
            <a routerLink="/admin/dashboard" class="tool-btn"><lucide-icon [img]="ArrowLeft" [size]="16"></lucide-icon> Admin</a>
          }
          <button type="button" class="tool-btn danger" (click)="logout()">
            <lucide-icon [img]="LogOut" [size]="16"></lucide-icon> Logout
          </button>
        </div>
      </header>

      <main class="kds-grid">
        @if (filteredOrders().length === 0) {
          <div class="kds-empty">
            <lucide-icon [img]="ChefHat" [size]="48"></lucide-icon>
            <h2>Kitchen Queue Clear</h2>
            <p>Incoming table orders will appear here automatically with a chime alert.</p>
          </div>
        } @else {
          @for (order of filteredOrders(); track order.id) {
            <article class="ticket" [class]="'status-' + order.status" [class.urgent]="getWaitMinutes(order) >= 20">
              <div class="ticket-head">
                <div>
                  <div class="t-table">TABLE {{ order.table_number }}</div>
                  <div class="t-num">#{{ order.order_number }}</div>
                </div>
                <div class="t-meta">
                  <button type="button" class="speak-ticket-btn" title="Speak Order" (click)="speakOrder(order)">
                    <lucide-icon [img]="Volume2" [size]="14"></lucide-icon> Speak
                  </button>
                  <span class="priority-badge" [class.urgent]="getWaitMinutes(order) >= 20" [class.high]="getWaitMinutes(order) >= 10 && getWaitMinutes(order) < 20">
                    {{ getWaitMinutes(order) >= 20 ? 'URGENT' : getWaitMinutes(order) >= 10 ? 'HIGH' : 'NORMAL' }}
                  </span>
                  <div class="wait-time"><lucide-icon [img]="Clock" [size]="14"></lucide-icon> {{ getWaitMinutes(order) }}m</div>
                </div>
              </div>

              <div class="ticket-status-bar">{{ order.status | uppercase }}</div>

              <ul class="ticket-items">
                @for (item of order.items; track $index) {
                  <li>
                    <span class="qty">{{ item.quantity }}×</span>
                    <div class="item-txt">
                      <strong>{{ item.item_name_snapshot }}</strong>
                      <span class="diet" [class.nonveg]="!item.is_veg_snapshot">{{ item.is_veg_snapshot ? 'VEG' : 'NON-VEG' }}</span>
                    </div>
                  </li>
                }
              </ul>

              @if (order.special_instructions) {
                <div class="ticket-note">NOTE: {{ order.special_instructions }}</div>
              }

              <div class="ticket-actions">
                @if (order.status === 'pending') {
                  <button type="button" class="kds-btn accept" (click)="advance(order, 'accepted')">
                    <lucide-icon [img]="Check" [size]="18"></lucide-icon> ACCEPT ORDER
                  </button>
                }
                @if (order.status === 'accepted') {
                  <button type="button" class="kds-btn start" (click)="advance(order, 'preparing')">
                    <lucide-icon [img]="Flame" [size]="18"></lucide-icon> START PREPARING
                  </button>
                }
                @if (order.status === 'preparing') {
                  <button type="button" class="kds-btn ready" (click)="advance(order, 'ready')">
                    <lucide-icon [img]="Bell" [size]="18"></lucide-icon> MARK READY
                  </button>
                }
                @if (order.status === 'ready') {
                  <div class="ready-banner">WAITING FOR SERVER PICKUP</div>
                }
              </div>
            </article>
          }
        }
      </main>
    </div>
  `,
  styles: [`
    .kds-shell {
      min-height: 100vh;
      background: var(--kds-bg);
      color: #f8fafc;
      display: flex;
      flex-direction: column;
    }
    .kds-header {
      padding: 16px 24px;
      background: #111827;
      border-bottom: 1px solid var(--kds-border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 14px;
    }
    .kds-brand {
      display: flex;
      align-items: center;
      gap: 12px;
      .kds-icon {
        width: 44px;
        height: 44px;
        border-radius: 12px;
        background: #4f46e5;
        display: grid;
        place-items: center;
      }
      h1 { margin: 0; font-size: 1.25rem; }
      span { font-size: 0.8rem; color: #94a3b8; }
    }
    .kds-filters {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .f-pill {
      padding: 8px 14px;
      border-radius: 10px;
      border: 1px solid var(--kds-border);
      background: var(--kds-surface);
      color: #cbd5e1;
      font-weight: 700;
      font-size: 0.82rem;
      cursor: pointer;
      &.active { background: #4f46e5; border-color: #4f46e5; color: #ffffff; }
    }
    .kds-tools {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .conn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 11px;
      border-radius: 999px;
      font-size: 0.74rem;
      font-weight: 800;
      background: rgba(239, 68, 68, 0.25);
      color: #fca5a5;
      &.online { background: rgba(16, 185, 129, 0.22); color: #6ee7b7; }
    }
    .tool-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 13px;
      border-radius: 10px;
      border: 1px solid var(--kds-border);
      background: var(--kds-surface);
      color: #f8fafc;
      font-size: 0.82rem;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      &.danger { color: #fca5a5; }
    }
    .voice-lang-group {
      display: inline-flex;
      background: var(--kds-surface);
      border: 1px solid var(--kds-border);
      border-radius: 10px;
      padding: 2px;
      .vl-pill {
        border: none;
        background: transparent;
        color: #94a3b8;
        font-size: 0.74rem;
        font-weight: 700;
        padding: 5px 8px;
        border-radius: 7px;
        cursor: pointer;
        &.active { background: #4f46e5; color: #ffffff; }
      }
    }
    .speak-ticket-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: rgba(79, 70, 229, 0.28);
      border: 1px solid rgba(129, 140, 248, 0.45);
      color: #e0e7ff;
      padding: 4px 8px;
      border-radius: 7px;
      font-size: 0.72rem;
      font-weight: 700;
      cursor: pointer;
      margin-bottom: 6px;
      margin-right: 6px;
      &:hover { background: #4f46e5; }
    }
    .kds-grid {
      padding: 22px;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
      gap: 18px;
      flex: 1;
    }
    .kds-empty {
      grid-column: 1 / -1;
      text-align: center;
      padding: 80px 20px;
      color: #64748b;
      h2 { color: #e2e8f0; margin: 14px 0 6px; }
    }
    .ticket {
      background: var(--kds-surface);
      border: 2px solid var(--kds-border);
      border-radius: 18px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      &.status-pending { border-color: #f59e0b; }
      &.status-accepted { border-color: #3b82f6; }
      &.status-preparing { border-color: #8b5cf6; }
      &.status-ready { border-color: #10b981; }
      &.urgent { box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.45); }
    }
    .ticket-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 12px;
      .t-table { font-size: 1.35rem; font-weight: 800; color: #ffffff; }
      .t-num { font-size: 0.82rem; color: #94a3b8; }
      .t-meta { text-align: right; }
      .wait-time { display: inline-flex; align-items: center; gap: 4px; font-size: 0.9rem; font-weight: 700; color: #fde68a; margin-top: 6px; }
    }
    .priority-badge {
      font-size: 0.7rem;
      font-weight: 800;
      padding: 3px 8px;
      border-radius: 6px;
      background: #334155;
      color: #e2e8f0;
      &.high { background: #d97706; color: #ffffff; }
      &.urgent { background: #dc2626; color: #ffffff; }
    }
    .ticket-status-bar {
      padding: 6px 10px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.06);
      font-size: 0.78rem;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-align: center;
      margin-bottom: 14px;
    }
    .ticket-items {
      list-style: none;
      padding: 0;
      margin: 0 0 14px;
      flex: 1;
      li {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 9px 0;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        .qty { font-size: 1.15rem; font-weight: 800; color: #fbbf24; min-width: 34px; }
        .item-txt {
          strong { display: block; font-size: 1.02rem; }
          .diet { font-size: 0.68rem; font-weight: 700; color: #34d399; &.nonveg { color: #f87171; } }
        }
      }
    }
    .ticket-note {
      background: rgba(245, 158, 11, 0.18);
      border: 1px solid rgba(245, 158, 11, 0.4);
      color: #fde68a;
      padding: 10px 12px;
      border-radius: 10px;
      font-size: 0.9rem;
      font-weight: 600;
      margin-bottom: 14px;
    }
    .kds-btn {
      width: 100%;
      padding: 14px;
      border-radius: 12px;
      border: none;
      color: #ffffff;
      font-size: 0.95rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
      &.accept { background: #2563eb; &:hover { background: #1d4ed8; } }
      &.start { background: #7c3aed; &:hover { background: #6d28d9; } }
      &.ready { background: #059669; &:hover { background: #047857; } }
    }
    .ready-banner {
      text-align: center;
      padding: 12px;
      border-radius: 10px;
      background: rgba(16, 185, 129, 0.2);
      color: #6ee7b7;
      font-weight: 800;
      font-size: 0.86rem;
    }
  `]
})
export class KdsBoardComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly socket = inject(SocketService);
  readonly voice = inject(VoiceAlertService);
  private toast = inject(ToastService);

  readonly ChefHat = ChefHat;
  readonly Volume2 = Volume2;
  readonly VolumeX = VolumeX;
  readonly Clock = Clock;
  readonly Check = Check;
  readonly Flame = Flame;
  readonly Bell = Bell;
  readonly ArrowLeft = ArrowLeft;
  readonly LogOut = LogOut;
  readonly Wifi = Wifi;
  readonly WifiOff = WifiOff;

  readonly filters: { label: string; value: 'all' | 'pending' | 'accepted' | 'preparing' | 'ready' }[] = [
    { label: 'All Active', value: 'all' },
    { label: 'Pending', value: 'pending' },
    { label: 'Accepted', value: 'accepted' },
    { label: 'Preparing', value: 'preparing' },
    { label: 'Ready', value: 'ready' }
  ];

  readonly orders = signal<Order[]>([]);
  readonly statusFilter = signal<'all' | 'pending' | 'accepted' | 'preparing' | 'ready'>('all');
  readonly nowTick = signal(Date.now());
  readonly voiceLangs: { code: SupportedLanguage; label: string }[] = [
    { code: 'en', label: 'EN' },
    { code: 'mr', label: 'मराठी' },
    { code: 'hi', label: 'हिंदी' }
  ];

  readonly filteredOrders = computed(() => {
    const f = this.statusFilter();
    const active = this.orders().filter((o) => ['pending', 'accepted', 'preparing', 'ready'].includes(o.status));
    return f === 'all' ? active : active.filter((o) => o.status === f);
  });

  private subs = new Subscription();
  private tickTimer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    const token = this.auth.token();
    if (token) {
      this.socket.connectStaff(token);
    }
    this.loadOrders();

    this.subs.add(
      this.socket.orderCreated$.subscribe((order) => {
        this.orders.update((list) => [order, ...list.filter((o) => o.id !== order.id)]);
        this.voice.announceOrder(order);
        this.toast.info(`Kitchen Alert: Table ${order.table_number}`, `Order #${order.order_number}`);
      })
    );

    this.subs.add(
      this.socket.orderUpdated$.subscribe((order) => {
        this.orders.update((list) => {
          if (!['pending', 'accepted', 'preparing', 'ready'].includes(order.status)) {
            return list.filter((o) => o.id !== order.id);
          }
          const exists = list.some((o) => o.id === order.id);
          return exists ? list.map((o) => (o.id === order.id ? order : o)) : [order, ...list];
        });
      })
    );

    this.tickTimer = setInterval(() => this.nowTick.set(Date.now()), 30000);
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.socket.disconnect();
  }

  loadOrders(): void {
    this.api.get<Order[]>('/kds/orders').subscribe({
      next: (res) => this.orders.set(res.data || [])
    });
  }

  getWaitMinutes(order: Order): number {
    const diffMs = this.nowTick() - new Date(order.created_at).getTime();
    return Math.max(0, Math.floor(diffMs / 60000));
  }

  advance(order: Order, nextStatus: 'accepted' | 'preparing' | 'ready'): void {
    this.api.patch<Order>(`/kds/orders/${order.id}/status`, { status: nextStatus }).subscribe({
      next: (res) => {
        this.orders.update((list) => list.map((o) => (o.id === order.id ? res.data : o)));
        this.toast.success('Kitchen Updated', `#${order.order_number} -> ${nextStatus}`);
      },
      error: (err) => this.toast.error('Failed', err?.error?.message || 'Unable to update order')
    });
  }

  speakOrder(order: Order): void {
    if (!this.voice.enabled()) {
      this.voice.toggleEnabled();
    }
    this.voice.announceOrder(order, true);
  }

  testVoiceAlert(): void {
    if (!this.voice.enabled()) {
      this.voice.toggleEnabled();
    }
    this.voice.testVoice();
  }

  logout(): void {
    this.socket.disconnect();
    this.auth.logout(true);
  }
}
