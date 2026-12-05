import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideAngularModule, Plus, Edit3, KeyRound, X } from 'lucide-angular';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

interface StaffMember {
  id: number;
  role_id: number;
  role_name: string;
  role_display_name: string;
  full_name: string;
  email: string;
  phone?: string;
  is_active: number | boolean;
  last_login_at?: string;
}

interface RoleItem {
  id: number;
  name: string;
  display_name: string;
}

@Component({
  selector: 'app-staff',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, LucideAngularModule, StatusBadgeComponent],
  template: `
    <div class="head">
      <div>
        <h1>Staff Management</h1>
        <p>Create restaurant managers, waiters, and kitchen staff with role-based permissions.</p>
      </div>
      <button type="button" class="df-btn df-btn-primary" (click)="openCreate()">
        <lucide-icon [img]="Plus" [size]="16"></lucide-icon> Add Staff Member
      </button>
    </div>

    <div class="df-card">
      <div class="df-table-wrap">
        <table class="df-table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last Login</th><th>Actions</th></tr></thead>
          <tbody>
            @for (s of staff(); track s.id) {
              <tr>
                <td><strong>{{ s.full_name }}</strong><div style="font-size:0.76rem;color:#64748b">{{ s.phone || '' }}</div></td>
                <td>{{ s.email }}</td>
                <td>{{ s.role_display_name }}</td>
                <td><app-status-badge [status]="s.is_active ? 'active' : 'inactive'" /></td>
                <td>{{ s.last_login_at ? (s.last_login_at | date:'short') : 'Never' }}</td>
                <td>
                  <div style="display:flex;gap:6px">
                    <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="openEdit(s)"><lucide-icon [img]="Edit3" [size]="14"></lucide-icon> Edit</button>
                    <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="openResetPw(s)"><lucide-icon [img]="KeyRound" [size]="14"></lucide-icon> Reset PW</button>
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (modalOpen()) {
      <div class="df-modal-backdrop" (click)="modalOpen.set(false)">
        <div class="df-modal" style="max-width:480px" (click)="$event.stopPropagation()">
          <div class="df-modal-header">
            <h3>{{ editingId() ? 'Edit Staff Account' : 'Create Staff Account' }}</h3>
            <button type="button" style="background:none;border:none;cursor:pointer" (click)="modalOpen.set(false)"><lucide-icon [img]="X" [size]="18"></lucide-icon></button>
          </div>
          <form [formGroup]="form" (ngSubmit)="save()">
            <div class="df-modal-body form-stack">
              <div><label class="df-label">Full Name</label><input type="text" class="df-input" formControlName="fullName" /></div>
              @if (!editingId()) {
                <div><label class="df-label">Email Address</label><input type="email" class="df-input" formControlName="email" /></div>
              }
              <div><label class="df-label">Phone</label><input type="text" class="df-input" formControlName="phone" /></div>
              <div>
                <label class="df-label">Role</label>
                <select class="df-select" formControlName="roleId">
                  @for (r of roles(); track r.id) {
                    <option [ngValue]="r.id">{{ r.display_name }}</option>
                  }
                </select>
              </div>
              @if (!editingId()) {
                <div><label class="df-label">Initial Password (min 8 chars)</label><input type="password" class="df-input" formControlName="password" /></div>
              }
              <label style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:0.88rem">
                <input type="checkbox" formControlName="isActive" /> Active Account
              </label>
            </div>
            <div class="df-modal-footer">
              <button type="button" class="df-btn df-btn-secondary" (click)="modalOpen.set(false)">Cancel</button>
              <button type="submit" class="df-btn df-btn-primary">Save Staff</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (resetTarget(); as rt) {
      <div class="df-modal-backdrop" (click)="resetTarget.set(null)">
        <div class="df-modal" style="max-width:420px" (click)="$event.stopPropagation()">
          <div class="df-modal-header">
            <h3>Reset Password — {{ rt.full_name }}</h3>
            <button type="button" style="background:none;border:none;cursor:pointer" (click)="resetTarget.set(null)"><lucide-icon [img]="X" [size]="18"></lucide-icon></button>
          </div>
          <div class="df-modal-body">
            <label class="df-label">New Password (min 8 characters)</label>
            <input type="password" class="df-input" [(ngModel)]="newPassword" />
          </div>
          <div class="df-modal-footer">
            <button type="button" class="df-btn df-btn-secondary" (click)="resetTarget.set(null)">Cancel</button>
            <button type="button" class="df-btn df-btn-primary" [disabled]="newPassword.length < 8" (click)="confirmResetPw()">Update Password</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; h1 { margin: 0 0 4px; font-size: 1.45rem; } p { margin: 0; color: var(--admin-muted); } }
    .form-stack { display: flex; flex-direction: column; gap: 12px; }
  `]
})
export class StaffComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);

  readonly Plus = Plus;
  readonly Edit3 = Edit3;
  readonly KeyRound = KeyRound;
  readonly X = X;

  readonly staff = signal<StaffMember[]>([]);
  readonly roles = signal<RoleItem[]>([]);
  readonly modalOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly resetTarget = signal<StaffMember | null>(null);
  newPassword = '';

  form = this.fb.nonNullable.group({
    fullName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    roleId: [4, Validators.required],
    password: ['Password@123'],
    isActive: [true]
  });

  ngOnInit(): void {
    this.api.get<RoleItem[]>('/admin/staff/roles').subscribe({ next: (res) => this.roles.set(res.data || []) });
    this.load();
  }

  load(): void {
    this.api.get<StaffMember[]>('/admin/staff').subscribe({ next: (res) => this.staff.set(res.data || []) });
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.reset({ fullName: '', email: '', phone: '', roleId: 4, password: 'Password@123', isActive: true });
    this.modalOpen.set(true);
  }

  openEdit(s: StaffMember): void {
    this.editingId.set(s.id);
    this.form.patchValue({
      fullName: s.full_name,
      email: s.email,
      phone: s.phone || '',
      roleId: s.role_id,
      isActive: Boolean(s.is_active)
    });
    this.modalOpen.set(true);
  }

  save(): void {
    const v = this.form.getRawValue();
    const id = this.editingId();
    const req$ = id
      ? this.api.put(`/admin/staff/${id}`, { fullName: v.fullName, phone: v.phone, roleId: Number(v.roleId), isActive: v.isActive })
      : this.api.post('/admin/staff', { ...v, roleId: Number(v.roleId) });
    req$.subscribe({
      next: () => {
        this.modalOpen.set(false);
        this.toast.success(id ? 'Staff Updated' : 'Staff Created');
        this.load();
      },
      error: (err) => this.toast.error('Error', err?.error?.message || 'Failed to save staff')
    });
  }

  openResetPw(s: StaffMember): void {
    this.newPassword = '';
    this.resetTarget.set(s);
  }

  confirmResetPw(): void {
    const s = this.resetTarget();
    if (!s || this.newPassword.length < 8) return;
    this.api.patch(`/admin/staff/${s.id}/reset-password`, { newPassword: this.newPassword }).subscribe({
      next: () => {
        this.resetTarget.set(null);
        this.toast.success('Password Reset', `Password updated for ${s.full_name}`);
      },
      error: (err) => this.toast.error('Failed', err?.error?.message || 'Could not reset password')
    });
  }
}
