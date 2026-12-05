import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideAngularModule, Building2, Plus, ShieldCheck, LogOut, CreditCard, Power, X } from 'lucide-angular';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { SubscriptionPlan } from '../../core/models/types';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-super-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, LucideAngularModule, StatusBadgeComponent],
  template: `
    <div class="sa-shell">
      <header class="sa-nav">
        <div class="sa-brand">
          <div class="sa-icon"><lucide-icon [img]="ShieldCheck" [size]="20"></lucide-icon></div>
          <div>
            <strong>DineFlow Platform Control Plane</strong>
            <span>SaaS Super Admin • {{ auth.currentUser()?.fullName }}</span>
          </div>
        </div>
        <div style="display:flex;gap:10px;align-items:center">
          <button type="button" class="df-btn df-btn-primary df-btn-sm" (click)="openCreateTenant()">
            <lucide-icon [img]="Plus" [size]="15"></lucide-icon> Provision Restaurant
          </button>
          <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="auth.logout(true)">
            <lucide-icon [img]="LogOut" [size]="15"></lucide-icon> Logout
          </button>
        </div>
      </header>

      <main class="sa-body">
        @if (analytics(); as a) {
          <div class="kpi-grid">
            <div class="df-card kpi"><span>Total Restaurants</span><strong>{{ a.summary.totalRestaurants }}</strong></div>
            <div class="df-card kpi"><span>Active Tenants</span><strong>{{ a.summary.activeRestaurants }}</strong></div>
            <div class="df-card kpi"><span>Active Trials</span><strong>{{ a.summary.trialCount }}</strong></div>
            <div class="df-card kpi"><span>Paid Subscriptions</span><strong>{{ a.summary.activeSubCount }}</strong></div>
            <div class="df-card kpi"><span>Platform Orders</span><strong>{{ a.summary.totalPlatformOrders }}</strong></div>
            <div class="df-card kpi"><span>Platform GMV</span><strong>₹{{ a.summary.totalPlatformGmv | number:'1.2-2' }}</strong></div>
          </div>
        }

        <div class="tabs">
          <button type="button" [class.active]="tab() === 'restaurants'" (click)="tab.set('restaurants')">Restaurants & Subscriptions</button>
          <button type="button" [class.active]="tab() === 'plans'" (click)="tab.set('plans')">Subscription Plans</button>
        </div>

        @if (tab() === 'restaurants') {
          <div class="df-card">
            <div class="df-table-wrap">
              <table class="df-table">
                <thead>
                  <tr><th>Restaurant</th><th>Owner</th><th>Plan</th><th>Subscription</th><th>Trial / Period End</th><th>Usage</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  @for (r of restaurants(); track r.id) {
                    <tr>
                      <td>
                        <strong>{{ r.name }}</strong>
                        <div style="font-size:0.76rem;color:#64748b">/menu/{{ r.slug }} • {{ r.city || 'India' }}</div>
                      </td>
                      <td>
                        <div>{{ r.owner_name }}</div>
                        <small style="color:#64748b">{{ r.owner_email }}</small>
                      </td>
                      <td><strong>{{ r.plan_name }}</strong> ({{ r.billing_cycle }})</td>
                      <td><app-status-badge [status]="r.subscription_status" /></td>
                      <td>{{ (r.subscription_status === 'trial' ? r.trial_ends_at : r.current_period_end) | date:'mediumDate' }}</td>
                      <td>{{ r.table_count }} tables • {{ r.menu_count }} dishes • {{ r.order_count }} orders</td>
                      <td><app-status-badge [status]="r.is_active ? 'active' : 'inactive'" /></td>
                      <td>
                        <div style="display:flex;gap:6px">
                          <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="openManageSub(r)">
                            <lucide-icon [img]="CreditCard" [size]="14"></lucide-icon> Plan
                          </button>
                          <button
                            type="button"
                            class="df-btn df-btn-sm"
                            [class.df-btn-danger]="r.is_active"
                            [class.df-btn-success]="!r.is_active"
                            (click)="toggleRestaurantStatus(r)"
                          >
                            <lucide-icon [img]="Power" [size]="14"></lucide-icon> {{ r.is_active ? 'Deactivate' : 'Activate' }}
                          </button>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        @if (tab() === 'plans') {
          <div class="plans-grid">
            @for (p of plans(); track p.id) {
              <article class="df-card plan-card">
                <h3>{{ p.name }}</h3>
                <p>{{ p.description }}</p>
                <div class="price">₹{{ p.monthly_price | number:'1.0-0' }}<span>/mo</span></div>
                <ul>
                  <li>Up to {{ p.max_tables }} tables</li>
                  <li>Up to {{ p.max_menu_items }} menu items</li>
                  <li>Up to {{ p.max_staff }} staff accounts</li>
                  <li>{{ p.trial_days }}-day trial</li>
                </ul>
              </article>
            }
          </div>
        }
      </main>
    </div>

    <!-- Provision Restaurant Modal -->
    @if (createModalOpen()) {
      <div class="df-modal-backdrop" (click)="createModalOpen.set(false)">
        <div class="df-modal df-modal-lg" (click)="$event.stopPropagation()">
          <div class="df-modal-header">
            <h3>Provision New Restaurant Tenant</h3>
            <button type="button" style="background:none;border:none;cursor:pointer" (click)="createModalOpen.set(false)"><lucide-icon [img]="X" [size]="18"></lucide-icon></button>
          </div>
          <form [formGroup]="tenantForm" (ngSubmit)="createTenant()">
            <div class="df-modal-body form-stack">
              <div class="two-col">
                <div><label class="df-label">Restaurant Name</label><input type="text" class="df-input" formControlName="name" /></div>
                <div><label class="df-label">URL Slug (e.g. spice-garden)</label><input type="text" class="df-input" formControlName="slug" /></div>
                <div><label class="df-label">City</label><input type="text" class="df-input" formControlName="city" /></div>
                <div><label class="df-label">Plan</label>
                  <select class="df-select" formControlName="planId">
                    @for (p of plans(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
                  </select>
                </div>
              </div>
              <hr />
              <div class="two-col">
                <div><label class="df-label">Owner Full Name</label><input type="text" class="df-input" formControlName="ownerName" /></div>
                <div><label class="df-label">Owner Email</label><input type="email" class="df-input" formControlName="ownerEmail" /></div>
                <div><label class="df-label">Owner Password</label><input type="password" class="df-input" formControlName="ownerPassword" /></div>
                <div><label class="df-label">Trial Days</label><input type="number" class="df-input" formControlName="trialDays" /></div>
              </div>
            </div>
            <div class="df-modal-footer">
              <button type="button" class="df-btn df-btn-secondary" (click)="createModalOpen.set(false)">Cancel</button>
              <button type="submit" class="df-btn df-btn-primary" [disabled]="tenantForm.invalid">Create Restaurant</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Manage Subscription Modal -->
    @if (subTarget(); as t) {
      <div class="df-modal-backdrop" (click)="subTarget.set(null)">
        <div class="df-modal" style="max-width:460px" (click)="$event.stopPropagation()">
          <div class="df-modal-header">
            <h3>Manage Subscription — {{ t.name }}</h3>
            <button type="button" style="background:none;border:none;cursor:pointer" (click)="subTarget.set(null)"><lucide-icon [img]="X" [size]="18"></lucide-icon></button>
          </div>
          <div class="df-modal-body form-stack">
            <div>
              <label class="df-label">Subscription Plan</label>
              <select class="df-select" [(ngModel)]="subForm.planId">
                @for (p of plans(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
              </select>
            </div>
            <div>
              <label class="df-label">Status</label>
              <select class="df-select" [(ngModel)]="subForm.status">
                <option value="trial">Trial</option>
                <option value="active">Active</option>
                <option value="past_due">Past Due</option>
                <option value="suspended">Suspended</option>
                <option value="cancelled">Cancelled</option>
                <option value="expired">Expired</option>
              </select>
            </div>
            <div>
              <label class="df-label">Billing Cycle</label>
              <select class="df-select" [(ngModel)]="subForm.billingCycle">
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
            <div><label class="df-label">Notes</label><input type="text" class="df-input" [(ngModel)]="subForm.notes" /></div>
          </div>
          <div class="df-modal-footer">
            <button type="button" class="df-btn df-btn-secondary" (click)="subTarget.set(null)">Cancel</button>
            <button type="button" class="df-btn df-btn-primary" (click)="saveSubscription()">Save Subscription</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .sa-shell { min-height: 100vh; background: var(--admin-bg); }
    .sa-nav {
      background: #0f172a;
      color: #ffffff;
      padding: 16px 28px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }
    .sa-brand {
      display: flex;
      align-items: center;
      gap: 12px;
      .sa-icon { width: 38px; height: 38px; border-radius: 10px; background: #4f46e5; display: grid; place-items: center; }
      strong { display: block; }
      span { font-size: 0.78rem; color: #94a3b8; }
    }
    .sa-body { max-width: 1320px; margin: 0 auto; padding: 24px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; margin-bottom: 22px; }
    .kpi { padding: 16px 18px; span { display: block; font-size: 0.78rem; color: var(--admin-muted); font-weight: 600; } strong { font-size: 1.5rem; font-weight: 800; } }
    .tabs { display: flex; gap: 10px; margin-bottom: 16px; button { padding: 8px 16px; border-radius: 10px; border: 1px solid var(--admin-border); background: #fff; font-weight: 600; cursor: pointer; &.active { background: var(--admin-accent); color: #fff; border-color: var(--admin-accent); } } }
    .plans-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 18px; }
    .plan-card { padding: 24px; h3 { margin: 0 0 6px; } p { color: var(--admin-muted); font-size: 0.88rem; } .price { font-size: 2rem; font-weight: 800; color: var(--admin-accent); margin: 12px 0; span { font-size: 0.9rem; color: var(--admin-muted); } } ul { padding-left: 18px; color: #334155; font-size: 0.88rem; li { margin-bottom: 6px; } } }
    .form-stack { display: flex; flex-direction: column; gap: 12px; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  `]
})
export class SuperAdminComponent implements OnInit {
  readonly auth = inject(AuthService);
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);

  readonly Building2 = Building2;
  readonly Plus = Plus;
  readonly ShieldCheck = ShieldCheck;
  readonly LogOut = LogOut;
  readonly CreditCard = CreditCard;
  readonly Power = Power;
  readonly X = X;

  readonly tab = signal<'restaurants' | 'plans'>('restaurants');
  readonly analytics = signal<any>(null);
  readonly restaurants = signal<any[]>([]);
  readonly plans = signal<SubscriptionPlan[]>([]);
  readonly createModalOpen = signal(false);
  readonly subTarget = signal<any>(null);

  subForm = { planId: 1, status: 'trial', billingCycle: 'monthly', notes: '' };

  tenantForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    slug: ['', [Validators.required, Validators.pattern(/^[a-z0-9-]+$/)]],
    city: ['Mumbai'],
    planId: [1, Validators.required],
    ownerName: ['', Validators.required],
    ownerEmail: ['', [Validators.required, Validators.email]],
    ownerPassword: ['Password@123', [Validators.required, Validators.minLength(8)]],
    trialDays: [14]
  });

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.api.get<any>('/super-admin/analytics').subscribe({ next: (res) => this.analytics.set(res.data) });
    this.api.get<any[]>('/super-admin/restaurants').subscribe({ next: (res) => this.restaurants.set(res.data || []) });
    this.api.get<SubscriptionPlan[]>('/super-admin/plans').subscribe({ next: (res) => this.plans.set(res.data || []) });
  }

  openCreateTenant(): void {
    this.tenantForm.reset({ name: '', slug: '', city: 'Mumbai', planId: this.plans()[0]?.id || 1, ownerName: '', ownerEmail: '', ownerPassword: 'Password@123', trialDays: 14 });
    this.createModalOpen.set(true);
  }

  createTenant(): void {
    if (this.tenantForm.invalid) return;
    this.api.post('/super-admin/restaurants', this.tenantForm.getRawValue()).subscribe({
      next: () => {
        this.createModalOpen.set(false);
        this.toast.success('Restaurant Provisioned', 'Owner account, settings, and Table 01 QR created.');
        this.loadAll();
      },
      error: (err) => this.toast.error('Provisioning Failed', err?.error?.message || 'Error creating tenant')
    });
  }

  toggleRestaurantStatus(r: any): void {
    this.api.patch(`/super-admin/restaurants/${r.id}/status`, { isActive: !r.is_active }).subscribe({
      next: () => {
        this.toast.info('Status Updated', `${r.name} is now ${!r.is_active ? 'active' : 'inactive'}`);
        this.loadAll();
      }
    });
  }

  openManageSub(r: any): void {
    this.subForm = {
      planId: r.plan_id,
      status: r.subscription_status,
      billingCycle: r.billing_cycle || 'monthly',
      notes: r.subscription_notes || ''
    };
    this.subTarget.set(r);
  }

  saveSubscription(): void {
    const r = this.subTarget();
    if (!r) return;
    this.api.put(`/super-admin/subscriptions/${r.id}`, this.subForm).subscribe({
      next: () => {
        this.subTarget.set(null);
        this.toast.success('Subscription Updated');
        this.loadAll();
      },
      error: (err) => this.toast.error('Error', err?.error?.message || 'Could not update subscription')
    });
  }
}
