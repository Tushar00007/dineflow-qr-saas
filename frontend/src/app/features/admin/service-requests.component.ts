import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { LucideAngularModule, Droplets, Sparkles, BellRing, Receipt, RefreshCw } from 'lucide-angular';
import { ApiService } from '../../core/services/api.service';
import { SocketService } from '../../core/services/socket.service';
import { ToastService } from '../../core/services/toast.service';
import { ServiceRequest, ServiceRequestStatus } from '../../core/models/types';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

interface StaffOption {
  id: number;
  full_name: string;
  role_display_name: string;
}

@Component({
  selector: 'app-service-requests',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, StatusBadgeComponent],
  template: `
    <div class="head">
      <div>
        <h1>Live Service Requests</h1>
        <p>Respond to table requests for water, cleaning, waiter assistance, or bills in real time.</p>
      </div>
      <div class="controls">
        <select class="df-select" style="width:170px" [(ngModel)]="statusFilter" (change)="load()">
          <option value="all">All Requests</option>
          <option value="new">New</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <button type="button" class="df-btn df-btn-secondary" (click)="load()">
          <lucide-icon [img]="RefreshCw" [size]="15"></lucide-icon> Refresh
        </button>
      </div>
    </div>

    @if (requests().length === 0) {
      <div class="df-card df-empty-state">
        <h4>No service requests found</h4>
        <p>Incoming table assistance bells will appear here immediately.</p>
      </div>
    } @else {
      <div class="req-grid">
        @for (req of requests(); track req.id) {
          <article class="df-card req-card" [class.is-new]="req.status === 'new'">
            <div class="rc-top">
              <div class="rc-title">
                <div class="rc-icon">
                  @switch (req.request_type) {
                    @case ('water_bottle') { <lucide-icon [img]="Droplets" [size]="18"></lucide-icon> }
                    @case ('table_cleaning') { <lucide-icon [img]="Sparkles" [size]="18"></lucide-icon> }
                    @case ('call_waiter') { <lucide-icon [img]="BellRing" [size]="18"></lucide-icon> }
                    @case ('request_bill') { <lucide-icon [img]="Receipt" [size]="18"></lucide-icon> }
                  }
                </div>
                <div>
                  <strong>Table {{ req.table_number }} — {{ formatType(req.request_type) }}</strong>
                  <small>{{ req.table_name }} • {{ req.created_at | date:'shortTime' }}</small>
                </div>
              </div>
              <app-status-badge [status]="req.status" />
            </div>

            @if (req.customer_note) {
              <div class="rc-note">"{{ req.customer_note }}"</div>
            }

            <div class="rc-assign">
              <label class="df-label" style="margin-bottom:4px">Assigned Staff</label>
              <select
                class="df-select"
                [ngModel]="req.assigned_staff_id || ''"
                (ngModelChange)="assignStaff(req, $event)"
                [disabled]="req.status === 'completed' || req.status === 'cancelled'"
              >
                <option value="">Unassigned</option>
                @for (s of staffOptions(); track s.id) {
                  <option [value]="s.id">{{ s.full_name }} ({{ s.role_display_name }})</option>
                }
              </select>
            </div>

            <div class="rc-actions">
              @if (req.status === 'new') {
                <button type="button" class="df-btn df-btn-primary df-btn-sm" (click)="updateStatus(req, 'acknowledged')">Acknowledge</button>
              }
              @if (req.status === 'new' || req.status === 'acknowledged') {
                <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="updateStatus(req, 'in_progress')">In Progress</button>
              }
              @if (req.status !== 'completed' && req.status !== 'cancelled') {
                <button type="button" class="df-btn df-btn-success df-btn-sm" (click)="updateStatus(req, 'completed')">Complete</button>
                <button type="button" class="df-btn df-btn-danger df-btn-sm" (click)="updateStatus(req, 'cancelled')">Cancel</button>
              }
            </div>
          </article>
        }
      </div>
    }
  `,
  styles: [`
    .head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 18px; h1 { margin: 0 0 4px; font-size: 1.45rem; } p { margin: 0; color: var(--admin-muted); } }
    .controls { display: flex; gap: 10px; }
    .req-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 16px; }
    .req-card {
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      &.is-new { border-left: 4px solid #ef4444; }
    }
    .rc-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
    .rc-title {
      display: flex;
      gap: 10px;
      align-items: center;
      strong { display: block; font-size: 0.94rem; }
      small { color: var(--admin-muted); font-size: 0.78rem; }
    }
    .rc-icon {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      background: #eef2ff;
      color: #4f46e5;
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }
    .rc-note { background: #f8fafc; padding: 8px 12px; border-radius: 8px; font-size: 0.84rem; color: #334155; }
    .rc-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: auto; }
  `]
})
export class ServiceRequestsComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private socket = inject(SocketService);
  private toast = inject(ToastService);

  readonly Droplets = Droplets;
  readonly Sparkles = Sparkles;
  readonly BellRing = BellRing;
  readonly Receipt = Receipt;
  readonly RefreshCw = RefreshCw;

  readonly requests = signal<ServiceRequest[]>([]);
  readonly staffOptions = signal<StaffOption[]>([]);
  statusFilter = 'all';
  private subs = new Subscription();

  ngOnInit(): void {
    this.load();
    this.api.get<StaffOption[]>('/admin/dashboard/assignable-staff').subscribe({
      next: (res) => this.staffOptions.set(res.data || [])
    });

    this.subs.add(
      this.socket.serviceRequestCreated$.subscribe((req) => {
        this.requests.update((list) => [req, ...list.filter((r) => r.id !== req.id)]);
      })
    );
    this.subs.add(
      this.socket.serviceRequestUpdated$.subscribe((req) => {
        this.requests.update((list) => list.map((r) => (r.id === req.id ? req : r)));
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  load(): void {
    this.api.get<ServiceRequest[]>('/admin/service-requests', { status: this.statusFilter }).subscribe({
      next: (res) => this.requests.set(res.data || [])
    });
  }

  formatType(type: string): string {
    const map: Record<string, string> = {
      water_bottle: 'Water Bottle Required',
      table_cleaning: 'Table Cleaning Required',
      call_waiter: 'Waiter Required',
      request_bill: 'Bill Requested'
    };
    return map[type] || type;
  }

  assignStaff(req: ServiceRequest, staffIdRaw: string): void {
    const assignedStaffId = staffIdRaw ? Number(staffIdRaw) : null;
    const nextStatus: ServiceRequestStatus = req.status === 'new' && assignedStaffId ? 'acknowledged' : req.status;
    this.api.patch<ServiceRequest>(`/admin/service-requests/${req.id}/status`, { status: nextStatus, assignedStaffId }).subscribe({
      next: (res) => {
        this.requests.update((list) => list.map((r) => (r.id === req.id ? res.data : r)));
        this.toast.success('Staff Assigned', `Updated Table ${req.table_number}`);
      },
      error: (err) => this.toast.error('Failed', err?.error?.message || 'Could not assign staff')
    });
  }

  updateStatus(req: ServiceRequest, status: ServiceRequestStatus): void {
    this.api
      .patch<ServiceRequest>(`/admin/service-requests/${req.id}/status`, {
        status,
        assignedStaffId: req.assigned_staff_id || null
      })
      .subscribe({
        next: (res) => {
          this.requests.update((list) => list.map((r) => (r.id === req.id ? res.data : r)));
          this.toast.success('Updated', `Request marked ${status.replace('_', ' ')}`);
        },
        error: (err) => this.toast.error('Failed', err?.error?.message || 'Could not update request')
      });
  }
}
