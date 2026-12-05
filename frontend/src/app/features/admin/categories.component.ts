import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideAngularModule, Plus, Edit3, Trash2, Upload, X } from 'lucide-angular';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { Category } from '../../core/models/types';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideAngularModule, StatusBadgeComponent, ConfirmDialogComponent],
  template: `
    <div class="head">
      <div>
        <h1>Food Categories</h1>
        <p>Organize menu categories, display order, multilingual titles, and cover images.</p>
      </div>
      <button type="button" class="df-btn df-btn-primary" (click)="openForm()">
        <lucide-icon [img]="Plus" [size]="16"></lucide-icon> Add Category
      </button>
    </div>

    <div class="df-card">
      <div class="df-table-wrap">
        <table class="df-table">
          <thead>
            <tr><th>Category</th><th>Hindi / Marathi</th><th>Order</th><th>Items</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            @for (cat of categories(); track cat.id) {
              <tr>
                <td>
                  <div style="display:flex;align-items:center;gap:10px">
                    <img [src]="api.resolveMediaUrl(cat.image_url)" style="width:42px;height:42px;border-radius:8px;object-fit:cover" />
                    <div><strong>{{ cat.name }}</strong><div style="font-size:0.78rem;color:#64748b">{{ cat.description }}</div></div>
                  </div>
                </td>
                <td>{{ cat.name_hi || '-' }} / {{ cat.name_mr || '-' }}</td>
                <td>#{{ cat.display_order }}</td>
                <td>{{ cat.item_count || 0 }}</td>
                <td><app-status-badge [status]="cat.is_active ? 'active' : 'inactive'" /></td>
                <td>
                  <div style="display:flex;gap:6px">
                    <button type="button" class="df-btn df-btn-secondary df-btn-sm" (click)="openForm(cat)"><lucide-icon [img]="Edit3" [size]="14"></lucide-icon></button>
                    <button type="button" class="df-btn df-btn-danger df-btn-sm" (click)="deleteTarget.set(cat)"><lucide-icon [img]="Trash2" [size]="14"></lucide-icon></button>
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
        <div class="df-modal" (click)="$event.stopPropagation()">
          <div class="df-modal-header">
            <h3>{{ editingId() ? 'Edit Category' : 'New Category' }}</h3>
            <button type="button" style="background:none;border:none;cursor:pointer" (click)="modalOpen.set(false)"><lucide-icon [img]="X" [size]="18"></lucide-icon></button>
          </div>
          <form [formGroup]="form" (ngSubmit)="save()">
            <div class="df-modal-body form-stack">
              <div><label class="df-label">Name (English)</label><input type="text" class="df-input" formControlName="name" /></div>
              <div class="two-col">
                <div><label class="df-label">Name (Hindi)</label><input type="text" class="df-input" formControlName="nameHi" /></div>
                <div><label class="df-label">Name (Marathi)</label><input type="text" class="df-input" formControlName="nameMr" /></div>
              </div>
              <div><label class="df-label">Description</label><textarea class="df-textarea" rows="2" formControlName="description"></textarea></div>
              <div class="two-col">
                <div><label class="df-label">Display Order</label><input type="number" class="df-input" formControlName="displayOrder" /></div>
                <div>
                  <label class="df-label">Category Image</label>
                  <label class="df-btn df-btn-secondary df-btn-sm" style="cursor:pointer">
                    <lucide-icon [img]="Upload" [size]="14"></lucide-icon> Upload Image
                    <input type="file" accept="image/*" hidden (change)="onFileSelected($event)" />
                  </label>
                </div>
              </div>
              <label style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:0.88rem">
                <input type="checkbox" formControlName="isActive" /> Active Category
              </label>
            </div>
            <div class="df-modal-footer">
              <button type="button" class="df-btn df-btn-secondary" (click)="modalOpen.set(false)">Cancel</button>
              <button type="submit" class="df-btn df-btn-primary" [disabled]="form.invalid">Save Category</button>
            </div>
          </form>
        </div>
      </div>
    }

    <app-confirm-dialog
      [open]="!!deleteTarget()"
      title="Delete Category"
      [message]="'Delete category ' + (deleteTarget()?.name || '') + '?'"
      confirmLabel="Delete"
      (cancelled)="deleteTarget.set(null)"
      (confirmed)="confirmDelete()"
    />
  `,
  styles: [`
    .head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; h1 { margin: 0 0 4px; font-size: 1.45rem; } p { margin: 0; color: var(--admin-muted); } }
    .form-stack { display: flex; flex-direction: column; gap: 12px; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  `]
})
export class CategoriesComponent implements OnInit {
  readonly api = inject(ApiService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);

  readonly Plus = Plus;
  readonly Edit3 = Edit3;
  readonly Trash2 = Trash2;
  readonly Upload = Upload;
  readonly X = X;

  readonly categories = signal<Category[]>([]);
  readonly modalOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly deleteTarget = signal<Category | null>(null);

  form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    nameHi: [''],
    nameMr: [''],
    description: [''],
    imageUrl: [''],
    displayOrder: [0, Validators.min(0)],
    isActive: [true]
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.get<Category[]>('/admin/menu/categories').subscribe({ next: (res) => this.categories.set(res.data || []) });
  }

  openForm(cat?: Category): void {
    if (cat) {
      this.editingId.set(cat.id);
      this.form.patchValue({
        name: cat.name,
        nameHi: cat.name_hi || '',
        nameMr: cat.name_mr || '',
        description: cat.description || '',
        imageUrl: cat.image_url || '',
        displayOrder: cat.display_order,
        isActive: Boolean(cat.is_active)
      });
    } else {
      this.editingId.set(null);
      this.form.reset({ name: '', nameHi: '', nameMr: '', description: '', imageUrl: '', displayOrder: 0, isActive: true });
    }
    this.modalOpen.set(true);
  }

  onFileSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.api.uploadImage('categories', file).subscribe({
      next: (res) => {
        this.form.patchValue({ imageUrl: res.data.url });
        this.toast.success('Image Uploaded');
      },
      error: (err) => this.toast.error('Upload Failed', err?.error?.message || 'Invalid image')
    });
  }

  save(): void {
    if (this.form.invalid) return;
    const id = this.editingId();
    const payload = this.form.getRawValue();
    const req$ = id ? this.api.put(`/admin/menu/categories/${id}`, payload) : this.api.post('/admin/menu/categories', payload);
    req$.subscribe({
      next: () => {
        this.modalOpen.set(false);
        this.toast.success(id ? 'Category Updated' : 'Category Created');
        this.load();
      },
      error: (err) => this.toast.error('Error', err?.error?.message || 'Failed to save category')
    });
  }

  confirmDelete(): void {
    const c = this.deleteTarget();
    if (!c) return;
    this.api.delete(`/admin/menu/categories/${c.id}`).subscribe({
      next: () => {
        this.deleteTarget.set(null);
        this.toast.success('Category Deleted');
        this.load();
      },
      error: (err) => {
        this.deleteTarget.set(null);
        this.toast.error('Cannot Delete', err?.error?.message || 'Failed to delete');
      }
    });
  }
}
