import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { ApiResponse, ApiService } from './api.service';
import { AuthUser, UserRole } from '../models/types';

const TOKEN_KEY = 'dineflow_jwt_token';
const USER_KEY = 'dineflow_auth_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private api = inject(ApiService);
  private router = inject(Router);

  readonly token = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  readonly currentUser = signal<AuthUser | null>(this.loadStoredUser());
  readonly isLoggedIn = computed(() => Boolean(this.token() && this.currentUser()));

  private loadStoredUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  }

  login(email: string, password: string): Observable<ApiResponse<{ token: string; user: AuthUser }>> {
    return this.api.post<{ token: string; user: AuthUser }>('/auth/login', { email, password }).pipe(
      tap((res) => {
        if (res.success && res.data) {
          this.setSession(res.data.token, res.data.user);
        }
      })
    );
  }

  refreshMe(): Observable<ApiResponse<{ user: AuthUser }>> {
    return this.api.get<{ user: AuthUser }>('/auth/me').pipe(
      tap((res) => {
        if (res.success && res.data?.user) {
          localStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
          this.currentUser.set(res.data.user);
        }
      })
    );
  }

  setSession(token: string, user: AuthUser): void {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this.token.set(token);
    this.currentUser.set(user);
  }

  logout(redirectToLogin = true): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.token.set(null);
    this.currentUser.set(null);
    if (redirectToLogin) {
      this.router.navigate(['/login']);
    }
  }

  hasRole(...roles: UserRole[]): boolean {
    const role = this.currentUser()?.role;
    return Boolean(role && roles.includes(role));
  }

  hasPermission(permission: string): boolean {
    const user = this.currentUser();
    if (!user) return false;
    if (user.role === 'super_admin') return true;
    return user.permissions?.includes(permission) ?? false;
  }

  getDefaultRoute(): string {
    const role = this.currentUser()?.role;
    if (role === 'super_admin') return '/super-admin';
    if (role === 'kitchen_staff') return '/kds';
    return '/admin/dashboard';
  }
}
