import { Routes } from '@angular/router';
import { authGuard, guestOnlyGuard, permissionGuard, roleGuard } from './core/guards/auth.guard';
import { LandingPageComponent } from './features/landing/landing-page.component';
import { LoginComponent } from './features/auth/login.component';
import { CustomerMenuComponent } from './features/customer/customer-menu.component';
import { AdminLayoutComponent } from './features/admin/admin-layout.component';
import { DashboardComponent } from './features/admin/dashboard.component';
import { LiveOrdersComponent } from './features/admin/live-orders.component';
import { ServiceRequestsComponent } from './features/admin/service-requests.component';
import { TablesQrComponent } from './features/admin/tables-qr.component';
import { CategoriesComponent } from './features/admin/categories.component';
import { FoodItemsComponent } from './features/admin/food-items.component';
import { OrderHistoryComponent } from './features/admin/order-history.component';
import { CustomersComponent } from './features/admin/customers.component';
import { StaffComponent } from './features/admin/staff.component';
import { ReportsComponent } from './features/admin/reports.component';
import { SettingsComponent } from './features/admin/settings.component';
import { ProfileComponent } from './features/admin/profile.component';
import { KdsBoardComponent } from './features/kds/kds-board.component';
import { SuperAdminComponent } from './features/super-admin/super-admin.component';

export const routes: Routes = [
  { path: '', component: LandingPageComponent },
  { path: 'login', component: LoginComponent, canActivate: [guestOnlyGuard] },

  // Customer QR Menu (Unauthenticated mobile-first QR flow)
  { path: 'menu/:restaurantSlug/:tableToken', component: CustomerMenuComponent },
  { path: 'menu/:restaurantSlug/:tableToken/track/:orderNumber', component: CustomerMenuComponent },

  // Kitchen Display System (Dedicated full-screen dark UI)
  {
    path: 'kds',
    component: KdsBoardComponent,
    canActivate: [authGuard, permissionGuard('kds:view')]
  },

  // SaaS Super Admin Portal
  {
    path: 'super-admin',
    component: SuperAdminComponent,
    canActivate: [authGuard, roleGuard('super_admin')]
  },

  // Restaurant Admin Workspace
  {
    path: 'admin',
    component: AdminLayoutComponent,
    canActivate: [authGuard, roleGuard('restaurant_owner', 'restaurant_manager', 'waiter')],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent, canActivate: [permissionGuard('dashboard:view')] },
      { path: 'orders', component: LiveOrdersComponent, canActivate: [permissionGuard('orders:read')] },
      { path: 'service-requests', component: ServiceRequestsComponent, canActivate: [permissionGuard('service_requests:view')] },
      { path: 'tables', component: TablesQrComponent, canActivate: [permissionGuard('tables:manage')], data: { qrMode: false } },
      { path: 'qr-codes', component: TablesQrComponent, canActivate: [permissionGuard('tables:manage')], data: { qrMode: true } },
      { path: 'categories', component: CategoriesComponent, canActivate: [permissionGuard('menu:manage')] },
      { path: 'food-items', component: FoodItemsComponent, canActivate: [permissionGuard('menu:manage')] },
      { path: 'order-history', component: OrderHistoryComponent, canActivate: [permissionGuard('orders:read')] },
      { path: 'customers', component: CustomersComponent, canActivate: [permissionGuard('customers:view')] },
      { path: 'staff', component: StaffComponent, canActivate: [permissionGuard('staff:manage')] },
      { path: 'reports', component: ReportsComponent, canActivate: [permissionGuard('reports:view')] },
      { path: 'settings', component: SettingsComponent, canActivate: [permissionGuard('settings:manage')] },
      { path: 'profile', component: ProfileComponent }
    ]
  },

  { path: '**', redirectTo: '' }
];
