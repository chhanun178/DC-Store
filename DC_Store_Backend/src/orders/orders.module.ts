import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CartModule } from '../cart/cart.module.js';
import { ProductsModule } from '../products/products.module.js';
import {
  CustomerOrdersController,
  VendorOrdersController,
} from './orders.controller.js';
import { OrdersGateway } from './orders.gateway.js';
import { OrdersRealtime } from './orders.realtime.js';
import { OrdersRepository } from './orders.repository.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [AuthModule, CartModule, ProductsModule],
  controllers: [CustomerOrdersController, VendorOrdersController],
  providers: [OrdersRepository, OrdersRealtime, OrdersGateway, OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
