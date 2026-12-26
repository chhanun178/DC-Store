import { Injectable, Logger } from '@nestjs/common';
import type { Namespace } from 'socket.io';
import type { OrderNotificationRealtimePayload } from '../messages/messages.realtime.js';
import type { OrderStatus } from './orders.types.js';

export const orderUserRoom = (userId: string) => `order-user:${userId}`;

export interface OrderRealtimePayload {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  updatedAt: string;
}

export interface OrdersServerToClientEvents {
  'order:created': (payload: OrderRealtimePayload) => void;
  'order:status': (payload: OrderRealtimePayload) => void;
  'order:notification': (payload: OrderNotificationRealtimePayload) => void;
}

/**
 * Best-effort Socket.IO broadcaster on `/orders` so customer & vendor order pages
 * reflect creation, status updates, and notifications immediately without polling delay.
 */
@Injectable()
export class OrdersRealtime {
  private readonly logger = new Logger(OrdersRealtime.name);
  private server: Namespace<Record<string, never>, OrdersServerToClientEvents> | null = null;

  attach(server: Namespace<Record<string, never>, OrdersServerToClientEvents>): void {
    this.server = server;
  }

  orderCreated(customerId: string, vendorId: string, payload: OrderRealtimePayload): void {
    this.emitToUser(customerId, 'order:created', payload);
    this.emitToUser(vendorId, 'order:created', payload);
  }

  orderStatusChanged(customerId: string, vendorId: string, payload: OrderRealtimePayload): void {
    this.emitToUser(customerId, 'order:status', payload);
    this.emitToUser(vendorId, 'order:status', payload);
  }

  orderNotification(recipientId: string, payload: OrderNotificationRealtimePayload): void {
    this.emitToUser(recipientId, 'order:notification', payload);
  }

  private emitToUser<E extends keyof OrdersServerToClientEvents>(
    userId: string,
    event: E,
    ...args: Parameters<OrdersServerToClientEvents[E]>
  ): void {
    if (!this.server) return;
    try {
      this.server.to(orderUserRoom(userId)).emit(event, ...args);
    } catch (error) {
      this.logger.warn(`Failed to emit ${String(event)}: ${String(error)}`);
    }
  }
}
