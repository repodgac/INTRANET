import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { AuthSession, AdminUser } from '../models';
import { ApiClientService } from './api-client.service';

@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiClientService);
  private readonly userState = signal<AdminUser | null>(null);
  private readonly accessDeniedState = signal(false);

  readonly session = computed(() => (this.userState() ? { user: this.userState()! } : null));
  readonly isAuthenticated = computed(() => this.userState() !== null);
  readonly currentUser = computed(() => this.userState());
  readonly isSuperAdmin = computed(() => this.userState()?.role === 'super_admin');
  readonly administrativeAccessDenied = this.accessDeniedState.asReadonly();

  async login(username: string, password: string) {
    const session = await firstValueFrom(
      this.http.post<AuthSession>(this.api.endpoint('/auth/login'), { username, password })
    );

    this.userState.set(session.user);
    return session;
  }

  denyAdministrativeAccess() {
    this.userState.set(null);
    this.accessDeniedState.set(true);
  }

  async verifySession() {
    try {
      const response = await firstValueFrom(
        this.http.get<{ user: AdminUser }>(this.api.endpoint('/auth/me'))
      );

      this.userState.set(response.user);
      return response.user;
    } catch {
      this.clearSession();
      return null;
    }
  }

  async logout() {
    this.clearSession();
    await firstValueFrom(this.http.post<void>(this.api.endpoint('/auth/logout'), {}));
  }

  async changePassword(newPassword: string) {
    const headers = this.authHeaders();

    if (!headers) {
      throw new Error('Sesión no disponible.');
    }

    try {
      const response = await firstValueFrom(
        this.http.post<{ user: AdminUser }>(
          this.api.endpoint('/auth/change-password'),
          { newPassword },
          { headers }
        )
      );

      this.userState.set(response.user);

      return response.user;
    } catch (error) {
      const message =
        typeof error === 'object' &&
        error !== null &&
        'error' in error &&
        typeof (error as { error?: { message?: string } }).error?.message === 'string'
          ? (error as { error: { message: string } }).error.message
          : 'No fue posible actualizar la contraseña.';

      throw new Error(message);
    }
  }

  authHeaders() {
    return this.userState() ? new HttpHeaders() : undefined;
  }

  private clearSession() {
    this.userState.set(null);
  }
}
