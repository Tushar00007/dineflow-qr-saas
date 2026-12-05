import { Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../../environments/environment';
import { Order, ServiceRequest } from '../models/types';

export type SocketConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

@Injectable({ providedIn: 'root' })
export class SocketService {
  private socket: Socket | null = null;
  private activeRoomJoiner: (() => void) | null = null;

  readonly connectionState = signal<SocketConnectionState>('disconnected');

  private orderCreatedSubject = new Subject<Order>();
  private orderUpdatedSubject = new Subject<Order>();
  private serviceRequestCreatedSubject = new Subject<ServiceRequest>();
  private serviceRequestUpdatedSubject = new Subject<ServiceRequest>();
  private tableUpdatedSubject = new Subject<{ tableId: number; status?: string }>();

  readonly orderCreated$ = this.orderCreatedSubject.asObservable();
  readonly orderUpdated$ = this.orderUpdatedSubject.asObservable();
  readonly serviceRequestCreated$ = this.serviceRequestCreatedSubject.asObservable();
  readonly serviceRequestUpdated$ = this.serviceRequestUpdatedSubject.asObservable();
  readonly tableUpdated$ = this.tableUpdatedSubject.asObservable();

  connectStaff(token: string): void {
    this.disconnect();
    this.connectionState.set('connecting');
    this.socket = io(environment.socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000
    });
    this.wireListeners();
  }

  connectCustomer(restaurantSlug: string, tableToken: string, orderNumbers: string[] = []): void {
    this.disconnect();
    this.connectionState.set('connecting');
    this.socket = io(environment.socketUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000
    });

    this.activeRoomJoiner = () => {
      this.socket?.emit('join:table', { restaurantSlug, tableToken });
      for (const orderNumber of orderNumbers) {
        this.socket?.emit('join:order', { restaurantSlug, tableToken, orderNumber });
      }
    };

    this.wireListeners();
  }

  joinOrderRoom(restaurantSlug: string, tableToken: string, orderNumber: string): void {
    if (!this.socket) return;
    this.socket.emit('join:order', { restaurantSlug, tableToken, orderNumber });
  }

  private wireListeners(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      this.connectionState.set('connected');
      if (this.activeRoomJoiner) {
        this.activeRoomJoiner();
      }
    });

    this.socket.io.on('reconnect_attempt', () => {
      this.connectionState.set('reconnecting');
    });

    this.socket.on('disconnect', () => {
      this.connectionState.set('disconnected');
    });

    this.socket.on('order:created', (order: Order) => this.orderCreatedSubject.next(order));
    this.socket.on('order:updated', (order: Order) => this.orderUpdatedSubject.next(order));
    this.socket.on('service_request:created', (req: ServiceRequest) => this.serviceRequestCreatedSubject.next(req));
    this.socket.on('service_request:updated', (req: ServiceRequest) => this.serviceRequestUpdatedSubject.next(req));
    this.socket.on('table:updated', (payload: { tableId: number; status?: string }) => this.tableUpdatedSubject.next(payload));
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.activeRoomJoiner = null;
    this.connectionState.set('disconnected');
  }
}
