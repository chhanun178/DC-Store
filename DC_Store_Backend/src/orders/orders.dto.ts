import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { FULFILLMENTS, type Fulfillment } from '../cart/cart.config.js';
import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  VENDOR_UPDATABLE_STATUSES,
  type OrderStatus,
  type PaymentMethod,
  type VendorUpdatableStatus,
} from './orders.types.js';

// Printable text without null bytes or control characters.
// oxlint-disable-next-line no-control-regex
const SAFE_TEXT = /^[^\x00-\x1F\x7F]*$/;
const PHONE_TEXT = /^[+\d()\s-]{6,24}$/;
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class DeliveryAddressDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @Matches(SAFE_TEXT, { message: 'Full name contains invalid characters.' })
  fullName!: string;

  @Transform(trim)
  @IsString()
  @Matches(PHONE_TEXT, { message: 'Enter a valid contact phone number.' })
  phone!: string;

  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(140)
  @Matches(SAFE_TEXT, { message: 'Street address contains invalid characters.' })
  line1!: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(140)
  @Matches(SAFE_TEXT, { message: 'Address line 2 contains invalid characters.' })
  line2?: string;

  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @Matches(SAFE_TEXT, { message: 'City contains invalid characters.' })
  city!: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Matches(SAFE_TEXT, { message: 'Region contains invalid characters.' })
  region?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(SAFE_TEXT, { message: 'Postal code contains invalid characters.' })
  postalCode?: string;
}

export class PickupDetailsDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @Matches(SAFE_TEXT, { message: 'Pickup contact name contains invalid characters.' })
  contactName!: string;

  @Transform(trim)
  @IsString()
  @Matches(PHONE_TEXT, { message: 'Enter a valid contact phone number.' })
  contactPhone!: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Matches(SAFE_TEXT, { message: 'Pickup window contains invalid characters.' })
  pickupWindow?: string;
}

export class CreateCheckoutDto {
  @IsIn(FULFILLMENTS)
  fulfillment!: Fulfillment;

  @IsIn(PAYMENT_METHODS)
  paymentMethod!: PaymentMethod;

  @ValidateIf((o: CreateCheckoutDto) => o.fulfillment === 'courier')
  @ValidateNested()
  @Type(() => DeliveryAddressDto)
  deliveryAddress?: DeliveryAddressDto;

  @ValidateIf((o: CreateCheckoutDto) => o.fulfillment === 'pickup')
  @ValidateNested()
  @Type(() => PickupDetailsDto)
  pickupDetails?: PickupDetailsDto;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(400)
  @Matches(SAFE_TEXT, { message: 'Delivery notes contain invalid characters.' })
  notes?: string;
}

export class OrdersQueryDto {
  @IsOptional()
  @IsIn(ORDER_STATUSES)
  status?: OrderStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  page = 1;
}

export class CancelOrderDto {
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(240)
  @Matches(SAFE_TEXT, { message: 'Cancellation reason contains invalid characters.' })
  reason?: string;
}

export class UpdateOrderStatusDto {
  @IsIn(VENDOR_UPDATABLE_STATUSES)
  status!: VendorUpdatableStatus;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(240)
  @Matches(SAFE_TEXT, { message: 'Status note contains invalid characters.' })
  note?: string;
}
