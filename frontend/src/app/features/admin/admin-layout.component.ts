import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  LucideAngularModule,
  LayoutDashboard,
  ClipboardList,
  ChefHat,
  BellRing,
  Armchair,
  QrCode,
  FolderKanban,
  UtensilsCrossed,
  History,
  Users,
  UserCog,
  BarChart3,
  Settings,
  UserCircle,
  LogOut,
  Menu,
  X,
  Wifi,
  WifiOff,
  ExternalLink,
  Volume2,
  VolumeX
} from 'lucide-angular';
import { AuthService } from '../../core/services/auth.service';
import { SocketService } from '../../core/services/socket.service';
import { ToastService } from '../../core/services/toast.service';
import { VoiceAlertService } from '../../core/services/voice-alert.service';

interface NavItem {
  label: string;
  route: string;
  icon: any;
  permission?: string;
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule],
  template: `
    <div class="admin-shell">
      <aside class="sidebar" [class.open]="mobileNavOpen()">
        <div class="sb-brand">
          <div class="sb-logo"><lucide-icon [img]="QrCode" [size]="20"></lucide-icon></div>
          <div class="sb-titles">
            <strong>DineFlow</strong>
            <span>{{ auth.currentUser()?.restaurantName || 'Restaurant Portal' }}</span>
          </div>
          <button type="button" class="sb-close" (click)="mobileNavOpen.set(false)">
            <lucide-icon [img]="X" [size]="18"></lucide-icon>
          </button>
        </div>

        <nav class="sb-nav">
          @for (item of visibleNavItems(); track item.route) {
            <a
              [routerLink]="item.route"
              routerLinkActive="active"
              (click)="mobileNavOpen.set(false)"
              class="sb-link"
            >
              <lucide-icon [img]="item.icon" [size]="18"></lucide-icon>
              <span>{{ item.label }}</span>
            </a>
          }
        </nav>

        <div class="sb-foot">
          <button type="button" class="sb-link logout-btn" (click)="logout()">
            <lucide-icon [img]="LogOut" [size]="18"></lucide-icon>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      @if (mobileNavOpen()) {
        <div class="sb-backdrop" (click)="mobileNavOpen.set(false)"></div>
      }

      <div class="main-col">
        <header class="topbar no-print">
          <div class="tb-left">
            <button type="button" class="menu-toggle" (click)="mobileNavOpen.set(true)">
              <lucide-icon [img]="Menu" [size]="20"></lucide-icon>
            </button>
            <div class="rest-badge">
              <strong>{{ auth.currentUser()?.restaurantName }}</strong>
              <span class="role-tag">{{ auth.currentUser()?.roleDisplayName }}</span>
            </div>
          </div>
          <div class="tb-right">
            @if (auth.currentUser()?.restaurantSlug) {
              <a
                [routerLink]="['/menu', auth.currentUser()?.restaurantSlug, 'saffron-t01-token']"
                target="_blank"
                class="df-btn df-btn-secondary df-btn-sm"
                *ngIf="auth.currentUser()?.restaurantSlug === 'saffron-sage'"
              >
                <lucide-icon [img]="ExternalLink" [size]="14"></lucide-icon> Preview QR Menu
              </a>
            }
            <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="voice.toggleEnabled()" title="Toggle Voice Announcements">
              <lucide-icon [img]="voice.enabled() ? Volume2 : VolumeX" [size]="14"></lucide-icon>
              {{ voice.enabled() ? 'Voice On' : 'Muted' }}
            </button>
            <div class="rt-pill" [class.online]="socket.connectionState() === 'connected'">
              <lucide-icon [img]="socket.connectionState() === 'connected' ? Wifi : WifiOff" [size]="14"></lucide-icon>
              {{ socket.connectionState() === 'connected' ? 'Real-Time Active' : 'Connecting...' }}
            </div>
            <div class="user-chip">
              <div class="avatar">{{ (auth.currentUser()?.fullName || 'U').slice(0, 1) }}</div>
              <div class="u-info">
                <strong>{{ auth.currentUser()?.fullName }}</strong>
                <small>{{ auth.currentUser()?.email }}</small>
              </div>
            </div>
          </div>
        </header>

        <main class="content-area">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [`
    .admin-shell {
      min-height: 100vh;
      display: flex;
      background: var(--admin-bg);
    }
    .sidebar {
      width: 260px;
      background: var(--admin-sidebar);
      color: #cbd5e1;
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      position: sticky;
      top: 0;
      height: 100vh;
      z-index: 900;
      @media (max-width: 980px) {
        position: fixed;
        left: -270px;
        transition: left 0.22s ease;
        &.open { left: 0; }
      }
    }
    .sb-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.55);
      z-index: 850;
    }
    .sb-brand {
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 20px 18px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      .sb-logo {
        width: 36px;
        height: 36px;
        border-radius: 10px;
        background: var(--admin-accent);
        color: #ffffff;
        display: grid;
        place-items: center;
        flex-shrink: 0;
      }
      .sb-titles {
        flex: 1;
        min-width: 0;
        strong { display: block; color: #ffffff; font-size: 1rem; }
        span { display: block; font-size: 0.74rem; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      }
      .sb-close {
        display: none;
        background: transparent;
        border: none;
        color: #94a3b8;
        cursor: pointer;
        @media (max-width: 980px) { display: block; }
      }
    }
    .sb-nav {
      flex: 1;
      overflow-y: auto;
      padding: 14px 12px;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .sb-link {
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 10px 13px;
      border-radius: 10px;
      color: #cbd5e1;
      text-decoration: none;
      font-size: 0.875rem;
      font-weight: 500;
      border: none;
      background: transparent;
      width: 100%;
      text-align: left;
      cursor: pointer;
      transition: background 0.15s, color 0.15s;
      &:hover {
        background: var(--admin-sidebar-hover);
        color: #ffffff;
      }
      &.active {
        background: var(--admin-accent);
        color: #ffffff;
        font-weight: 600;
      }
    }
    .sb-foot {
      padding: 12px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      .logout-btn { color: #fca5a5; &:hover { background: rgba(239, 68, 68, 0.15); color: #fecaca; } }
    }
    .main-col { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .topbar {
      height: 66px;
      background: #ffffff;
      border-bottom: 1px solid var(--admin-border);
      padding: 0 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      position: sticky;
      top: 0;
      z-index: 500;
    }
    .tb-left { display: flex; align-items: center; gap: 12px; }
    .menu-toggle {
      display: none;
      background: transparent;
      border: 1px solid var(--admin-border);
      border-radius: 8px;
      padding: 6px;
      cursor: pointer;
      @media (max-width: 980px) { display: grid; place-items: center; }
    }
    .rest-badge {
      display: flex;
      align-items: center;
      gap: 10px;
      .role-tag {
        font-size: 0.72rem;
        font-weight: 700;
        padding: 3px 9px;
        border-radius: 999px;
        background: #eef2ff;
        color: #4338ca;
      }
    }
    .tb-right { display: flex; align-items: center; gap: 12px; }
    .rt-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 11px;
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 700;
      background: #fef3c7;
      color: #92400e;
      &.online { background: #dcfce7; color: #166534; }
      @media (max-width: 680px) { display: none; }
    }
    .user-chip {
      display: flex;
      align-items: center;
      gap: 9px;
      .avatar {
        width: 34px;
        height: 34px;
        border-radius: 50%;
        background: #0f172a;
        color: #ffffff;
        display: grid;
        place-items: center;
        font-weight: 700;
        font-size: 0.85rem;
      }
      .u-info {
        @media (max-width: 720px) { display: none; }
        strong { display: block; font-size: 0.82rem; }
        small { display: block; font-size: 0.72rem; color: var(--admin-muted); }
      }
    }
    .content-area { padding: 24px; flex: 1; }
  `]
})
export class AdminLayoutComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  readonly socket = inject(SocketService);
  readonly voice = inject(VoiceAlertService);
  private toast = inject(ToastService);
  private router = inject(Router);

  readonly QrCode = QrCode;
  readonly LogOut = LogOut;
  readonly Menu = Menu;
  readonly X = X;
  readonly Wifi = Wifi;
  readonly WifiOff = WifiOff;
  readonly ExternalLink = ExternalLink;
  readonly Volume2 = Volume2;
  readonly VolumeX = VolumeX;

  readonly mobileNavOpen = signal(false);
  private subs = new Subscription();

  private readonly allNavItems: NavItem[] = [
    { label: 'Dashboard', route: '/admin/dashboard', icon: LayoutDashboard, permission: 'dashboard:view' },
    { label: 'Live Orders', route: '/admin/orders', icon: ClipboardList, permission: 'orders:read' },
    { label: 'Kitchen Display', route: '/kds', icon: ChefHat, permission: 'kds:view' },
    { label: 'Service Requests', route: '/admin/service-requests', icon: BellRing, permission: 'service_requests:view' },
    { label: 'Tables Management', route: '/admin/tables', icon: Armchair, permission: 'tables:manage' },
    { label: 'QR Code Management', route: '/admin/qr-codes', icon: QrCode, permission: 'tables:manage' },
    { label: 'Food Categories', route: '/admin/categories', icon: FolderKanban, permission: 'menu:manage' },
    { label: 'Food Management', route: '/admin/food-items', icon: UtensilsCrossed, permission: 'menu:manage' },
    { label: 'Order History', route: '/admin/order-history', icon: History, permission: 'orders:read' },
    { label: 'Customers', route: '/admin/customers', icon: Users, permission: 'customers:view' },
    { label: 'Staff Management', route: '/admin/staff', icon: UserCog, permission: 'staff:manage' },
    { label: 'Reports & Analytics', route: '/admin/reports', icon: BarChart3, permission: 'reports:view' },
    { label: 'Restaurant Settings', route: '/admin/settings', icon: Settings, permission: 'settings:manage' },
    { label: 'Profile', route: '/admin/profile', icon: UserCircle }
  ];

  visibleNavItems(): NavItem[] {
    return this.allNavItems.filter((item) => !item.permission || this.auth.hasPermission(item.permission));
  }

  ngOnInit(): void {
    const token = this.auth.token();
    if (token) {
      this.socket.connectStaff(token);
    }

    this.subs.add(
      this.socket.orderCreated$.subscribe((order) => {
        this.voice.announceOrder(order);
        this.toast.info(`New Order #${order.order_number}`, `Table ${order.table_number} • ₹${order.total_amount}`);
      })
    );

    this.subs.add(
      this.socket.serviceRequestCreated$.subscribe((req) => {
        this.voice.announceServiceRequest(req);
        this.toast.warning(`Service Request: Table ${req.table_number}`, req.request_type.replace('_', ' ').toUpperCase());
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    this.socket.disconnect();
  }

  logout(): void {
    this.socket.disconnect();
    this.auth.logout(true);
    this.router.navigate(['/login']);
  }
}
