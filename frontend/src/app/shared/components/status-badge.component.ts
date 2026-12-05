import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  imports: [CommonModule],
  template: `<span class="badge" [class]="'badge-' + normalized">{{ label }}</span>`,
  styles: [`
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.02em;
      text-transform: capitalize;
      white-space: nowrap;
    }
    .badge-pending, .badge-new, .badge-order_pending, .badge-trial { background: #fef3c7; color: #92400e; }
    .badge-accepted, .badge-acknowledged, .badge-occupied { background: #dbeafe; color: #1e40af; }
    .badge-preparing, .badge-in_progress, .badge-past_due { background: #ede9fe; color: #5b21b6; }
    .badge-ready { background: #d1fae5; color: #065f46; }
    .badge-served, .badge-active, .badge-available, .badge-completed { background: #dcfce7; color: #166534; }
    .badge-cancelled, .badge-suspended, .badge-expired, .badge-service_required, .badge-inactive { background: #fee2e2; color: #991b1b; }
  `]
})
export class StatusBadgeComponent {
  @Input() status = '';

  get normalized(): string {
    return (this.status || '').toLowerCase().replace(/\s+/g, '_');
  }

  get label(): string {
    return (this.status || '').replace(/_/g, ' ');
  }
}
