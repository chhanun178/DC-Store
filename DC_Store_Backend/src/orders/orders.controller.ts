import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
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
import { AuthRateLimitGuard, RateLimit } from '../auth/guards/rate-limit.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import {
  AddVendorOrderNoteDto,
  CancelOrderDto,
  CreateCheckoutDto,
  NotificationsQueryDto,
  OrdersQueryDto,
  RequestPayoutDto,
  SalesQueryDto,
  UpdateOrderStatusDto,
  UpdatePayoutSettingsDto,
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
  @Header('Cache-Control', 'no-store')
  listOrders(@Req() req: AuthedRequest, @Query() query: OrdersQueryDto) {
    return this.orders.listVendorOrders(req.user.sub, query.status);
  }

  @Patch(':id/status')
  @Header('Cache-Control', 'no-store')
  updateStatus(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateOrderStatusDto,
  ) {
    return this.orders.updateVendorOrderStatus(req.user.sub, id, body);
  }

  @Post(':id/notes')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @RateLimit(60, 60)
  addNote(
    @Req() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AddVendorOrderNoteDto,
  ) {
    return this.orders.addVendorOrderNote(req.user.sub, id, body);
  }
}

@Controller('api/v1/vendor/sales')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('VENDOR')
@RequireActiveVendor()
export class VendorSalesController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  getSales(@Req() req: AuthedRequest, @Query() query: SalesQueryDto) {
    return this.orders.getVendorSales(req.user.sub, query.period ?? '30d');
  }
}

@Controller('api/v1/vendor/payouts')
@UseGuards(JwtAuthGuard, RolesGuard, AuthRateLimitGuard)
@Roles('VENDOR')
@RequireActiveVendor()
export class VendorPayoutsController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  getPayouts(@Req() req: AuthedRequest) {
    return this.orders.getVendorPayouts(req.user.sub);
  }

  @Patch('settings')
  @Header('Cache-Control', 'no-store')
  @RateLimit(30, 60)
  updateSettings(@Req() req: AuthedRequest, @Body() dto: UpdatePayoutSettingsDto) {
    return this.orders.updateVendorPayoutSettings(req.user.sub, dto);
  }

  @Post('disburse')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @RateLimit(20, 60)
  disburse(@Req() req: AuthedRequest, @Body() dto: RequestPayoutDto) {
    return this.orders.requestVendorPayout(req.user.sub, dto);
  }
}

@Controller('api/v1/notifications')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('CUSTOMER', 'VENDOR')
export class UnifiedNotificationsController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Req() req: AuthedRequest, @Query() query: NotificationsQueryDto) {
    return this.orders.listCombinedNotifications(req.user, query);
  }

  @Get('unread-count')
  @Header('Cache-Control', 'no-store')
  unreadCount(@Req() req: AuthedRequest) {
    return this.orders.unreadNotificationsSummary(req.user);
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  readAll(@Req() req: AuthedRequest) {
    return this.orders.markAllNotificationsRead(req.user);
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  read(@Req() req: AuthedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.markNotificationRead(req.user, id);
  }
}
