import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideAngularModule, QrCode, Eye, EyeOff, Lock, Mail, ArrowLeft } from 'lucide-angular';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, LucideAngularModule],
  template: `
    <div class="login-shell">
      <div class="login-brand-panel">
        <a routerLink="/" class="back-link"><lucide-icon [img]="ArrowLeft" [size]="16"></lucide-icon> Back to Home</a>
        <div class="brand-content">
          <div class="logo-mark"><lucide-icon [img]="QrCode" [size]="28"></lucide-icon></div>
          <h1>DineFlow SaaS</h1>
          <p>Sign in to manage live dining rooms, kitchen display queues, QR tables, menus, and multi-restaurant subscriptions.</p>

          <div class="demo-accounts">
            <div class="demo-title">Seeded Sandbox Accounts (Password: <code>Password@123</code>)</div>
            <button type="button" class="demo-pill" (click)="fillCredentials('owner@saffronsage.in')">
              <strong>Restaurant Owner</strong>
              <span>Saffron & Sage Kitchen</span>
            </button>
            <button type="button" class="demo-pill" (click)="fillCredentials('kitchen@saffronsage.in')">
              <strong>Kitchen Staff (KDS)</strong>
              <span>Saffron & Sage Kitchen</span>
            </button>
            <button type="button" class="demo-pill" (click)="fillCredentials('waiter@saffronsage.in')">
              <strong>Waiter</strong>
              <span>Saffron & Sage Kitchen</span>
            </button>
            <button type="button" class="demo-pill" (click)="fillCredentials('owner@velvetolive.in')">
              <strong>Tenant B Owner</strong>
              <span>The Velvet Olive Bistro</span>
            </button>
            <button type="button" class="demo-pill" (click)="fillCredentials('superadmin@dineflow.saas')">
              <strong>SaaS Super Admin</strong>
              <span>Platform Control Plane</span>
            </button>
          </div>
        </div>
      </div>

      <div class="login-form-panel">
        <form [formGroup]="form" (ngSubmit)="submit()" class="form-card">
          <h2>Welcome back</h2>
          <p class="subtitle">Enter your staff or administrator credentials</p>

          @if (errorMsg()) {
            <div class="error-banner">{{ errorMsg() }}</div>
          }

          <div class="field">
            <label class="df-label">Email Address</label>
            <div class="input-icon">
              <lucide-icon [img]="Mail" [size]="17" class="icon"></lucide-icon>
              <input type="email" formControlName="email" class="df-input with-icon" placeholder="you@restaurant.com" />
            </div>
          </div>

          <div class="field">
            <label class="df-label">Password</label>
            <div class="input-icon">
              <lucide-icon [img]="Lock" [size]="17" class="icon"></lucide-icon>
              <input
                [type]="showPassword() ? 'text' : 'password'"
                formControlName="password"
                class="df-input with-icon with-toggle"
                placeholder="••••••••"
              />
              <button type="button" class="toggle-pw" (click)="showPassword.set(!showPassword())">
                <lucide-icon [img]="showPassword() ? EyeOff : Eye" [size]="17"></lucide-icon>
              </button>
            </div>
          </div>

          <button type="submit" class="df-btn df-btn-primary submit-btn" [disabled]="loading() || form.invalid">
            {{ loading() ? 'Signing in...' : 'Sign In to Workspace' }}
          </button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .login-shell {
      min-height: 100vh;
      display: grid;
      grid-template-columns: 1.05fr 1fr;
      @media (max-width: 900px) { grid-template-columns: 1fr; }
    }
    .login-brand-panel {
      background: linear-gradient(145deg, #0f172a 0%, #1e1b4b 100%);
      color: #ffffff;
      padding: 32px 40px;
      display: flex;
      flex-direction: column;
    }
    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: #cbd5e1;
      text-decoration: none;
      font-size: 0.875rem;
      &:hover { color: #ffffff; }
    }
    .brand-content { margin: auto 0; max-width: 460px; padding: 24px 0; }
    .logo-mark {
      width: 54px;
      height: 54px;
      border-radius: 14px;
      background: rgba(79, 70, 229, 0.35);
      border: 1px solid rgba(165, 180, 252, 0.3);
      display: grid;
      place-items: center;
      margin-bottom: 20px;
    }
    h1 { font-family: var(--font-serif); font-size: 2.25rem; margin: 0 0 12px; }
    .brand-content p { color: #cbd5e1; line-height: 1.6; margin: 0 0 28px; }
    .demo-accounts { display: flex; flex-direction: column; gap: 8px; }
    .demo-title {
      font-size: 0.78rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #a5b4fc;
      margin-bottom: 4px;
      code { background: rgba(255,255,255,0.12); padding: 2px 6px; border-radius: 4px; }
    }
    .demo-pill {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #ffffff;
      border-radius: 10px;
      padding: 9px 13px;
      cursor: pointer;
      font-size: 0.84rem;
      transition: background 0.15s;
      &:hover { background: rgba(79, 70, 229, 0.35); }
      span { color: #cbd5e1; font-size: 0.76rem; }
    }
    .login-form-panel {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 32px 24px;
      background: #f8fafc;
    }
    .form-card {
      width: 100%;
      max-width: 410px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 20px;
      padding: 32px;
      box-shadow: var(--shadow-md);
      h2 { margin: 0 0 6px; font-size: 1.5rem; }
      .subtitle { margin: 0 0 24px; color: #64748b; font-size: 0.9rem; }
    }
    .error-banner {
      background: #fee2e2;
      color: #991b1b;
      padding: 10px 14px;
      border-radius: 10px;
      font-size: 0.85rem;
      margin-bottom: 16px;
    }
    .field { margin-bottom: 18px; }
    .input-icon { position: relative; }
    .icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #94a3b8; }
    .with-icon { padding-left: 38px; }
    .with-toggle { padding-right: 40px; }
    .toggle-pw {
      position: absolute;
      right: 10px;
      top: 50%;
      transform: translateY(-50%);
      background: transparent;
      border: none;
      color: #64748b;
      cursor: pointer;
    }
    .submit-btn { width: 100%; padding: 12px; font-size: 0.95rem; }
  `]
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  readonly QrCode = QrCode;
  readonly Eye = Eye;
  readonly EyeOff = EyeOff;
  readonly Lock = Lock;
  readonly Mail = Mail;
  readonly ArrowLeft = ArrowLeft;

  readonly loading = signal(false);
  readonly showPassword = signal(false);
  readonly errorMsg = signal('');

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });

  fillCredentials(email: string): void {
    this.form.patchValue({ email, password: 'Password@123' });
  }

  submit(): void {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.errorMsg.set('');

    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.toast.success('Signed In', `Welcome, ${res.data.user.fullName}`);
        this.router.navigateByUrl(this.auth.getDefaultRoute());
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err?.error?.message || 'Unable to sign in. Check your credentials.');
      }
    });
  }
}
