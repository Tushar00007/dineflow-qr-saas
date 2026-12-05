import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';

interface CustomerRow {
  id: number;
  name: string;
  phone?: string;
  email?: string;
  visit_count: number;
  total_orders: number;
  total_spent: number;
  last_order_at?: string;
}

@Component({
  selector: 'app-customers',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="head">
      <div>
        <h1>Customers</h1>
        <p>Guest dining history and repeat visit analytics for your restaurant.</p>
      </div>
      <div style="display:flex;gap:10px">
        <input type="text" class="df-input" style="width:240px" [(ngModel)]="search" placeholder="Search name or phone..." (keyup.enter)="load()" />
        <button type="button" class="df-btn df-btn-primary" (click)="load()">Search</button>
      </div>
    </div>

    <div class="df-card">
      <div class="df-table-wrap">
        <table class="df-table">
          <thead><tr><th>Customer</th><th>Phone</th><th>Visits</th><th>Orders</th><th>Total Spent</th><th>Last Order</th></tr></thead>
          <tbody>
            @for (c of customers(); track c.id) {
              <tr>
                <td><strong>{{ c.name }}</strong></td>
                <td>{{ c.phone || 'Walk-in QR' }}</td>
                <td>{{ c.visit_count }}</td>
                <td>{{ c.total_orders }}</td>
                <td><strong>₹{{ c.total_spent | number:'1.2-2' }}</strong></td>
                <td>{{ c.last_order_at ? (c.last_order_at | date:'medium') : '-' }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    .head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 18px; h1 { margin: 0 0 4px; font-size: 1.45rem; } p { margin: 0; color: var(--admin-muted); } }
  `]
})
export class CustomersComponent implements OnInit {
  private api = inject(ApiService);
  readonly customers = signal<CustomerRow[]>([]);
  search = '';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.get<CustomerRow[]>('/admin/customers', { search: this.search }).subscribe({
      next: (res) => this.customers.set(res.data || [])
    });
  }
}
