import { randomBytes } from "node:crypto";

import { Prisma } from "@prisma/client";
import type {
  ActorType,
  Order as OrderRow,
  OrderStatus as DbOrderStatus,
  PaymentStatus as DbPaymentStatus,
} from "@prisma/client";

import type { Db } from "@/lib/db/menu-repo";
import { fromAgorot, toAgorot } from "@/lib/money";
import {
  enqueueOrderNotifications,
  type NotificationTemplate,
} from "@/lib/notifications/enqueue";
import { checkTransition, paymentAfterCancel } from "@/lib/orders/status";
import type {
  CartLine,
  CartTotals,
  DeliveryAddress,
  Order,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
  PublicOrder,
} from "@/lib/types";

export const REFERENCE_PREFIX = "TS-";

export function referenceOf(number: number): string {
  return `${REFERENCE_PREFIX}${number}`;
}

/** Accepts "TS-1043", "ts1043" or "1043". */
export function parseReference(value: string): number | null {
  const digits = value.trim().toUpperCase().replace(/^TS-?/, "");
  return /^\d{1,9}$/.test(digits) ? Number(digits) : null;
}

export function newPublicToken(): string {
  return randomBytes(24).toString("base64url");
}

export function toOrder(row: OrderRow): Order {
  return {
    id: row.id,
    number: row.number,
    reference: referenceOf(row.number),
    createdAt: row.createdAt.toISOString(),
    status: row.status,
    paymentStatus: row.paymentStatus,
    paymentMethod: row.paymentMethod === "ONLINE" ? "online" : "cash",
    customerName: row.customerName,
    phone: row.customerPhone,
    email: row.customerEmail,
    orderType: row.orderType === "DELIVERY" ? "delivery" : "pickup",
    address:
      row.orderType === "DELIVERY" && row.deliveryCity
        ? {
            city: row.deliveryCity,
            street: row.deliveryStreet ?? "",
            houseNumber: row.deliveryHouseNumber ?? "",
            apartment: row.deliveryApartment,
            courierNote: row.courierNote,
          }
        : null,
    note: row.note,
    lines: (row.lines as unknown as CartLine[]) ?? [],
    totals: {
      subtotal: fromAgorot(row.subtotalAgorot),
      discount: fromAgorot(row.discountAgorot),
      deliveryFee: fromAgorot(row.deliveryFeeAgorot),
      total: fromAgorot(row.totalAgorot),
      itemCount: row.itemCount,
    },
    promotionTitle: row.promotionTitle,
    estimatedReadyAt: row.estimatedReadyAt?.toISOString() ?? null,
    cancelReason: row.cancelReason,
  };
}

export function toPublicOrder(order: Order): PublicOrder {
  return {
    reference: order.reference,
    createdAt: order.createdAt,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    customerName: order.customerName,
    phone: order.phone,
    orderType: order.orderType,
    address: order.address,
    note: order.note,
    lines: order.lines,
    totals: order.totals,
    estimatedReadyAt: order.estimatedReadyAt,
  };
}

export type NewOrderInput = {
  idempotencyKey: string;
  customerName: string;
  phone: string;
  email: string | null;
  orderType: OrderType;
  address: DeliveryAddress | null;
  note: string | null;
  lines: CartLine[];
  totals: CartTotals;
  paymentMethod: PaymentMethod;
  promotionTitle: string | null;
  prepTimeMinutes: number | null;
};

function isUniqueViolation(error: unknown, field: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002" &&
    JSON.stringify(error.meta?.target ?? "").includes(field)
  );
}

/**
 * Inserts the order, its line snapshot, its first event and — for orders that
 * don't wait on an online payment — its notifications, all in one
 * transaction. A repeated idempotency key returns the stored order instead.
 */
export async function insertOrder(
  db: Prisma.TransactionClient | import("@prisma/client").PrismaClient,
  input: NewOrderInput,
): Promise<{ order: Order; publicToken: string; created: boolean }> {
  const existing = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) return { order: toOrder(existing), publicToken: existing.publicToken, created: false };

  const online = input.paymentMethod === "online";
  const status: DbOrderStatus = online ? "PENDING_PAYMENT" : "PENDING_CONFIRMATION";
  const paymentStatus: DbPaymentStatus = online ? "PENDING" : "UNPAID";
  const publicToken = newPublicToken();

  const run = async (tx: Prisma.TransactionClient) => {
    const row = await tx.order.create({
      data: {
        publicToken,
        idempotencyKey: input.idempotencyKey,
        status,
        paymentStatus,
        paymentMethod: online ? "ONLINE" : "CASH",
        orderType: input.orderType === "delivery" ? "DELIVERY" : "PICKUP",
        customerName: input.customerName,
        customerPhone: input.phone,
        customerEmail: input.email,
        deliveryCity: input.address?.city ?? null,
        deliveryStreet: input.address?.street ?? null,
        deliveryHouseNumber: input.address?.houseNumber ?? null,
        deliveryApartment: input.address?.apartment ?? null,
        courierNote: input.address?.courierNote ?? null,
        note: input.note,
        subtotalAgorot: toAgorot(input.totals.subtotal),
        discountAgorot: toAgorot(input.totals.discount),
        deliveryFeeAgorot: toAgorot(input.totals.deliveryFee),
        totalAgorot: toAgorot(input.totals.total),
        itemCount: input.totals.itemCount,
        promotionTitle: input.promotionTitle,
        lines: input.lines as unknown as Prisma.InputJsonValue,
        estimatedReadyAt: input.prepTimeMinutes
          ? new Date(Date.now() + input.prepTimeMinutes * 60_000)
          : null,
        events: {
          create: {
            type: "CREATED",
            toValue: status,
            actorType: "CUSTOMER",
          },
        },
      },
    });

    for (const [position, line] of input.lines.entries()) {
      await tx.orderItem.create({
        data: {
          orderId: row.id,
          position,
          dishId: line.dishId,
          dishName: line.dishName,
          variantId: line.variantId,
          variantLabel: line.variantLabel,
          unitPriceAgorot: toAgorot(line.unitPrice),
          quantity: line.quantity,
          lineTotalAgorot: toAgorot(line.unitPrice) * line.quantity,
          mealId: line.meal?.id ?? null,
          mealName: line.meal?.name ?? null,
          note: line.note,
          options: {
            create: [
              ...line.options.map((option) => ({
                kind: "ADDITION" as const,
                groupName: option.groupName,
                label: option.label,
                quantity: option.quantity,
                chargeAgorot: toAgorot(option.charge),
              })),
              ...line.removals.map((removal) => ({
                kind: "REMOVAL" as const,
                groupName: "",
                label: removal.label,
                quantity: 1,
                chargeAgorot: 0,
              })),
              ...(line.meal?.options ?? []).map((option) => ({
                kind: "MEAL_PART" as const,
                groupName: option.groupName,
                label: option.label,
                quantity: option.quantity,
                chargeAgorot: toAgorot(option.charge),
              })),
            ],
          },
        },
      });
    }

    if (!online) {
      await enqueueOrderNotifications(tx, row, "NEW_ORDER");
      await enqueueOrderNotifications(tx, row, "ORDER_RECEIVED");
    }
    return row;
  };

  try {
    const row =
      "$transaction" in db
        ? await db.$transaction(run, { timeout: 15_000 })
        : await run(db as Prisma.TransactionClient);
    return { order: toOrder(row), publicToken, created: true };
  } catch (error) {
    // Two identical submits raced: the loser returns the winner's order.
    if (isUniqueViolation(error, "idempotencyKey")) {
      const winner = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (winner) return { order: toOrder(winner), publicToken: winner.publicToken, created: false };
    }
    throw error;
  }
}

export async function findOrderByToken(db: Db, token: string): Promise<{ order: Order; id: string } | null> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const row = await db.order.findUnique({ where: { publicToken: token } });
  return row ? { order: toOrder(row), id: row.id } : null;
}

export async function getOrderRow(db: Db, id: string) {
  return db.order.findUnique({ where: { id } });
}

/* ---------------------------------------------------------- Listing --- */

export type OrderFilter = {
  query?: string;
  status?: OrderStatus | "active" | "all";
  paymentStatus?: PaymentStatus;
  orderType?: OrderType;
  from?: Date;
  to?: Date;
  notificationsFailed?: boolean;
  page?: number;
  pageSize?: number;
};

export async function listOrders(db: Db, filter: OrderFilter) {
  const pageSize = Math.min(Math.max(filter.pageSize ?? 20, 1), 100);
  const page = Math.max(filter.page ?? 1, 1);
  const where: Prisma.OrderWhereInput = {};

  if (filter.status === "active") {
    where.status = { in: ["PENDING_CONFIRMATION", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY"] };
  } else if (filter.status && filter.status !== "all") {
    where.status = filter.status;
  }
  if (filter.paymentStatus) where.paymentStatus = filter.paymentStatus;
  if (filter.orderType) where.orderType = filter.orderType === "delivery" ? "DELIVERY" : "PICKUP";
  if (filter.from || filter.to) where.createdAt = { gte: filter.from, lt: filter.to };
  if (filter.notificationsFailed) where.notifications = { some: { status: "FAILED" } };

  const query = filter.query?.trim();
  if (query) {
    const number = parseReference(query);
    const digits = query.replace(/\D/g, "");
    where.OR = [
      ...(number !== null ? [{ number }] : []),
      { customerName: { contains: query, mode: "insensitive" } },
      ...(digits.length >= 4 ? [{ customerPhone: { contains: digits } }] : []),
    ];
  }

  const [rows, total] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        notifications: {
          select: { id: true, channel: true, audience: true, status: true, template: true, lastError: true, attempts: true },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    db.order.count({ where }),
  ]);

  return {
    orders: rows.map((row) => ({ ...toOrder(row), notifications: row.notifications })),
    total,
    page,
    pageSize,
    pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getOrderDetail(db: Db, id: string) {
  const row = await db.order.findUnique({
    where: { id },
    include: {
      events: { orderBy: { createdAt: "asc" } },
      payments: { orderBy: { createdAt: "asc" } },
      notifications: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!row) return null;
  return {
    order: toOrder(row),
    events: row.events,
    payments: row.payments,
    notifications: row.notifications,
  };
}

/* ------------------------------------------------------- Transitions --- */

export type Actor = { type: ActorType; id?: string | null; label?: string | null };

export class OrderConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderConflictError";
  }
}

const STATUS_NOTICE: Partial<Record<OrderStatus, NotificationTemplate>> = {
  READY: "ORDER_READY",
  CANCELLED: "ORDER_CANCELLED",
};

/**
 * Moves an order to `to` if the business rules allow it. The update is
 * conditional on the status we read, so two staff members clicking at once
 * can't both win.
 */
export async function transitionOrder(
  db: import("@prisma/client").PrismaClient,
  input: { orderId: string; to: OrderStatus; reason: string | null; actor: Actor },
): Promise<Order> {
  return db.$transaction(async (tx) => {
    const row = await tx.order.findUnique({ where: { id: input.orderId } });
    if (!row) throw new OrderConflictError("ההזמנה לא נמצאה");
    const current = toOrder(row);

    const check = checkTransition(current, input.to, input.reason);
    if (!check.ok) throw new OrderConflictError(check.error);

    const now = new Date();
    const data: Prisma.OrderUpdateManyMutationInput = { status: input.to };
    if (input.to === "CONFIRMED") data.confirmedAt = now;
    if (input.to === "COMPLETED") data.completedAt = now;
    let nextPayment: PaymentStatus | null = null;
    if (input.to === "CANCELLED") {
      data.cancelledAt = now;
      data.cancelReason = input.reason?.trim().slice(0, 300) ?? null;
      nextPayment = paymentAfterCancel(current.paymentStatus);
      if (nextPayment !== current.paymentStatus) data.paymentStatus = nextPayment;
    }

    const updated = await tx.order.updateMany({
      where: { id: row.id, status: row.status },
      data,
    });
    if (updated.count !== 1) {
      throw new OrderConflictError("ההזמנה עודכנה במקביל. יש לרענן ולנסות שוב.");
    }

    await tx.orderEvent.create({
      data: {
        orderId: row.id,
        type: "STATUS_CHANGED",
        fromValue: row.status,
        toValue: input.to,
        actorType: input.actor.type,
        actorId: input.actor.id ?? null,
        actorLabel: input.actor.label ?? null,
        reason: input.reason?.trim() || null,
      },
    });
    if (nextPayment && nextPayment !== current.paymentStatus) {
      await tx.orderEvent.create({
        data: {
          orderId: row.id,
          type: "PAYMENT_STATUS_CHANGED",
          fromValue: current.paymentStatus,
          toValue: nextPayment,
          actorType: input.actor.type,
          actorId: input.actor.id ?? null,
          actorLabel: input.actor.label ?? null,
          reason: "ביטול הזמנה",
        },
      });
    }

    const template = STATUS_NOTICE[input.to];
    // A guest who never finished paying didn't get a confirmation, so no cancellation notice either.
    if (template && row.status !== "PENDING_PAYMENT") {
      await enqueueOrderNotifications(tx, row, template);
    }

    return toOrder({ ...row, ...(data as Partial<OrderRow>), status: input.to });
  });
}

/** Records a manual payment change (cash collected, refund done at the till). */
export async function setPaymentStatus(
  db: import("@prisma/client").PrismaClient,
  input: { orderId: string; from: PaymentStatus; to: PaymentStatus; actor: Actor; reason: string | null },
): Promise<void> {
  await db.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: input.orderId, paymentStatus: input.from },
      data: { paymentStatus: input.to },
    });
    if (updated.count !== 1) throw new OrderConflictError("מצב התשלום השתנה במקביל. יש לרענן.");
    await tx.orderEvent.create({
      data: {
        orderId: input.orderId,
        type: "PAYMENT_STATUS_CHANGED",
        fromValue: input.from,
        toValue: input.to,
        actorType: input.actor.type,
        actorId: input.actor.id ?? null,
        actorLabel: input.actor.label ?? null,
        reason: input.reason,
      },
    });
    if (input.to === "REFUNDED") {
      const row = await tx.order.findUniqueOrThrow({ where: { id: input.orderId } });
      await enqueueOrderNotifications(tx, row, "ORDER_REFUNDED");
    }
  });
}
