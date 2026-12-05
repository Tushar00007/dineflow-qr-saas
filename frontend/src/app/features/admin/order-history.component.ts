import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Search, Eye, X } from 'lucide-angular';
import { ApiService } from '../../core/services/api.service';
import { Order } from '../../core/models/types';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-order-history',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, StatusBadgeComponent],
  template: `
    <div class="head">
      <div>
        <h1>Order History</h1>
        <p>Search and inspect past and active orders across all tables.</p>
      </div>
    </div>

    <div class="df-card filter-bar">
      <div class="search-wrap">
        <lucide-icon [img]="Search" [size]="16" class="s-icon"></lucide-icon>
        <input type="text" class="df-input" style="padding-left:36px" [(ngModel)]="search" placeholder="Search order #, table, or guest..." (keyup.enter)="load()" />
      </div>
      <select class="df-select" style="width:180px" [(ngModel)]="statusFilter" (change)="load()">
        <option value="all">All Statuses</option>
        <option value="pending">Pending</option>
        <option value="accepted">Accepted</option>
        <option value="preparing">Preparing</option>
        <option value="ready">Ready</option>
        <option value="served">Served</option>
        <option value="completed">Completed</option>
        <option value="cancelled">Cancelled</option>
      </select>
      <input type="date" class="df-input" style="width:160px" [(ngModel)]="dateFrom" />
      <input type="date" class="df-input" style="width:160px" [(ngModel)]="dateTo" />
      <button type="button" class="df-btn df-btn-primary" (click)="load()">Filter</button>
    </div>

    <div class="df-card">
      <div class="df-table-wrap">
        <table class="df-table">
          <thead>
            <tr>
              <th>Order #</th>
              <th>Table</th>
              <th>Guest</th>
              <th>Items</th>
              <th>Total</th>
              <th>Status</th>
              <th>Created</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (ord of orders(); track ord.id) {
              <tr>
                <td><strong>#{{ ord.order_number }}</strong></td>
                <td>{{ ord.table_number }}</td>
                <td>{{ ord.customer_name || 'Guest' }}</td>
                <td>{{ ord.items.length }} items</td>
                <td><strong>₹{{ ord.total_amount | number:'1.2-2' }}</strong></td>
                <td><app-status-badge [status]="ord.status" /></td>
                <td>{{ ord.created_at | date:'medium' }}</td>
                <td>
                  <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="viewOrder(ord.id)">
                    <lucide-icon [img]="Eye" [size]="14"></lucide-icon> Details
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (selectedOrder(); as ord) {
      <div class="df-modal-backdrop" (click)="selectedOrder.set(null)">
        <div class="df-modal" (click)="$event.stopPropagation()">
          <div class="df-modal-header">
            <h3>Order #{{ ord.order_number }}</h3>
            <button type="button" style="background:none;border:none;cursor:pointer" (click)="selectedOrder.set(null)">
              <lucide-icon [img]="X" [size]="18"></lucide-icon>
            </button>
          </div>
          <div class="df-modal-body">
            <p><strong>Table:</strong> {{ ord.table_number }} • <strong>Status:</strong> <app-status-badge [status]="ord.status" /></p>
            @if (ord.special_instructions) {
              <p><strong>Instructions:</strong> {{ ord.special_instructions }}</p>
            }
            @if (ord.rejection_reason) {
              <p style="color:#dc2626"><strong>Rejection Reason:</strong> {{ ord.rejection_reason }}</p>
            }
            <table class="df-table" style="margin-top:12px">
              <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
              <tbody>
                @for (item of ord.items; track $index) {
                  <tr>
                    <td>{{ item.item_name_snapshot }}</td>
                    <td>{{ item.quantity }}</td>
                    <td>₹{{ item.item_price_snapshot | number:'1.2-2' }}</td>
                    <td>₹{{ item.line_total | number:'1.2-2' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .head { margin-bottom: 18px; h1 { margin: 0 0 4px; font-size: 1.45rem; } p { margin: 0; color: var(--admin-muted); } }
    .filter-bar { display: flex; flex-wrap: wrap; gap: 10px; padding: 14px; margin-bottom: 18px; align-items: center; }
    .search-wrap { flex: 1; min-width: 220px; position: relative; .s-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #94a3b8; } }
  `]
})
export class OrderHistoryComponent implements OnInit {
  private api = inject(ApiService);
  readonly Search = Search;
  readonly Eye = Eye;
  readonly X = X;

  readonly orders = signal<Order[]>([]);
  readonly selectedOrder = signal<Order | null>(null);
  search = '';
  statusFilter = 'all';
  dateFrom = '';
  dateTo = '';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api
      .get<Order[]>('/admin/orders', {
        search: this.search,
        status: this.statusFilter,
        dateFrom: this.dateFrom,
        dateTo: this.dateTo,
        limit: 200
      })
      .subscribe({ next: (res) => this.orders.set(res.data || []) });
  }

  viewOrder(id: number): void {
    this.api.get<Order>(`/admin/orders/${id}`).subscribe({
      next: (res) => this.selectedOrder.set(res.data)
    });
  }
}
