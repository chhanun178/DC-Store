import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AccessTokenPayload } from '../auth/auth.types.js';
import { RequireActiveVendor, Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AuthRateLimitGuard } from '../auth/guards/rate-limit.guard.js';
import {
  CancelOrderDto,
  CreateCheckoutDto,
  OrdersQueryDto,
  UpdateOrderStatusDto,
} from './orders.dto.js';
import { OrdersService } from './orders.service.js';

type AuthedRequest = Request & { user: AccessTokenPayload };

@Controller('api/v1/customer')
@UseGuards(JwtAuthGuard, RolesGuard, AuthRateLimitGuard)
@Roles('CUSTOMER')
export class CustomerOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post('checkout')
  checkout(@Req() req: AuthedRequest, @Body() body: CreateCheckoutDto) {
    return this.orders.checkout(req.user.sub, body);
  }

  @Get('orders')
  @Header('Cache-Control', 'no-store')
  listOrders(@Req() req: AuthedRequest, @Query() query: OrdersQueryDto) {
    return this.orders.listCustomerOrders(req.user.sub, query.status, query.page);
  }

  @Get('orders/:id')
  @Header('Cache-Control', 'no-store')
  getOrder(@Req() req: AuthedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.getCustomerOrder(req.user.sub, id);
  }

  @Post('orders/:id/cancel')
  @HttpCode(200)
  cancelOrder(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CancelOrderDto,
  ) {
    return this.orders.cancelCustomerOrder(req.user.sub, id, body);
  }
}

@Controller('api/v1/vendor/orders')
@UseGuards(JwtAuthGuard, RolesGuard, AuthRateLimitGuard)
@Roles('VENDOR')
@RequireActiveVendor()
export class VendorOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  listOrders(@Req() req: AuthedRequest, @Query() query: OrdersQueryDto) {
    return this.orders.listVendorOrders(req.user.sub, query.status);
  }

  @Patch(':id/status')
  updateStatus(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateOrderStatusDto,
  ) {
    return this.orders.updateVendorOrderStatus(req.user.sub, id, body);
  }
}
