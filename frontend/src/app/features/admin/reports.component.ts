import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Download, Printer, BarChart3 } from 'lucide-angular';
import { ApiService } from '../../core/services/api.service';

interface ReportsPayload {
  dateRange: { dateFrom: string; dateTo: string };
  revenueSummary: {
    totalOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    grossSubtotal: number;
    totalTax: number;
    totalServiceCharge: number;
    totalRevenue: number;
    avgOrderValue: number;
  };
  dailyBreakdown: { period: string; orderCount: number; cancelledCount: number; revenue: number }[];
  weeklyBreakdown: { period: string; orderCount: number; revenue: number }[];
  monthlyBreakdown: { period: string; orderCount: number; revenue: number }[];
  foodSales: { foodName: string; quantitySold: number; revenue: number }[];
  categorySales: { categoryName: string; quantitySold: number; revenue: number }[];
  cancelledOrders: { order_number: string; table_number: string; total_amount: number; rejection_reason?: string; created_at: string }[];
  tableSales: { table_number: string; table_name: string; orderCount: number; revenue: number }[];
  serviceRequestReport: { request_type: string; totalRequests: number; completedCount: number; cancelledCount: number; avgResolutionMinutes: number }[];
}

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  template: `
    <div class="head no-print">
      <div>
        <h1>Reports & Analytics</h1>
        <p>Verified MySQL revenue, dish-level, category, table, and service request reporting.</p>
      </div>
      <div class="actions">
        <button type="button" class="df-btn df-btn-secondary" (click)="exportCsv()">
          <lucide-icon [img]="Download" [size]="16"></lucide-icon> Export CSV
        </button>
        <button type="button" class="df-btn df-btn-primary" (click)="printReport()">
          <lucide-icon [img]="Printer" [size]="16"></lucide-icon> Print Report
        </button>
      </div>
    </div>

    <div class="df-card filter-row no-print">
      <div><label class="df-label">From Date</label><input type="date" class="df-input" [(ngModel)]="dateFrom" /></div>
      <div><label class="df-label">To Date</label><input type="date" class="df-input" [(ngModel)]="dateTo" /></div>
      <button type="button" class="df-btn df-btn-primary" style="align-self:flex-end" (click)="load()">Apply Range</button>
    </div>

    @if (data(); as r) {
      <div class="summary-grid">
        <div class="df-card s-card"><span>Total Orders</span><strong>{{ r.revenueSummary.totalOrders }}</strong></div>
        <div class="df-card s-card"><span>Completed</span><strong>{{ r.revenueSummary.completedOrders }}</strong></div>
        <div class="df-card s-card"><span>Cancelled</span><strong>{{ r.revenueSummary.cancelledOrders }}</strong></div>
        <div class="df-card s-card"><span>Total Revenue</span><strong>₹{{ r.revenueSummary.totalRevenue | number:'1.2-2' }}</strong></div>
        <div class="df-card s-card"><span>Tax Collected</span><strong>₹{{ r.revenueSummary.totalTax | number:'1.2-2' }}</strong></div>
        <div class="df-card s-card"><span>Avg Order Value</span><strong>₹{{ r.revenueSummary.avgOrderValue | number:'1.2-2' }}</strong></div>
      </div>

      <div class="tabs no-print">
        <button type="button" [class.active]="tab() === 'periods'" (click)="tab.set('periods')">Daily / Weekly / Monthly</button>
        <button type="button" [class.active]="tab() === 'items'" (click)="tab.set('items')">Food & Category Sales</button>
        <button type="button" [class.active]="tab() === 'tables'" (click)="tab.set('tables')">Table-Wise & Service</button>
        <button type="button" [class.active]="tab() === 'cancelled'" (click)="tab.set('cancelled')">Cancelled Orders</button>
      </div>

      @if (tab() === 'periods') {
        <div class="two-col">
          <div class="df-card">
            <h3 class="card-title">Daily Orders & Revenue</h3>
            <table class="df-table">
              <thead><tr><th>Date</th><th>Orders</th><th>Cancelled</th><th>Revenue</th></tr></thead>
              <tbody>
                @for (row of r.dailyBreakdown; track row.period) {
                  <tr><td>{{ row.period }}</td><td>{{ row.orderCount }}</td><td>{{ row.cancelledCount }}</td><td>₹{{ row.revenue | number:'1.2-2' }}</td></tr>
                }
              </tbody>
            </table>
          </div>
          <div class="df-card">
            <h3 class="card-title">Weekly & Monthly Breakdown</h3>
            <table class="df-table">
              <thead><tr><th>Period</th><th>Orders</th><th>Revenue</th></tr></thead>
              <tbody>
                @for (row of r.weeklyBreakdown; track row.period) {
                  <tr><td>{{ row.period }} (Weekly)</td><td>{{ row.orderCount }}</td><td>₹{{ row.revenue | number:'1.2-2' }}</td></tr>
                }
                @for (row of r.monthlyBreakdown; track row.period) {
                  <tr><td>{{ row.period }} (Monthly)</td><td>{{ row.orderCount }}</td><td>₹{{ row.revenue | number:'1.2-2' }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @if (tab() === 'items') {
        <div class="two-col">
          <div class="df-card">
            <h3 class="card-title">Food-Wise Sales</h3>
            <table class="df-table">
              <thead><tr><th>Dish</th><th>Qty Sold</th><th>Revenue</th></tr></thead>
              <tbody>
                @for (f of r.foodSales; track f.foodName) {
                  <tr><td><strong>{{ f.foodName }}</strong></td><td>{{ f.quantitySold }}</td><td>₹{{ f.revenue | number:'1.2-2' }}</td></tr>
                }
              </tbody>
            </table>
          </div>
          <div class="df-card">
            <h3 class="card-title">Category-Wise Sales</h3>
            <table class="df-table">
              <thead><tr><th>Category</th><th>Qty Sold</th><th>Revenue</th></tr></thead>
              <tbody>
                @for (c of r.categorySales; track c.categoryName) {
                  <tr><td><strong>{{ c.categoryName }}</strong></td><td>{{ c.quantitySold }}</td><td>₹{{ c.revenue | number:'1.2-2' }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @if (tab() === 'tables') {
        <div class="two-col">
          <div class="df-card">
            <h3 class="card-title">Table-Wise Orders</h3>
            <table class="df-table">
              <thead><tr><th>Table</th><th>Orders</th><th>Revenue</th></tr></thead>
              <tbody>
                @for (t of r.tableSales; track t.table_number) {
                  <tr><td><strong>{{ t.table_number }}</strong> ({{ t.table_name }})</td><td>{{ t.orderCount }}</td><td>₹{{ t.revenue | number:'1.2-2' }}</td></tr>
                }
              </tbody>
            </table>
          </div>
          <div class="df-card">
            <h3 class="card-title">Service Request Report</h3>
            <table class="df-table">
              <thead><tr><th>Type</th><th>Total</th><th>Completed</th><th>Avg Mins</th></tr></thead>
              <tbody>
                @for (sr of r.serviceRequestReport; track sr.request_type) {
                  <tr>
                    <td>{{ sr.request_type.replace('_', ' ') | titlecase }}</td>
                    <td>{{ sr.totalRequests }}</td>
                    <td>{{ sr.completedCount }}</td>
                    <td>{{ sr.avgResolutionMinutes ?? '-' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @if (tab() === 'cancelled') {
        <div class="df-card">
          <h3 class="card-title">Cancelled Orders</h3>
          <table class="df-table">
            <thead><tr><th>Order #</th><th>Table</th><th>Amount</th><th>Reason</th><th>Date</th></tr></thead>
            <tbody>
              @for (c of r.cancelledOrders; track c.order_number) {
                <tr>
                  <td><strong>#{{ c.order_number }}</strong></td>
                  <td>{{ c.table_number }}</td>
                  <td>₹{{ c.total_amount | number:'1.2-2' }}</td>
                  <td>{{ c.rejection_reason || 'N/A' }}</td>
                  <td>{{ c.created_at | date:'medium' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  `,
  styles: [`
    .head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 18px; h1 { margin: 0 0 4px; font-size: 1.45rem; } p { margin: 0; color: var(--admin-muted); } }
    .actions { display: flex; gap: 10px; }
    .filter-row { display: flex; gap: 14px; padding: 16px; margin-bottom: 18px; flex-wrap: wrap; }
    .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 14px; margin-bottom: 20px; }
    .s-card { padding: 16px; span { display: block; font-size: 0.78rem; color: var(--admin-muted); font-weight: 600; } strong { font-size: 1.35rem; font-weight: 800; } }
    .tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; button { padding: 8px 14px; border-radius: 10px; border: 1px solid var(--admin-border); background: #fff; font-weight: 600; cursor: pointer; &.active { background: var(--admin-accent); color: #fff; border-color: var(--admin-accent); } } }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; @media (max-width: 960px) { grid-template-columns: 1fr; } }
    .card-title { margin: 0; padding: 16px 18px; border-bottom: 1px solid var(--admin-border); font-size: 1rem; }
  `]
})
export class ReportsComponent implements OnInit {
  private api = inject(ApiService);
  readonly Download = Download;
  readonly Printer = Printer;
  readonly BarChart3 = BarChart3;

  readonly data = signal<ReportsPayload | null>(null);
  readonly tab = signal<'periods' | 'items' | 'tables' | 'cancelled'>('periods');

  dateFrom = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  dateTo = new Date().toISOString().slice(0, 10);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.get<ReportsPayload>('/admin/reports', { dateFrom: this.dateFrom, dateTo: this.dateTo }).subscribe({
      next: (res) => this.data.set(res.data)
    });
  }

  exportCsv(): void {
    this.api.downloadBlob('/admin/reports/export-csv', { dateFrom: this.dateFrom, dateTo: this.dateTo }).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `dineflow-report-${this.dateFrom}-to-${this.dateTo}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      }
    });
  }

  printReport(): void {
    window.print();
  }
}
