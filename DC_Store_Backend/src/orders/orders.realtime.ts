import { Injectable, Logger } from '@nestjs/common';
import type { Namespace } from 'socket.io';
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
}

/**
 * Best-effort Socket.IO broadcaster on `/orders` so customer order history & detail
 * pages reflect status updates immediately without polling delay.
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

  private emitToUser(
    userId: string,
    event: keyof OrdersServerToClientEvents,
    payload: OrderRealtimePayload,
  ): void {
    if (!this.server) return;
    try {
      this.server.to(orderUserRoom(userId)).emit(event, payload);
    } catch (error) {
      this.logger.warn(`Failed to emit ${String(event)}: ${String(error)}`);
    }
  }
}
