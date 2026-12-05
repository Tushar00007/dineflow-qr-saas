import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import QRCode from 'qrcode';
import {
  LucideAngularModule,
  Plus,
  Edit3,
  Trash2,
  QrCode,
  Download,
  RefreshCw,
  Printer,
  ExternalLink,
  X
} from 'lucide-angular';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { RestaurantTable, TableStatus } from '../../core/models/types';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';

@Component({
  selector: 'app-tables-qr',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, LucideAngularModule, StatusBadgeComponent, ConfirmDialogComponent],
  template: `
    <div class="head no-print">
      <div>
        <h1>{{ qrView() ? 'QR Code Management' : 'Tables Management' }}</h1>
        <p>{{ qrView() ? 'Generate, download PNG/PDF, print, or revoke table QR tokens.' : 'Configure dining tables, seating capacity, and real-time floor statuses.' }}</p>
      </div>
      <div class="head-actions">
        @if (qrView()) {
          <button type="button" class="df-btn df-btn-secondary" (click)="printAll()">
            <lucide-icon [img]="Printer" [size]="16"></lucide-icon> Print All QR Cards
          </button>
        }
        <button type="button" class="df-btn df-btn-primary" (click)="openForm()">
          <lucide-icon [img]="Plus" [size]="16"></lucide-icon> Add Table
        </button>
      </div>
    </div>

    <div class="tables-grid">
      @for (tbl of tables(); track tbl.id) {
        <article class="df-card table-card">
          <div class="tc-head">
            <div>
              <h3>{{ tbl.table_number }} — {{ tbl.table_name }}</h3>
              <small>{{ tbl.floor_section }} • {{ tbl.seating_capacity }} seats</small>
            </div>
            <app-status-badge [status]="tbl.status" />
          </div>

          @if (qrPreviews()[tbl.id]) {
            <div class="qr-box">
              <img [src]="qrPreviews()[tbl.id]" [alt]="tbl.table_number + ' QR'" />
              <div class="qr-url">{{ tbl.qr_url }}</div>
            </div>
          }

          <div class="tc-status-row no-print">
            <select class="df-select" [ngModel]="tbl.status" (ngModelChange)="changeStatus(tbl, $event)">
              <option value="available">Available</option>
              <option value="occupied">Occupied</option>
              <option value="order_pending">Order Pending</option>
              <option value="service_required">Service Required</option>
            </select>
          </div>

          <div class="tc-actions no-print">
            <a [href]="tbl.qr_url" target="_blank" class="df-btn df-btn-secondary df-btn-sm">
              <lucide-icon [img]="ExternalLink" [size]="14"></lucide-icon> Open Menu
            </a>
            <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="downloadQr(tbl, 'png')">
              <lucide-icon [img]="Download" [size]="14"></lucide-icon> PNG
            </button>
            <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="downloadQr(tbl, 'pdf')">
              <lucide-icon [img]="Download" [size]="14"></lucide-icon> PDF
            </button>
            <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="confirmRegenTarget.set(tbl)">
              <lucide-icon [img]="RefreshCw" [size]="14"></lucide-icon> Revoke & Regen
            </button>
            <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="openForm(tbl)">
              <lucide-icon [img]="Edit3" [size]="14"></lucide-icon>
            </button>
            <button type="button" class="df-btn df-btn-danger df-btn-sm" (click)="confirmDeleteTarget.set(tbl)">
              <lucide-icon [img]="Trash2" [size]="14"></lucide-icon>
            </button>
          </div>
        </article>
      }
    </div>

    <!-- Add/Edit Table Modal -->
    @if (modalOpen()) {
      <div class="df-modal-backdrop no-print" (click)="modalOpen.set(false)">
        <div class="df-modal" style="max-width:480px" (click)="$event.stopPropagation()">
          <div class="df-modal-header">
            <h3>{{ editingId() ? 'Edit Table' : 'Add New Table' }}</h3>
            <button type="button" style="background:none;border:none;cursor:pointer" (click)="modalOpen.set(false)">
              <lucide-icon [img]="X" [size]="18"></lucide-icon>
            </button>
          </div>
          <form [formGroup]="form" (ngSubmit)="saveTable()">
            <div class="df-modal-body form-stack">
              <div>
                <label class="df-label">Table Number</label>
                <input type="text" class="df-input" formControlName="tableNumber" placeholder="e.g. T-07" />
              </div>
              <div>
                <label class="df-label">Table Name</label>
                <input type="text" class="df-input" formControlName="tableName" placeholder="e.g. Terrace Corner 7" />
              </div>
              <div class="two-col">
                <div>
                  <label class="df-label">Seating Capacity</label>
                  <input type="number" class="df-input" formControlName="seatingCapacity" />
                </div>
                <div>
                  <label class="df-label">Floor / Section</label>
                  <input type="text" class="df-input" formControlName="floorSection" />
                </div>
              </div>
              <label style="display:flex;align-items:center;gap:8px;font-size:0.88rem;font-weight:600">
                <input type="checkbox" formControlName="isActive" /> Active Table
              </label>
            </div>
            <div class="df-modal-footer">
              <button type="button" class="df-btn df-btn-secondary" (click)="modalOpen.set(false)">Cancel</button>
              <button type="submit" class="df-btn df-btn-primary" [disabled]="form.invalid">Save Table</button>
            </div>
          </form>
        </div>
      </div>
    }

    <app-confirm-dialog
      [open]="!!confirmDeleteTarget()"
      title="Delete Table"
      [message]="'Delete table ' + (confirmDeleteTarget()?.table_number || '') + '? Its QR token will be revoked.'"
      confirmLabel="Delete Table"
      (cancelled)="confirmDeleteTarget.set(null)"
      (confirmed)="deleteTable()"
    />

    <app-confirm-dialog
      [open]="!!confirmRegenTarget()"
      title="Regenerate QR Token"
      [message]="'This will immediately revoke the old QR code for ' + (confirmRegenTarget()?.table_number || '') + ' and generate a new token.'"
      confirmLabel="Regenerate QR"
      [danger]="false"
      (cancelled)="confirmRegenTarget.set(null)"
      (confirmed)="regenerateQr()"
    />
  `,
  styles: [`
    .head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 18px; h1 { margin: 0 0 4px; font-size: 1.45rem; } p { margin: 0; color: var(--admin-muted); } }
    .head-actions { display: flex; gap: 10px; }
    .tables-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
    .table-card { padding: 18px; display: flex; flex-direction: column; gap: 12px; break-inside: avoid; }
    .tc-head { display: flex; justify-content: space-between; align-items: flex-start; h3 { margin: 0 0 3px; font-size: 1rem; } small { color: var(--admin-muted); } }
    .qr-box {
      text-align: center;
      padding: 12px;
      background: #f8fafc;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      img { width: 155px; height: 155px; }
      .qr-url { font-size: 0.68rem; color: #64748b; word-break: break-all; margin-top: 6px; }
    }
    .tc-actions { display: flex; flex-wrap: wrap; gap: 6px; }
    .form-stack { display: flex; flex-direction: column; gap: 14px; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  `]
})
export class TablesQrComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);

  readonly Plus = Plus;
  readonly Edit3 = Edit3;
  readonly Trash2 = Trash2;
  readonly QrCode = QrCode;
  readonly Download = Download;
  readonly RefreshCw = RefreshCw;
  readonly Printer = Printer;
  readonly ExternalLink = ExternalLink;
  readonly X = X;

  readonly qrView = signal(false);
  readonly tables = signal<RestaurantTable[]>([]);
  readonly qrPreviews = signal<Record<number, string>>({});
  readonly modalOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly confirmDeleteTarget = signal<RestaurantTable | null>(null);
  readonly confirmRegenTarget = signal<RestaurantTable | null>(null);

  form = this.fb.nonNullable.group({
    tableNumber: ['', Validators.required],
    tableName: ['', Validators.required],
    seatingCapacity: [4, [Validators.required, Validators.min(1)]],
    floorSection: ['Main Dining', Validators.required],
    isActive: [true]
  });

  ngOnInit(): void {
    this.qrView.set(this.route.snapshot.data['qrMode'] === true);
    this.load();
  }

  load(): void {
    this.api.get<RestaurantTable[]>('/admin/tables').subscribe({
      next: async (res) => {
        const list = res.data || [];
        this.tables.set(list);
        const previews: Record<number, string> = {};
        for (const t of list) {
          if (t.qr_url) {
            previews[t.id] = await QRCode.toDataURL(t.qr_url, { width: 220, margin: 1, color: { dark: '#1B4332', light: '#FFFFFF' } });
          }
        }
        this.qrPreviews.set(previews);
      }
    });
  }

  openForm(tbl?: RestaurantTable): void {
    if (tbl) {
      this.editingId.set(tbl.id);
      this.form.patchValue({
        tableNumber: tbl.table_number,
        tableName: tbl.table_name,
        seatingCapacity: tbl.seating_capacity,
        floorSection: tbl.floor_section,
        isActive: Boolean(tbl.is_active)
      });
    } else {
      this.editingId.set(null);
      this.form.reset({ tableNumber: '', tableName: '', seatingCapacity: 4, floorSection: 'Main Dining', isActive: true });
    }
    this.modalOpen.set(true);
  }

  saveTable(): void {
    if (this.form.invalid) return;
    const payload = this.form.getRawValue();
    const id = this.editingId();
    const req$ = id ? this.api.put<RestaurantTable>(`/admin/tables/${id}`, payload) : this.api.post<RestaurantTable>('/admin/tables', payload);

    req$.subscribe({
      next: () => {
        this.modalOpen.set(false);
        this.toast.success(id ? 'Table Updated' : 'Table Created');
        this.load();
      },
      error: (err) => this.toast.error('Error', err?.error?.message || 'Failed to save table')
    });
  }

  changeStatus(tbl: RestaurantTable, status: TableStatus): void {
    this.api.patch<RestaurantTable>(`/admin/tables/${tbl.id}/status`, { status }).subscribe({
      next: (res) => {
        this.tables.update((list) => list.map((t) => (t.id === tbl.id ? res.data : t)));
        this.toast.success('Status Updated', `${tbl.table_number} -> ${status}`);
      }
    });
  }

  deleteTable(): void {
    const t = this.confirmDeleteTarget();
    if (!t) return;
    this.api.delete(`/admin/tables/${t.id}`).subscribe({
      next: () => {
        this.confirmDeleteTarget.set(null);
        this.toast.success('Table Deleted');
        this.load();
      },
      error: (err) => {
        this.confirmDeleteTarget.set(null);
        this.toast.error('Cannot Delete', err?.error?.message || 'Error deleting table');
      }
    });
  }

  regenerateQr(): void {
    const t = this.confirmRegenTarget();
    if (!t) return;
    this.api.post<RestaurantTable>(`/admin/tables/${t.id}/qr/regenerate`, {}).subscribe({
      next: () => {
        this.confirmRegenTarget.set(null);
        this.toast.success('QR Regenerated', `Old QR for ${t.table_number} revoked.`);
        this.load();
      },
      error: (err) => this.toast.error('Failed', err?.error?.message || 'Could not regenerate QR')
    });
  }

  downloadQr(tbl: RestaurantTable, format: 'png' | 'pdf'): void {
    this.api.downloadBlob(`/admin/tables/${tbl.id}/qr/${format}`).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `table-${tbl.table_number}-qr.${format}`;
        a.click();
        URL.revokeObjectURL(url);
      }
    });
  }

  printAll(): void {
    window.print();
  }
}
