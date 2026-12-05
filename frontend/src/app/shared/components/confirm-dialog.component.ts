import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (open) {
      <div class="df-modal-backdrop" (click)="cancelled.emit()">
        <div class="df-modal" style="max-width: 440px" (click)="$event.stopPropagation()">
          <div class="df-modal-header">
            <h3>{{ title }}</h3>
          </div>
          <div class="df-modal-body">
            <p style="margin:0;color:#475569;line-height:1.5">{{ message }}</p>
          </div>
          <div class="df-modal-footer">
            <button type="button" class="df-btn df-btn-secondary" (click)="cancelled.emit()">Cancel</button>
            <button
              type="button"
              class="df-btn"
              [class.df-btn-danger]="danger"
              [class.df-btn-primary]="!danger"
              (click)="confirmed.emit()"
            >
              {{ confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class ConfirmDialogComponent {
  @Input() open = false;
  @Input() title = 'Confirm Action';
  @Input() message = 'Are you sure you want to proceed?';
  @Input() confirmLabel = 'Confirm';
  @Input() danger = true;
  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();
}
