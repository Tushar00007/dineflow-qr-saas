import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideAngularModule, Save, Upload } from 'lucide-angular';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { SupportedLanguage } from '../../core/models/types';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, LucideAngularModule],
  template: `
    <div class="head">
      <div>
        <h1>Restaurant Settings</h1>
        <p>Configure branding, taxes, currency, opening hours, and customer QR menu languages.</p>
      </div>
    </div>

    <form [formGroup]="form" (ngSubmit)="save()" class="df-card settings-card">
      <h3>Profile & Branding</h3>
      <div class="two-col">
        <div><label class="df-label">Restaurant Name</label><input type="text" class="df-input" formControlName="name" /></div>
        <div><label class="df-label">Contact Phone</label><input type="text" class="df-input" formControlName="phone" /></div>
        <div><label class="df-label">Contact Email</label><input type="email" class="df-input" formControlName="email" /></div>
        <div><label class="df-label">Website</label><input type="text" class="df-input" formControlName="website" /></div>
      </div>
      <div><label class="df-label">Address</label><input type="text" class="df-input" formControlName="address" /></div>
      <div class="two-col">
        <div><label class="df-label">City</label><input type="text" class="df-input" formControlName="city" /></div>
        <div><label class="df-label">State</label><input type="text" class="df-input" formControlName="state" /></div>
      </div>
      <div><label class="df-label">Description</label><textarea class="df-textarea" rows="2" formControlName="description"></textarea></div>

      <div class="two-col">
        <div>
          <label class="df-label">Logo Image</label>
          <label class="df-btn df-btn-secondary df-btn-sm" style="cursor:pointer">
            <lucide-icon [img]="Upload" [size]="14"></lucide-icon> Upload Logo
            <input type="file" accept="image/*" hidden (change)="uploadAsset($event, 'logoUrl')" />
          </label>
          <small style="display:block;color:#64748b;margin-top:4px">{{ form.value.logoUrl }}</small>
        </div>
        <div>
          <label class="df-label">Cover Banner Image</label>
          <label class="df-btn df-btn-secondary df-btn-sm" style="cursor:pointer">
            <lucide-icon [img]="Upload" [size]="14"></lucide-icon> Upload Cover
            <input type="file" accept="image/*" hidden (change)="uploadAsset($event, 'coverImageUrl')" />
          </label>
          <small style="display:block;color:#64748b;margin-top:4px">{{ form.value.coverImageUrl }}</small>
        </div>
      </div>

      <hr />
      <h3>Multilingual Welcome Messages & Languages</h3>
      <div><label class="df-label">Welcome Message (English)</label><input type="text" class="df-input" formControlName="welcomeMessage" /></div>
      <div class="two-col">
        <div><label class="df-label">Welcome Message (Marathi)</label><input type="text" class="df-input" formControlName="welcomeMessageMr" /></div>
        <div><label class="df-label">Welcome Message (Hindi)</label><input type="text" class="df-input" formControlName="welcomeMessageHi" /></div>
      </div>

      <div class="two-col">
        <div>
          <label class="df-label">Enabled Customer Languages</label>
          <div class="lang-checks">
            @for (l of allLanguages; track l.code) {
              <label>
                <input type="checkbox" [checked]="enabledLangs().includes(l.code)" (change)="toggleLanguage(l.code)" />
                {{ l.label }}
              </label>
            }
          </div>
        </div>
        <div>
          <label class="df-label">Default Menu Language</label>
          <select class="df-select" formControlName="defaultLanguage">
            <option value="en">English</option>
            <option value="mr">Marathi</option>
            <option value="hi">Hindi</option>
          </select>
        </div>
      </div>

      <hr />
      <h3>Taxes, Currency & Operations</h3>
      <div class="three-col">
        <div><label class="df-label">Tax Name</label><input type="text" class="df-input" formControlName="taxName" /></div>
        <div><label class="df-label">Tax Rate (%)</label><input type="number" step="0.01" class="df-input" formControlName="taxRate" /></div>
        <div><label class="df-label">Service Charge (%)</label><input type="number" step="0.01" class="df-input" formControlName="serviceChargeRate" /></div>
        <div><label class="df-label">Currency Code</label><input type="text" class="df-input" formControlName="currencyCode" /></div>
        <div><label class="df-label">Currency Symbol</label><input type="text" class="df-input" formControlName="currencySymbol" /></div>
        <div><label class="df-label">Est. Prep Time (mins)</label><input type="number" class="df-input" formControlName="estimatedPrepMinutes" /></div>
      </div>
      <div class="two-col">
        <div><label class="df-label">Service Request Cooldown (seconds)</label><input type="number" class="df-input" formControlName="serviceRequestCooldownSeconds" /></div>
        <div><label class="df-label">Opening Hours (Mon-Sun)</label><input type="text" class="df-input" formControlName="hoursText" /></div>
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:0.88rem">
        <input type="checkbox" formControlName="autoAcceptOrders" /> Auto-Accept Incoming QR Orders
      </label>

      <div style="display:flex;justify-content:flex-end;margin-top:10px">
        <button type="submit" class="df-btn df-btn-primary" [disabled]="saving()">
          <lucide-icon [img]="Save" [size]="16"></lucide-icon> {{ saving() ? 'Saving...' : 'Save Restaurant Settings' }}
        </button>
      </div>
    </form>
  `,
  styles: [`
    .head { margin-bottom: 18px; h1 { margin: 0 0 4px; font-size: 1.45rem; } p { margin: 0; color: var(--admin-muted); } }
    .settings-card { padding: 24px; display: flex; flex-direction: column; gap: 14px; max-width: 920px; h3 { margin: 4px 0; font-size: 1.05rem; } hr { border: none; border-top: 1px solid var(--admin-border); margin: 6px 0; } }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; @media (max-width: 680px) { grid-template-columns: 1fr; } }
    .three-col { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; @media (max-width: 720px) { grid-template-columns: 1fr; } }
    .lang-checks { display: flex; gap: 16px; padding-top: 6px; label { display: flex; align-items: center; gap: 6px; font-weight: 600; font-size: 0.88rem; } }
  `]
})
export class SettingsComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);

  readonly Save = Save;
  readonly Upload = Upload;

  readonly saving = signal(false);
  readonly enabledLangs = signal<SupportedLanguage[]>(['en', 'mr', 'hi']);
  readonly allLanguages: { code: SupportedLanguage; label: string }[] = [
    { code: 'en', label: 'English' },
    { code: 'mr', label: 'Marathi (मराठी)' },
    { code: 'hi', label: 'Hindi (हिंदी)' }
  ];

  form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    description: [''],
    address: [''],
    city: [''],
    state: [''],
    country: ['India'],
    phone: [''],
    email: [''],
    website: [''],
    logoUrl: [''],
    coverImageUrl: [''],
    welcomeMessage: ['', Validators.required],
    welcomeMessageHi: [''],
    welcomeMessageMr: [''],
    taxName: ['GST'],
    taxRate: [5],
    serviceChargeRate: [0],
    currencyCode: ['INR'],
    currencySymbol: ['₹'],
    defaultLanguage: ['en' as SupportedLanguage],
    estimatedPrepMinutes: [20],
    serviceRequestCooldownSeconds: [120],
    hoursText: ['11:00 AM - 11:30 PM'],
    autoAcceptOrders: [false]
  });

  ngOnInit(): void {
    this.api.get<any>('/admin/settings').subscribe({
      next: (res) => {
        const s = res.data;
        this.enabledLangs.set(s.enabled_languages || ['en']);
        const hours = s.opening_hours?.mon_sun || s.opening_hours?.mon_fri || '11:00 AM - 11:30 PM';
        this.form.patchValue({
          name: s.name,
          description: s.description || '',
          address: s.address || '',
          city: s.city || '',
          state: s.state || '',
          country: s.country || 'India',
          phone: s.phone || '',
          email: s.email || '',
          website: s.website || '',
          logoUrl: s.logo_url || '',
          coverImageUrl: s.cover_image_url || '',
          welcomeMessage: s.welcome_message,
          welcomeMessageHi: s.welcome_message_hi || '',
          welcomeMessageMr: s.welcome_message_mr || '',
          taxName: s.tax_name,
          taxRate: Number(s.tax_rate),
          serviceChargeRate: Number(s.service_charge_rate),
          currencyCode: s.currency_code,
          currencySymbol: s.currency_symbol,
          defaultLanguage: s.default_language,
          estimatedPrepMinutes: s.estimated_prep_minutes,
          serviceRequestCooldownSeconds: s.service_request_cooldown_seconds,
          hoursText: hours,
          autoAcceptOrders: Boolean(s.auto_accept_orders)
        });
      }
    });
  }

  toggleLanguage(code: SupportedLanguage): void {
    this.enabledLangs.update((list) => {
      if (list.includes(code)) {
        return list.length > 1 ? list.filter((l) => l !== code) : list;
      }
      return [...list, code];
    });
  }

  uploadAsset(event: Event, control: 'logoUrl' | 'coverImageUrl'): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.api.uploadImage('restaurants', file).subscribe({
      next: (res) => {
        this.form.patchValue({ [control]: res.data.url });
        this.toast.success('Image Uploaded');
      },
      error: (err) => this.toast.error('Upload Failed', err?.error?.message || 'Invalid file')
    });
  }

  save(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api
      .put('/admin/settings', {
        ...v,
        enabledLanguages: this.enabledLangs(),
        openingHours: { mon_sun: v.hoursText }
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.toast.success('Settings Saved', 'Customer menu and billing settings updated.');
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.error('Save Failed', err?.error?.message || 'Could not update settings');
        }
      });
  }
}
