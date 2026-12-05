import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { LucideAngularModule, Printer, X, Check, Ban, Flame, Bell, Utensils, CheckCheck, Volume2 } from 'lucide-angular';
import { ApiService } from '../../core/services/api.service';
import { SocketService } from '../../core/services/socket.service';
import { ToastService } from '../../core/services/toast.service';
import { VoiceAlertService } from '../../core/services/voice-alert.service';
import { Order, OrderStatus } from '../../core/models/types';

@Component({
  selector: 'app-live-orders',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  template: `
    <div class="page-head no-print">
      <div>
        <h1>Live Order Management</h1>
        <p>Real-time dining room workflow from incoming QR orders through completion.</p>
      </div>
      <button type="button" class="df-btn df-btn-secondary" (click)="loadOrders()">Refresh Board</button>
    </div>

    <div class="kanban-board no-print">
      @for (col of columns; track col.status) {
        <section class="kanban-col">
          <div class="col-head">
            <span>{{ col.title }}</span>
            <span class="cnt">{{ ordersByStatus(col.status).length }}</span>
          </div>

          <div class="col-body">
            @if (ordersByStatus(col.status).length === 0) {
              <div class="empty-col">No {{ col.title.toLowerCase() }}</div>
            }
            @for (order of ordersByStatus(col.status); track order.id) {
              <article class="order-card">
                <div class="oc-top">
                  <div>
                    <strong>#{{ order.order_number }}</strong>
                    <div class="table-tag">Table {{ order.table_number }}</div>
                  </div>
                  <div class="oc-time">{{ order.created_at | date:'shortTime' }}</div>
                </div>

                <ul class="oc-items">
                  @for (item of order.items; track $index) {
                    <li>
                      <span>{{ item.quantity }}× {{ item.item_name_snapshot }}</span>
                      <span>₹{{ item.line_total | number:'1.2-2' }}</span>
                    </li>
                  }
                </ul>

                @if (order.special_instructions) {
                  <div class="oc-note">Note: {{ order.special_instructions }}</div>
                }

                <div class="oc-total">
                  <span>Total</span>
                  <strong>₹{{ order.total_amount | number:'1.2-2' }}</strong>
                </div>

                <div class="oc-actions">
                  @if (order.status === 'pending') {
                    <button type="button" class="df-btn df-btn-success df-btn-sm" (click)="updateStatus(order, 'accepted')">
                      <lucide-icon [img]="Check" [size]="14"></lucide-icon> Accept
                    </button>
                    <button type="button" class="df-btn df-btn-danger df-btn-sm" (click)="openReject(order)">
                      <lucide-icon [img]="Ban" [size]="14"></lucide-icon> Reject
                    </button>
                  }
                  @if (order.status === 'accepted') {
                    <button type="button" class="df-btn df-btn-primary df-btn-sm" (click)="updateStatus(order, 'preparing')">
                      <lucide-icon [img]="Flame" [size]="14"></lucide-icon> Start Prep
                    </button>
                  }
                  @if (order.status === 'preparing') {
                    <button type="button" class="df-btn df-btn-success df-btn-sm" (click)="updateStatus(order, 'ready')">
                      <lucide-icon [img]="Bell" [size]="14"></lucide-icon> Mark Ready
                    </button>
                  }
                  @if (order.status === 'ready') {
                    <button type="button" class="df-btn df-btn-primary df-btn-sm" (click)="updateStatus(order, 'served')">
                      <lucide-icon [img]="Utensils" [size]="14"></lucide-icon> Mark Served
                    </button>
                  }
                  @if (order.status === 'served') {
                    <button type="button" class="df-btn df-btn-success df-btn-sm" (click)="updateStatus(order, 'completed')">
                      <lucide-icon [img]="CheckCheck" [size]="14"></lucide-icon> Complete
                    </button>
                  }
                  <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="openReceipt(order)">
                    <lucide-icon [img]="Printer" [size]="14"></lucide-icon> Receipt
                  </button>
                  <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="speakOrder(order)" title="Speak Order Aloud">
                    <lucide-icon [img]="Volume2" [size]="14"></lucide-icon> Speak
                  </button>
                </div>
              </article>
            }
          </div>
        </section>
      }
    </div>

    <!-- Reject Modal -->
    @if (rejectTarget(); as target) {
      <div class="df-modal-backdrop no-print" (click)="rejectTarget.set(null)">
        <div class="df-modal" style="max-width:440px" (click)="$event.stopPropagation()">
          <div class="df-modal-header">
            <h3>Reject Order #{{ target.order_number }}</h3>
            <button type="button" class="icon-btn" (click)="rejectTarget.set(null)"><lucide-icon [img]="X" [size]="18"></lucide-icon></button>
          </div>
          <div class="df-modal-body">
            <label class="df-label">Rejection Reason (shown to guest)</label>
            <textarea class="df-textarea" rows="3" [(ngModel)]="rejectionReason" placeholder="e.g. Dish out of stock for evening service"></textarea>
          </div>
          <div class="df-modal-footer">
            <button type="button" class="df-btn df-btn-secondary" (click)="rejectTarget.set(null)">Cancel</button>
            <button type="button" class="df-btn df-btn-danger" [disabled]="!rejectionReason.trim()" (click)="confirmReject()">Reject Order</button>
          </div>
        </div>
      </div>
    }

    <!-- Printable Receipt Modal -->
    @if (receiptOrder(); as r) {
      <div class="df-modal-backdrop" (click)="receiptOrder.set(null)">
        <div class="df-modal receipt-modal" (click)="$event.stopPropagation()">
          <div class="df-modal-header no-print">
            <h3>Order Receipt</h3>
            <button type="button" class="icon-btn" (click)="receiptOrder.set(null)"><lucide-icon [img]="X" [size]="18"></lucide-icon></button>
          </div>
          <div class="df-modal-body receipt-paper">
            <div class="r-center">
              <h2>ORDER RECEIPT</h2>
              <p><strong>#{{ r.order_number }}</strong> • Table {{ r.table_number }}</p>
              <small>{{ r.created_at | date:'medium' }}</small>
            </div>
            <hr />
            <div class="r-items">
              @for (item of r.items; track $index) {
                <div class="r-line">
                  <span>{{ item.quantity }}× {{ item.item_name_snapshot }}</span>
                  <span>₹{{ item.line_total | number:'1.2-2' }}</span>
                </div>
              }
            </div>
            <hr />
            <div class="r-line"><span>Subtotal</span><span>₹{{ r.subtotal | number:'1.2-2' }}</span></div>
            <div class="r-line"><span>Tax ({{ r.tax_rate }}%)</span><span>₹{{ r.tax_amount | number:'1.2-2' }}</span></div>
            @if (r.service_charge_amount > 0) {
              <div class="r-line"><span>Service Charge</span><span>₹{{ r.service_charge_amount | number:'1.2-2' }}</span></div>
            }
            <div class="r-line total"><strong>Grand Total</strong><strong>₹{{ r.total_amount | number:'1.2-2' }}</strong></div>
          </div>
          <div class="df-modal-footer no-print">
            <button type="button" class="df-btn df-btn-secondary" (click)="receiptOrder.set(null)">Close</button>
            <button type="button" class="df-btn df-btn-primary" (click)="printReceipt()">
              <lucide-icon [img]="Printer" [size]="16"></lucide-icon> Print Receipt
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .page-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 18px;
      h1 { margin: 0 0 4px; font-size: 1.45rem; }
      p { margin: 0; color: var(--admin-muted); font-size: 0.9rem; }
    }
    .kanban-board {
      display: grid;
      grid-template-columns: repeat(6, minmax(255px, 1fr));
      gap: 14px;
      overflow-x: auto;
      padding-bottom: 12px;
    }
    .kanban-col {
      background: #f1f5f9;
      border-radius: 16px;
      padding: 12px;
      min-height: 520px;
      display: flex;
      flex-direction: column;
    }
    .col-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 6px 12px;
      font-weight: 700;
      font-size: 0.88rem;
      .cnt {
        background: #ffffff;
        color: var(--admin-accent);
        padding: 2px 9px;
        border-radius: 999px;
        font-size: 0.78rem;
      }
    }
    .col-body { display: flex; flex-direction: column; gap: 10px; }
    .empty-col {
      text-align: center;
      padding: 28px 12px;
      color: #94a3b8;
      font-size: 0.82rem;
      border: 1px dashed #cbd5e1;
      border-radius: 12px;
    }
    .order-card {
      background: #ffffff;
      border: 1px solid var(--admin-border);
      border-radius: 14px;
      padding: 13px;
      box-shadow: var(--shadow-sm);
    }
    .oc-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 10px;
      strong { font-size: 0.85rem; }
      .table-tag {
        display: inline-block;
        margin-top: 3px;
        background: #eef2ff;
        color: #4338ca;
        font-size: 0.72rem;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 6px;
      }
      .oc-time { font-size: 0.74rem; color: var(--admin-muted); }
    }
    .oc-items {
      list-style: none;
      margin: 0 0 10px;
      padding: 0;
      border-top: 1px solid #f1f5f9;
      border-bottom: 1px solid #f1f5f9;
      li {
        display: flex;
        justify-content: space-between;
        padding: 5px 0;
        font-size: 0.8rem;
      }
    }
    .oc-note {
      background: #fef3c7;
      color: #92400e;
      font-size: 0.76rem;
      padding: 6px 9px;
      border-radius: 8px;
      margin-bottom: 10px;
    }
    .oc-total {
      display: flex;
      justify-content: space-between;
      font-size: 0.86rem;
      margin-bottom: 10px;
    }
    .oc-actions { display: flex; flex-wrap: wrap; gap: 6px; }
    .icon-btn { background: transparent; border: none; cursor: pointer; color: #64748b; }
    .receipt-modal { max-width: 400px; }
    .receipt-paper {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      .r-center { text-align: center; h2 { margin: 0 0 4px; font-size: 1.1rem; } p { margin: 0 0 4px; } }
      .r-line { display: flex; justify-content: space-between; margin: 5px 0; font-size: 0.86rem; &.total { font-size: 1rem; margin-top: 10px; } }
    }
  `]
})
export class LiveOrdersComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private socket = inject(SocketService);
  private toast = inject(ToastService);
  private voice = inject(VoiceAlertService);

  readonly Printer = Printer;
  readonly Volume2 = Volume2;
  readonly X = X;
  readonly Check = Check;
  readonly Ban = Ban;
  readonly Flame = Flame;
  readonly Bell = Bell;
  readonly Utensils = Utensils;
  readonly CheckCheck = CheckCheck;

  readonly columns: { title: string; status: OrderStatus }[] = [
    { title: 'New Orders', status: 'pending' },
    { title: 'Accepted', status: 'accepted' },
    { title: 'Preparing', status: 'preparing' },
    { title: 'Ready', status: 'ready' },
    { title: 'Served', status: 'served' },
    { title: 'Completed', status: 'completed' }
  ];

  readonly orders = signal<Order[]>([]);
  readonly rejectTarget = signal<Order | null>(null);
  readonly receiptOrder = signal<Order | null>(null);
  rejectionReason = '';

  private subs = new Subscription();

  ngOnInit(): void {
    this.loadOrders();
    this.subs.add(
      this.socket.orderCreated$.subscribe((order) => {
        this.orders.update((list) => [order, ...list.filter((o) => o.id !== order.id)]);
      })
    );
    this.subs.add(
      this.socket.orderUpdated$.subscribe((order) => {
        this.orders.update((list) => {
          const exists = list.some((o) => o.id === order.id);
          return exists ? list.map((o) => (o.id === order.id ? order : o)) : [order, ...list];
        });
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  loadOrders(): void {
    this.api.get<Order[]>('/admin/orders', { limit: 150 }).subscribe({
      next: (res) => this.orders.set(res.data || [])
    });
  }

  ordersByStatus(status: OrderStatus): Order[] {
    return this.orders().filter((o) => o.status === status);
  }

  updateStatus(order: Order, nextStatus: OrderStatus): void {
    this.api.patch<Order>(`/admin/orders/${order.id}/status`, { status: nextStatus }).subscribe({
      next: (res) => {
        this.orders.update((list) => list.map((o) => (o.id === order.id ? res.data : o)));
        this.toast.success('Order Updated', `#${order.order_number} -> ${nextStatus}`);
      },
      error: (err) => this.toast.error('Update Failed', err?.error?.message || 'Could not update order')
    });
  }

  openReject(order: Order): void {
    this.rejectionReason = '';
    this.rejectTarget.set(order);
  }

  confirmReject(): void {
    const target = this.rejectTarget();
    if (!target || !this.rejectionReason.trim()) return;
    this.api
      .patch<Order>(`/admin/orders/${target.id}/status`, {
        status: 'cancelled',
        rejectionReason: this.rejectionReason.trim()
      })
      .subscribe({
        next: (res) => {
          this.orders.update((list) => list.map((o) => (o.id === target.id ? res.data : o)));
          this.rejectTarget.set(null);
          this.toast.info('Order Cancelled', `#${target.order_number}`);
        },
        error: (err) => this.toast.error('Failed', err?.error?.message || 'Could not reject order')
      });
  }

  openReceipt(order: Order): void {
    this.receiptOrder.set(order);
  }

  speakOrder(order: Order): void {
    if (!this.voice.enabled()) {
      this.voice.toggleEnabled();
    }
    this.voice.announceOrder(order, true);
  }

  printReceipt(): void {
    window.print();
  }
}
