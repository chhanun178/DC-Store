import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CartModule } from '../cart/cart.module.js';
import { MessagesModule } from '../messages/messages.module.js';
import { ProductsModule } from '../products/products.module.js';
import {
  CustomerOrdersController,
  UnifiedNotificationsController,
  VendorOrdersController,
  VendorPayoutsController,
  VendorSalesController,
} from './orders.controller.js';
import { OrdersGateway } from './orders.gateway.js';
import { OrdersRealtime } from './orders.realtime.js';
import { OrdersRepository } from './orders.repository.js';
import { OrdersService } from './orders.service.js';
import { SettlementsRepository } from './settlements.repository.js';

@Module({
  imports: [AuthModule, CartModule, ProductsModule, MessagesModule],
  controllers: [
    CustomerOrdersController,
    VendorOrdersController,
    VendorSalesController,
    VendorPayoutsController,
    UnifiedNotificationsController,
  ],
  providers: [
    OrdersRepository,
    SettlementsRepository,
    OrdersRealtime,
    OrdersGateway,
    OrdersService,
  ],
  exports: [OrdersService],
})
export class OrdersModule {}
