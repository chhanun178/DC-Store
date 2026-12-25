import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { errorBody } from '../shopping/shopping-product.js';
import type {
  CancelOrderDto,
  CreateCheckoutDto,
  UpdateOrderStatusDto,
} from './orders.dto.js';
import { OrdersRealtime } from './orders.realtime.js';
import { OrdersRepository } from './orders.repository.js';
import {
  allowedPaymentMethodsForFulfillment,
  type CheckoutResponseView,
  type CustomerOrderDetailView,
  type OrderStatus,
} from './orders.types.js';

@Injectable()
export class OrdersService {
  constructor(
    private readonly ordersRepo: OrdersRepository,
    private readonly realtime: OrdersRealtime,
  ) {}

  async checkout(customerId: string, dto: CreateCheckoutDto): Promise<CheckoutResponseView> {
    const allowedMethods = allowedPaymentMethodsForFulfillment(dto.fulfillment);
    if (!allowedMethods.includes(dto.paymentMethod)) {
      throw new BadRequestException(
        errorBody(
          400,
          'Bad Request',
          'INVALID_PAYMENT_METHOD',
          dto.fulfillment === 'pickup'
            ? 'Store pickup orders accept card or pay on pickup.'
            : 'Courier delivery orders accept card or cash on delivery.',
        ),
      );
    }

    if (dto.fulfillment === 'courier' && !dto.deliveryAddress) {
      throw new BadRequestException(
        errorBody(
          400,
          'Bad Request',
          'DELIVERY_ADDRESS_REQUIRED',
          'Delivery address details are required for courier orders.',
        ),
      );
    }

    if (dto.fulfillment === 'pickup' && !dto.pickupDetails) {
      throw new BadRequestException(
        errorBody(
          400,
          'Bad Request',
          'PICKUP_DETAILS_REQUIRED',
          'Pickup contact details are required for store counter pickup orders.',
        ),
      );
    }

    const { response, createdRecords } = await this.ordersRepo.createCheckoutOrders({
      customerId,
      fulfillment: dto.fulfillment,
      paymentMethod: dto.paymentMethod,
      deliveryAddress: dto.fulfillment === 'courier' ? dto.deliveryAddress ?? null : null,
      pickupDetails: dto.fulfillment === 'pickup' ? dto.pickupDetails ?? null : null,
      notes: dto.notes ?? '',
    });

    for (const record of createdRecords) {
      this.realtime.orderCreated(customerId, record.vendorId, {
        orderId: record.order.id,
        orderNumber: record.order.orderNumber,
        status: record.order.status,
        updatedAt: record.order.updatedAt,
      });
    }

    return response;
  }

  async listCustomerOrders(
    customerId: string,
    status?: OrderStatus,
    page = 1,
  ): Promise<{ orders: unknown[]; hasMore: boolean }> {
    return this.ordersRepo.listCustomerOrders(customerId, status, page);
  }

  async getCustomerOrder(customerId: string, orderId: string): Promise<unknown> {
    const result = await this.ordersRepo.getCustomerOrderOrLegacy(customerId, orderId);
    if (!result) {
      throw new NotFoundException(
        errorBody(404, 'Not Found', 'ORDER_NOT_FOUND', 'Order not found.'),
      );
    }
    return result.kind === 'legacy'
      ? result.legacy
      : {
          ...result.order,
          items: result.order.items.map((item) => ({
            ...item,
            name: item.productName,
          })),
          order: result.order,
        };
  }

  async cancelCustomerOrder(
    customerId: string,
    orderId: string,
    dto: CancelOrderDto,
  ): Promise<{ order: CustomerOrderDetailView }> {
    const result = await this.ordersRepo.cancelCustomerOrder(customerId, orderId, dto.reason);
    if (!result) {
      throw new NotFoundException(
        errorBody(404, 'Not Found', 'ORDER_NOT_FOUND', 'Order not found.'),
      );
    }

    this.realtime.orderStatusChanged(customerId, result.vendorId, {
      orderId: result.order.id,
      orderNumber: result.order.orderNumber,
      status: result.order.status,
      updatedAt: result.order.updatedAt,
    });

    return { order: result.order };
  }

  async listVendorOrders(
    vendorId: string,
    status?: OrderStatus,
  ): Promise<{ orders: CustomerOrderDetailView[] }> {
    const orders = await this.ordersRepo.listVendorOrders(vendorId, status);
    return { orders };
  }

  async updateVendorOrderStatus(
    vendorId: string,
    orderId: string,
    dto: UpdateOrderStatusDto,
  ): Promise<{ order: CustomerOrderDetailView }> {
    const result = await this.ordersRepo.updateVendorOrderStatus(
      vendorId,
      orderId,
      dto.status,
      dto.note,
    );
    if (!result) {
      throw new NotFoundException(
        errorBody(404, 'Not Found', 'ORDER_NOT_FOUND', 'Order not found.'),
      );
    }

    this.realtime.orderStatusChanged(result.customerId, vendorId, {
      orderId: result.order.id,
      orderNumber: result.order.orderNumber,
      status: result.order.status,
      updatedAt: result.order.updatedAt,
    });

    return { order: result.order };
  }
}
