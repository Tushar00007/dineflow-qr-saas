import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideAngularModule, CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-angular';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  template: `
    <div class="toast-stack no-print">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast-card" [class]="'toast-' + toast.type">
          <div class="toast-icon">
            @switch (toast.type) {
              @case ('success') { <lucide-icon [img]="CheckCircle2" [size]="18"></lucide-icon> }
              @case ('error') { <lucide-icon [img]="AlertCircle" [size]="18"></lucide-icon> }
              @case ('warning') { <lucide-icon [img]="AlertTriangle" [size]="18"></lucide-icon> }
              @default { <lucide-icon [img]="Info" [size]="18"></lucide-icon> }
            }
          </div>
          <div class="toast-content">
            <div class="toast-title">{{ toast.title }}</div>
            @if (toast.message) {
              <div class="toast-msg">{{ toast.message }}</div>
            }
          </div>
          <button type="button" class="toast-close" (click)="toastService.dismiss(toast.id)">
            <lucide-icon [img]="X" [size]="15"></lucide-icon>
          </button>
        </div>
      }
    </div>
  `,
  styles: [`
    .toast-stack {
      position: fixed;
      top: 18px;
      right: 18px;
      z-index: 3000;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: 360px;
      width: calc(100vw - 32px);
    }
    .toast-card {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 12px 14px;
      border-radius: 12px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.14);
      animation: slideIn 0.2s ease-out;
    }
    .toast-success { border-left: 4px solid #10b981; .toast-icon { color: #10b981; } }
    .toast-error { border-left: 4px solid #ef4444; .toast-icon { color: #ef4444; } }
    .toast-warning { border-left: 4px solid #f59e0b; .toast-icon { color: #f59e0b; } }
    .toast-info { border-left: 4px solid #4f46e5; .toast-icon { color: #4f46e5; } }
    .toast-icon { margin-top: 2px; flex-shrink: 0; }
    .toast-content { flex: 1; min-width: 0; }
    .toast-title { font-size: 0.875rem; font-weight: 700; color: #0f172a; }
    .toast-msg { font-size: 0.8rem; color: #475569; margin-top: 2px; line-height: 1.35; }
    .toast-close {
      background: transparent;
      border: none;
      color: #94a3b8;
      cursor: pointer;
      padding: 2px;
      &:hover { color: #0f172a; }
    }
    @keyframes slideIn {
      from { opacity: 0; transform: translateX(18px); }
      to { opacity: 1; transform: translateX(0); }
    }
  `]
})
export class ToastContainerComponent {
  toastService = inject(ToastService);
  readonly CheckCircle2 = CheckCircle2;
  readonly AlertCircle = AlertCircle;
  readonly Info = Info;
  readonly AlertTriangle = AlertTriangle;
  readonly X = X;
}
