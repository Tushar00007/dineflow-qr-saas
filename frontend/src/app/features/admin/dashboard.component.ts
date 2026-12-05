import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Chart, registerables } from 'chart.js';
import { Subscription } from 'rxjs';
import {
  LucideAngularModule,
  ShoppingBag,
  IndianRupee,
  Clock,
  CheckCircle2,
  Armchair,
  UtensilsCrossed,
  XCircle,
  TrendingUp,
  RefreshCw
} from 'lucide-angular';
import { ApiService } from '../../core/services/api.service';
import { SocketService } from '../../core/services/socket.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

Chart.register(...registerables);

interface DashboardPayload {
  kpis: {
    todaysOrders: number;
    todaysSales: number;
    pendingOrders: number;
    completedOrders: number;
    activeTables: number;
    totalTables: number;
    totalMenuItems: number;
    cancelledOrders: number;
    averageOrderValue: number;
  };
  charts: {
    dailySales: { label: string; orders: number; sales: number }[];
    weeklySales: { label: string; orders: number; sales: number }[];
    monthlySales: { label: string; orders: number; sales: number }[];
    popularItems: { name: string; totalQuantity: number; totalRevenue: number }[];
    categoryPerformance: { name: string; itemsSold: number; revenue: number }[];
  };
  recentOrders: { id: number; order_number: string; status: string; total_amount: number; created_at: string; table_number: string }[];
  recentRequests: { id: number; request_type: string; status: string; created_at: string; table_number: string }[];
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, LucideAngularModule, StatusBadgeComponent],
  template: `
    <div class="dash-head">
      <div>
        <h1>Restaurant Operations Overview</h1>
        <p>Live MySQL metrics across orders, tables, menu performance, and service requests.</p>
      </div>
      <button type="button" class="df-btn df-btn-secondary" (click)="load()">
        <lucide-icon [img]="RefreshCw" [size]="16"></lucide-icon> Refresh
      </button>
    </div>

    @if (loading()) {
      <div class="kpi-grid">
        @for (n of [1,2,3,4,5,6,7,8]; track n) {
          <div class="df-skeleton" style="height: 108px; border-radius: 16px"></div>
        }
      </div>
    } @else if (data(); as d) {
      <div class="kpi-grid">
        <div class="df-card kpi-card">
          <div class="kpi-top"><span>Today's Orders</span><div class="k-icon indigo"><lucide-icon [img]="ShoppingBag" [size]="18"></lucide-icon></div></div>
          <strong>{{ d.kpis.todaysOrders }}</strong>
        </div>
        <div class="df-card kpi-card">
          <div class="kpi-top"><span>Today's Sales</span><div class="k-icon emerald"><lucide-icon [img]="IndianRupee" [size]="18"></lucide-icon></div></div>
          <strong>₹{{ d.kpis.todaysSales | number:'1.2-2' }}</strong>
        </div>
        <div class="df-card kpi-card">
          <div class="kpi-top"><span>Pending Orders</span><div class="k-icon amber"><lucide-icon [img]="Clock" [size]="18"></lucide-icon></div></div>
          <strong>{{ d.kpis.pendingOrders }}</strong>
        </div>
        <div class="df-card kpi-card">
          <div class="kpi-top"><span>Completed Today</span><div class="k-icon emerald"><lucide-icon [img]="CheckCircle2" [size]="18"></lucide-icon></div></div>
          <strong>{{ d.kpis.completedOrders }}</strong>
        </div>
        <div class="df-card kpi-card">
          <div class="kpi-top"><span>Active Tables</span><div class="k-icon indigo"><lucide-icon [img]="Armchair" [size]="18"></lucide-icon></div></div>
          <strong>{{ d.kpis.activeTables }} / {{ d.kpis.totalTables }}</strong>
        </div>
        <div class="df-card kpi-card">
          <div class="kpi-top"><span>Total Menu Items</span><div class="k-icon slate"><lucide-icon [img]="UtensilsCrossed" [size]="18"></lucide-icon></div></div>
          <strong>{{ d.kpis.totalMenuItems }}</strong>
        </div>
        <div class="df-card kpi-card">
          <div class="kpi-top"><span>Cancelled Today</span><div class="k-icon red"><lucide-icon [img]="XCircle" [size]="18"></lucide-icon></div></div>
          <strong>{{ d.kpis.cancelledOrders }}</strong>
        </div>
        <div class="df-card kpi-card">
          <div class="kpi-top"><span>Avg Order Value</span><div class="k-icon indigo"><lucide-icon [img]="TrendingUp" [size]="18"></lucide-icon></div></div>
          <strong>₹{{ d.kpis.averageOrderValue | number:'1.2-2' }}</strong>
        </div>
      </div>

      <div class="charts-grid">
        <div class="df-card chart-card wide">
          <div class="chart-head">
            <h3>Sales & Order Trends</h3>
            <div class="tab-pills">
              <button type="button" [class.active]="salesMode() === 'daily'" (click)="switchSalesMode('daily')">Daily</button>
              <button type="button" [class.active]="salesMode() === 'weekly'" (click)="switchSalesMode('weekly')">Weekly</button>
              <button type="button" [class.active]="salesMode() === 'monthly'" (click)="switchSalesMode('monthly')">Monthly</button>
            </div>
          </div>
          <div class="canvas-box"><canvas #salesCanvas></canvas></div>
        </div>

        <div class="df-card chart-card">
          <div class="chart-head"><h3>Popular Food Items</h3></div>
          <div class="canvas-box"><canvas #popularCanvas></canvas></div>
        </div>

        <div class="df-card chart-card">
          <div class="chart-head"><h3>Category Performance</h3></div>
          <div class="canvas-box"><canvas #categoryCanvas></canvas></div>
        </div>
      </div>

      <div class="recent-grid">
        <div class="df-card panel">
          <div class="panel-head">
            <h3>Recent Orders</h3>
            <a routerLink="/admin/orders" class="view-link">View Live Board →</a>
          </div>
          <div class="df-table-wrap">
            <table class="df-table">
              <thead><tr><th>Order</th><th>Table</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                @for (ord of d.recentOrders; track ord.id) {
                  <tr>
                    <td><strong>#{{ ord.order_number }}</strong></td>
                    <td>{{ ord.table_number }}</td>
                    <td>₹{{ ord.total_amount | number:'1.2-2' }}</td>
                    <td><app-status-badge [status]="ord.status" /></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="df-card panel">
          <div class="panel-head">
            <h3>Recent Service Requests</h3>
            <a routerLink="/admin/service-requests" class="view-link">Open Queue →</a>
          </div>
          <div class="df-table-wrap">
            <table class="df-table">
              <thead><tr><th>Table</th><th>Request</th><th>Status</th></tr></thead>
              <tbody>
                @for (sr of d.recentRequests; track sr.id) {
                  <tr>
                    <td><strong>{{ sr.table_number }}</strong></td>
                    <td>{{ sr.request_type.replace('_', ' ') | titlecase }}</td>
                    <td><app-status-badge [status]="sr.status" /></td>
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
    .dash-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      margin-bottom: 22px;
      h1 { margin: 0 0 4px; font-size: 1.5rem; }
      p { margin: 0; color: var(--admin-muted); font-size: 0.9rem; }
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      margin-bottom: 22px;
      @media (max-width: 1100px) { grid-template-columns: repeat(2, 1fr); }
      @media (max-width: 560px) { grid-template-columns: 1fr; }
    }
    .kpi-card {
      padding: 18px 20px;
      .kpi-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 10px;
        span { font-size: 0.82rem; font-weight: 600; color: var(--admin-muted); }
      }
      strong { font-size: 1.6rem; font-weight: 800; color: var(--admin-text); }
    }
    .k-icon {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      display: grid;
      place-items: center;
      &.indigo { background: #eef2ff; color: #4f46e5; }
      &.emerald { background: #d1fae5; color: #059669; }
      &.amber { background: #fef3c7; color: #d97706; }
      &.red { background: #fee2e2; color: #dc2626; }
      &.slate { background: #f1f5f9; color: #334155; }
    }
    .charts-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 18px;
      margin-bottom: 22px;
      @media (max-width: 960px) { grid-template-columns: 1fr; }
    }
    .chart-card {
      padding: 18px 20px;
      &.wide { grid-column: span 2; @media (max-width: 960px) { grid-column: span 1; } }
    }
    .chart-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 14px;
      h3 { margin: 0; font-size: 1rem; font-weight: 700; }
    }
    .tab-pills {
      display: inline-flex;
      background: #f1f5f9;
      padding: 3px;
      border-radius: 10px;
      button {
        border: none;
        background: transparent;
        padding: 5px 12px;
        border-radius: 8px;
        font-size: 0.78rem;
        font-weight: 600;
        color: #64748b;
        cursor: pointer;
        &.active { background: #ffffff; color: var(--admin-accent); box-shadow: var(--shadow-sm); }
      }
    }
    .canvas-box { height: 260px; position: relative; }
    .recent-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 18px;
      @media (max-width: 960px) { grid-template-columns: 1fr; }
    }
    .panel { overflow: hidden; }
    .panel-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 20px;
      border-bottom: 1px solid var(--admin-border);
      h3 { margin: 0; font-size: 1rem; }
      .view-link { font-size: 0.82rem; font-weight: 700; color: var(--admin-accent); text-decoration: none; }
    }
  `]
})
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {
  private api = inject(ApiService);
  private socket = inject(SocketService);

  readonly ShoppingBag = ShoppingBag;
  readonly IndianRupee = IndianRupee;
  readonly Clock = Clock;
  readonly CheckCircle2 = CheckCircle2;
  readonly Armchair = Armchair;
  readonly UtensilsCrossed = UtensilsCrossed;
  readonly XCircle = XCircle;
  readonly TrendingUp = TrendingUp;
  readonly RefreshCw = RefreshCw;

  @ViewChild('salesCanvas') salesCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('popularCanvas') popularCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('categoryCanvas') categoryCanvas?: ElementRef<HTMLCanvasElement>;

  readonly loading = signal(true);
  readonly data = signal<DashboardPayload | null>(null);
  readonly salesMode = signal<'daily' | 'weekly' | 'monthly'>('daily');

  private salesChart?: Chart;
  private popularChart?: Chart;
  private categoryChart?: Chart;
  private subs = new Subscription();

  ngOnInit(): void {
    this.load();
    this.subs.add(this.socket.orderCreated$.subscribe(() => this.load(false)));
    this.subs.add(this.socket.orderUpdated$.subscribe(() => this.load(false)));
    this.subs.add(this.socket.serviceRequestCreated$.subscribe(() => this.load(false)));
  }

  ngAfterViewInit(): void {
    if (this.data()) {
      this.renderCharts();
    }
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    this.destroyCharts();
  }

  load(showSpinner = true): void {
    if (showSpinner) this.loading.set(true);
    this.api.get<DashboardPayload>('/admin/dashboard').subscribe({
      next: (res) => {
        this.data.set(res.data);
        this.loading.set(false);
        setTimeout(() => this.renderCharts(), 0);
      },
      error: () => this.loading.set(false)
    });
  }

  switchSalesMode(mode: 'daily' | 'weekly' | 'monthly'): void {
    this.salesMode.set(mode);
    this.renderSalesChart();
  }

  private destroyCharts(): void {
    this.salesChart?.destroy();
    this.popularChart?.destroy();
    this.categoryChart?.destroy();
  }

  private renderCharts(): void {
    this.renderSalesChart();
    this.renderPopularChart();
    this.renderCategoryChart();
  }

  private renderSalesChart(): void {
    const d = this.data();
    const ctx = this.salesCanvas?.nativeElement;
    if (!d || !ctx) return;

    this.salesChart?.destroy();
    const rows =
      this.salesMode() === 'daily'
        ? d.charts.dailySales
        : this.salesMode() === 'weekly'
          ? d.charts.weeklySales
          : d.charts.monthlySales;

    this.salesChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: rows.map((r) => r.label),
        datasets: [
          {
            label: 'Sales (₹)',
            data: rows.map((r) => Number(r.sales)),
            backgroundColor: 'rgba(79, 70, 229, 0.85)',
            borderRadius: 6,
            yAxisID: 'y'
          },
          {
            label: 'Orders',
            type: 'line',
            data: rows.map((r) => Number(r.orders)),
            borderColor: '#10b981',
            backgroundColor: '#10b981',
            tension: 0.35,
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, position: 'left' },
          y1: { beginAtZero: true, position: 'right', grid: { drawOnChartArea: false } }
        }
      }
    });
  }

  private renderPopularChart(): void {
    const d = this.data();
    const ctx = this.popularCanvas?.nativeElement;
    if (!d || !ctx) return;
    this.popularChart?.destroy();

    this.popularChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: d.charts.popularItems.map((i) => i.name),
        datasets: [
          {
            label: 'Qty Sold',
            data: d.charts.popularItems.map((i) => Number(i.totalQuantity)),
            backgroundColor: '#4f46e5',
            borderRadius: 6
          }
        ]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } }
      }
    });
  }

  private renderCategoryChart(): void {
    const d = this.data();
    const ctx = this.categoryCanvas?.nativeElement;
    if (!d || !ctx) return;
    this.categoryChart?.destroy();

    const nonZero = d.charts.categoryPerformance.filter((c) => Number(c.revenue) > 0);
    const source = nonZero.length ? nonZero : d.charts.categoryPerformance.slice(0, 6);

    this.categoryChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: source.map((c) => c.name),
        datasets: [
          {
            data: source.map((c) => Number(c.revenue)),
            backgroundColor: ['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6', '#64748b']
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'right' } }
      }
    });
  }
}
