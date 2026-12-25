import {
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  type OnGatewayInit,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import { verifyAccessToken } from '../auth/access-token.js';
import { allowedOrigins } from '../security/security.config.js';
import {
  OrdersRealtime,
  type OrdersServerToClientEvents,
  orderUserRoom,
} from './orders.realtime.js';

type VerifiedSocketUser = ReturnType<typeof verifyAccessToken> & { exp?: number };

interface OrderSocketData {
  user: VerifiedSocketUser;
  expiryTimer?: ReturnType<typeof setTimeout>;
}

type OrderSocket = Socket<
  Record<string, never>,
  OrdersServerToClientEvents,
  Record<string, never>,
  OrderSocketData
>;

const isAllowedOrigin = (origin: string | undefined) =>
  !origin || allowedOrigins().includes(origin.replace(/\/+$/, ''));

/**
 * Authenticated Socket.IO channel at `/orders` pushing live order creation & status events
 * strictly into each user's private room.
 */
@WebSocketGateway({
  namespace: '/orders',
  cors: {
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) =>
      callback(null, isAllowedOrigin(origin)),
    credentials: true,
  },
  maxHttpBufferSize: 2_048,
})
export class OrdersGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  constructor(private readonly realtime: OrdersRealtime) {}

  afterInit(namespace: Namespace<Record<string, never>, OrdersServerToClientEvents>): void {
    this.realtime.attach(namespace);

    namespace.use((socket, next) => {
      if (!isAllowedOrigin(socket.handshake.headers.origin)) {
        return next(new Error('origin_not_allowed'));
      }
      try {
        const user = verifyAccessToken((socket.handshake.auth as { token?: unknown })?.token);
        if (user.role !== 'CUSTOMER' && !(user.role === 'VENDOR' && user.vendorStatus === 'ACTIVE')) {
          return next(new Error('forbidden'));
        }
        (socket.data as OrderSocketData).user = user;
        return next();
      } catch {
        return next(new Error('unauthorized'));
      }
    });
  }

  async handleConnection(client: OrderSocket): Promise<void> {
    const data = client.data as OrderSocketData;
    await client.join(orderUserRoom(data.user.sub));
    if (data.user.exp) {
      const ms = Math.max(0, data.user.exp * 1000 - Date.now());
      data.expiryTimer = setTimeout(() => client.disconnect(true), ms);
      data.expiryTimer.unref?.();
    }
  }

  handleDisconnect(client: OrderSocket): void {
    const data = client.data as OrderSocketData;
    if (data.expiryTimer) {
      clearTimeout(data.expiryTimer);
      data.expiryTimer = undefined;
    }
  }
}
