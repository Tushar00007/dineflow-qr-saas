import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideAngularModule, Plus, Edit3, Trash2, Upload, X } from 'lucide-angular';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { Category, FoodItem } from '../../core/models/types';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';

@Component({
  selector: 'app-food-items',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, LucideAngularModule, StatusBadgeComponent, ConfirmDialogComponent],
  template: `
    <div class="head">
      <div>
        <h1>Food Management</h1>
        <p>Manage dishes, pricing, veg/non-veg indicators, availability, prep times, and images.</p>
      </div>
      <button type="button" class="df-btn df-btn-primary" (click)="openForm()">
        <lucide-icon [img]="Plus" [size]="16"></lucide-icon> Add Dish
      </button>
    </div>

    <div class="df-card filter-bar">
      <input type="text" class="df-input" style="max-width:280px" [(ngModel)]="search" placeholder="Search dishes..." (keyup.enter)="loadItems()" />
      <select class="df-select" style="max-width:220px" [(ngModel)]="filterCategory" (change)="loadItems()">
        <option value="">All Categories</option>
        @for (c of categories(); track c.id) {
          <option [value]="c.id">{{ c.name }}</option>
        }
      </select>
      <button type="button" class="df-btn df-btn-secondary" (click)="loadItems()">Filter</button>
    </div>

    <div class="df-card">
      <div class="df-table-wrap">
        <table class="df-table">
          <thead>
            <tr><th>Dish</th><th>Category</th><th>Price</th><th>Type</th><th>Prep</th><th>Availability</th><th>Actions</th></tr>
          </thead>
          <tbody>
            @for (item of items(); track item.id) {
              <tr>
                <td>
                  <div style="display:flex;align-items:center;gap:10px">
                    <img [src]="api.resolveMediaUrl(item.image_url)" style="width:46px;height:46px;border-radius:10px;object-fit:cover" />
                    <div>
                      <strong>{{ item.name }}</strong>
                      <div style="font-size:0.76rem;color:#64748b">
                        @if (item.is_featured) { <span>★ Featured • </span> }
                        @if (item.is_popular) { <span>Popular</span> }
                      </div>
                    </div>
                  </div>
                </td>
                <td>{{ item.category_name }}</td>
                <td><strong>₹{{ item.price | number:'1.2-2' }}</strong></td>
                <td>{{ item.is_veg ? 'Veg' : 'Non-Veg' }}</td>
                <td>{{ item.prep_time_minutes }}m</td>
                <td>
                  <button type="button" style="border:none;background:none;cursor:pointer;padding:0" (click)="toggleAvailability(item)">
                    <app-status-badge [status]="item.is_available ? 'active' : 'inactive'" />
                  </button>
                </td>
                <td>
                  <div style="display:flex;gap:6px">
                    <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="openForm(item)"><lucide-icon [img]="Edit3" [size]="14"></lucide-icon></button>
                    <button type="button" class="df-btn df-btn-danger df-btn-sm" (click)="deleteTarget.set(item)"><lucide-icon [img]="Trash2" [size]="14"></lucide-icon></button>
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
        <div class="df-modal df-modal-lg" (click)="$event.stopPropagation()">
          <div class="df-modal-header">
            <h3>{{ editingId() ? 'Edit Food Item' : 'Add Food Item' }}</h3>
            <button type="button" style="background:none;border:none;cursor:pointer" (click)="modalOpen.set(false)"><lucide-icon [img]="X" [size]="18"></lucide-icon></button>
          </div>
          <form [formGroup]="form" (ngSubmit)="save()">
            <div class="df-modal-body form-stack">
              <div class="two-col">
                <div>
                  <label class="df-label">Category</label>
                  <select class="df-select" formControlName="categoryId">
                    @for (c of categories(); track c.id) {
                      <option [ngValue]="c.id">{{ c.name }}</option>
                    }
                  </select>
                </div>
                <div><label class="df-label">Dish Name (English)</label><input type="text" class="df-input" formControlName="name" /></div>
              </div>
              <div class="two-col">
                <div><label class="df-label">Dish Name (Hindi)</label><input type="text" class="df-input" formControlName="nameHi" /></div>
                <div><label class="df-label">Dish Name (Marathi)</label><input type="text" class="df-input" formControlName="nameMr" /></div>
              </div>
              <div><label class="df-label">Description (English)</label><textarea class="df-textarea" rows="2" formControlName="description"></textarea></div>
              <div class="three-col">
                <div><label class="df-label">Price (₹)</label><input type="number" step="0.01" class="df-input" formControlName="price" /></div>
                <div><label class="df-label">Prep Time (mins)</label><input type="number" class="df-input" formControlName="prepTimeMinutes" /></div>
                <div><label class="df-label">Stock Qty (blank = unlimited)</label><input type="number" class="df-input" formControlName="stockQuantity" /></div>
              </div>
              <div class="two-col">
                <div>
                  <label class="df-label">Upload Food Photo</label>
                  <label class="df-btn df-btn-secondary df-btn-sm" style="cursor:pointer">
                    <lucide-icon [img]="Upload" [size]="14"></lucide-icon> Choose Image
                    <input type="file" accept="image/*" hidden (change)="onFileSelected($event)" />
                  </label>
                  @if (form.value.imageUrl) {
                    <small style="display:block;color:#64748b;margin-top:4px">{{ form.value.imageUrl }}</small>
                  }
                </div>
                <div class="flags-col">
                  <label><input type="checkbox" formControlName="isVeg" /> Vegetarian</label>
                  <label><input type="checkbox" formControlName="isAvailable" /> Available for Order</label>
                  <label><input type="checkbox" formControlName="isFeatured" /> Featured Dish</label>
                  <label><input type="checkbox" formControlName="isPopular" /> Popular Dish</label>
                </div>
              </div>
            </div>
            <div class="df-modal-footer">
              <button type="button" class="df-btn df-btn-secondary" (click)="modalOpen.set(false)">Cancel</button>
              <button type="submit" class="df-btn df-btn-primary" [disabled]="form.invalid">Save Food Item</button>
            </div>
          </form>
        </div>
      </div>
    }

    <app-confirm-dialog
      [open]="!!deleteTarget()"
      title="Delete Food Item"
      [message]="'Delete ' + (deleteTarget()?.name || '') + ' from your menu?'"
      confirmLabel="Delete"
      (cancelled)="deleteTarget.set(null)"
      (confirmed)="confirmDelete()"
    />
  `,
  styles: [`
    .head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; h1 { margin: 0 0 4px; font-size: 1.45rem; } p { margin: 0; color: var(--admin-muted); } }
    .filter-bar { display: flex; gap: 10px; padding: 14px; margin-bottom: 18px; flex-wrap: wrap; }
    .form-stack { display: flex; flex-direction: column; gap: 12px; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .three-col { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
    .flags-col { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; align-content: center; label { display: flex; align-items: center; gap: 6px; font-size: 0.85rem; font-weight: 600; } }
  `]
})
export class FoodItemsComponent implements OnInit {
  readonly api = inject(ApiService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);

  readonly Plus = Plus;
  readonly Edit3 = Edit3;
  readonly Trash2 = Trash2;
  readonly Upload = Upload;
  readonly X = X;

  readonly categories = signal<Category[]>([]);
  readonly items = signal<FoodItem[]>([]);
  readonly modalOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly deleteTarget = signal<FoodItem | null>(null);

  search = '';
  filterCategory = '';

  form = this.fb.group({
    categoryId: [0, [Validators.required, Validators.min(1)]],
    name: ['', Validators.required],
    nameHi: [''],
    nameMr: [''],
    description: [''],
    price: [0, [Validators.required, Validators.min(1)]],
    prepTimeMinutes: [15, [Validators.required, Validators.min(1)]],
    stockQuantity: [null as number | null],
    imageUrl: [''],
    isVeg: [true],
    isAvailable: [true],
    isFeatured: [false],
    isPopular: [false]
  });

  ngOnInit(): void {
    this.api.get<Category[]>('/admin/menu/categories').subscribe({
      next: (res) => this.categories.set(res.data || [])
    });
    this.loadItems();
  }

  loadItems(): void {
    this.api.get<FoodItem[]>('/admin/menu/food-items', { search: this.search, categoryId: this.filterCategory }).subscribe({
      next: (res) => this.items.set(res.data || [])
    });
  }

  openForm(item?: FoodItem): void {
    if (item) {
      this.editingId.set(item.id);
      this.form.patchValue({
        categoryId: item.category_id,
        name: item.name,
        nameHi: item.name_hi || '',
        nameMr: item.name_mr || '',
        description: item.description || '',
        price: Number(item.price),
        prepTimeMinutes: item.prep_time_minutes,
        stockQuantity: item.stock_quantity,
        imageUrl: item.image_url || '',
        isVeg: Boolean(item.is_veg),
        isAvailable: Boolean(item.is_available),
        isFeatured: Boolean(item.is_featured),
        isPopular: Boolean(item.is_popular)
      });
    } else {
      this.editingId.set(null);
      this.form.reset({
        categoryId: this.categories()[0]?.id || 0,
        name: '',
        nameHi: '',
        nameMr: '',
        description: '',
        price: 250,
        prepTimeMinutes: 15,
        stockQuantity: null,
        imageUrl: '',
        isVeg: true,
        isAvailable: true,
        isFeatured: false,
        isPopular: false
      });
    }
    this.modalOpen.set(true);
  }

  onFileSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.api.uploadImage('foods', file).subscribe({
      next: (res) => {
        this.form.patchValue({ imageUrl: res.data.url });
        this.toast.success('Food Image Uploaded');
      },
      error: (err) => this.toast.error('Upload Failed', err?.error?.message || 'Invalid image')
    });
  }

  toggleAvailability(item: FoodItem): void {
    this.api
      .put(`/admin/menu/food-items/${item.id}`, {
        categoryId: item.category_id,
        name: item.name,
        nameHi: item.name_hi || '',
        nameMr: item.name_mr || '',
        description: item.description || '',
        price: Number(item.price),
        isVeg: Boolean(item.is_veg),
        isAvailable: !Boolean(item.is_available),
        isFeatured: Boolean(item.is_featured),
        isPopular: Boolean(item.is_popular),
        prepTimeMinutes: item.prep_time_minutes,
        stockQuantity: item.stock_quantity,
        imageUrl: item.image_url || ''
      })
      .subscribe({
        next: () => {
          this.toast.info('Availability Updated', item.name);
          this.loadItems();
        }
      });
  }

  save(): void {
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    const payload = {
      ...raw,
      stockQuantity: raw.stockQuantity === null || String(raw.stockQuantity) === '' ? null : Number(raw.stockQuantity)
    };
    const id = this.editingId();
    const req$ = id ? this.api.put(`/admin/menu/food-items/${id}`, payload) : this.api.post('/admin/menu/food-items', payload);
    req$.subscribe({
      next: () => {
        this.modalOpen.set(false);
        this.toast.success(id ? 'Dish Updated' : 'Dish Created');
        this.loadItems();
      },
      error: (err) => this.toast.error('Error', err?.error?.message || 'Failed to save dish')
    });
  }

  confirmDelete(): void {
    const item = this.deleteTarget();
    if (!item) return;
    this.api.delete(`/admin/menu/food-items/${item.id}`).subscribe({
      next: () => {
        this.deleteTarget.set(null);
        this.toast.success('Dish Deleted');
        this.loadItems();
      }
    });
  }
}
