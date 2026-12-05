import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="head">
      <h1>My Profile</h1>
      <p>Manage your account details and password.</p>
    </div>

    <div class="two-col">
      <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="df-card p-card">
        <h3>Account Details</h3>
        <div><label class="df-label">Full Name</label><input type="text" class="df-input" formControlName="fullName" /></div>
        <div><label class="df-label">Email</label><input type="email" class="df-input" [value]="auth.currentUser()?.email" disabled /></div>
        <div><label class="df-label">Phone</label><input type="text" class="df-input" formControlName="phone" /></div>
        <button type="submit" class="df-btn df-btn-primary" [disabled]="savingProfile()">Save Profile</button>
      </form>

      <form [formGroup]="pwForm" (ngSubmit)="changePassword()" class="df-card p-card">
        <h3>Change Password</h3>
        <div><label class="df-label">Current Password</label><input type="password" class="df-input" formControlName="currentPassword" /></div>
        <div><label class="df-label">New Password (min 8 chars)</label><input type="password" class="df-input" formControlName="newPassword" /></div>
        <button type="submit" class="df-btn df-btn-secondary" [disabled]="pwForm.invalid || savingPw()">Update Password</button>
      </form>
    </div>
  `,
  styles: [`
    .head { margin-bottom: 18px; h1 { margin: 0 0 4px; font-size: 1.45rem; } p { margin: 0; color: var(--admin-muted); } }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; max-width: 860px; @media (max-width: 760px) { grid-template-columns: 1fr; } }
    .p-card { padding: 22px; display: flex; flex-direction: column; gap: 14px; h3 { margin: 0; font-size: 1.05rem; } }
  `]
})
export class ProfileComponent implements OnInit {
  readonly auth = inject(AuthService);
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);

  readonly savingProfile = signal(false);
  readonly savingPw = signal(false);

  profileForm = this.fb.nonNullable.group({
    fullName: ['', Validators.required],
    phone: ['']
  });

  pwForm = this.fb.nonNullable.group({
    currentPassword: ['', [Validators.required, Validators.minLength(6)]],
    newPassword: ['', [Validators.required, Validators.minLength(8)]]
  });

  ngOnInit(): void {
    const u = this.auth.currentUser();
    if (u) {
      this.profileForm.patchValue({ fullName: u.fullName, phone: u.phone || '' });
    }
  }

  saveProfile(): void {
    if (this.profileForm.invalid) return;
    this.savingProfile.set(true);
    this.api.put('/auth/profile', this.profileForm.getRawValue()).subscribe({
      next: () => {
        this.savingProfile.set(false);
        this.auth.refreshMe().subscribe();
        this.toast.success('Profile Updated');
      },
      error: (err) => {
        this.savingProfile.set(false);
        this.toast.error('Failed', err?.error?.message || 'Could not update profile');
      }
    });
  }

  changePassword(): void {
    if (this.pwForm.invalid) return;
    this.savingPw.set(true);
    this.api.put('/auth/change-password', this.pwForm.getRawValue()).subscribe({
      next: () => {
        this.savingPw.set(false);
        this.pwForm.reset();
        this.toast.success('Password Changed');
      },
      error: (err) => {
        this.savingPw.set(false);
        this.toast.error('Failed', err?.error?.message || 'Could not change password');
      }
    });
  }
}
