export type AuthUserRole = 'admin' | 'staff' | 'client';

export interface AuthToken {
    access_token: string;
    refresh_token: string;
    token_type: string;
    expires_in: number;
}

export interface AuthUser {
    id: string;
    role: AuthUserRole;
    email: string;
    first_name: string | null;
    last_name: string | null;
    phone: string | null;
    company_name: string | null;
}

export interface LoginCredentials {
    email: string;
    password: string;
}

export interface ApiError {
    code: string;
    message: string;
    details?: unknown;
}

export interface NavItem {
    label: string;
    href: string;
    icon: string;
    badge?: unknown;
    subItems?: NavItem[];
    permission?: string | string[];
    description?: string;
}

export interface NavGroup {
    label: string;
    items: NavItem[];
}

export interface AppNotification {
    id: string;
    title: string;
    description: string;
    severity: 'info' | 'success' | 'warning' | 'critical';
    minutesAgo: number;
    href?: string;
    read: boolean;
}

export type StatusSeverity =
    | 'success'
    | 'info'
    | 'warn'
    | 'danger'
    | 'secondary'
    | 'contrast';

export interface BreadcrumbEntry {
    label: string;
    href: string;
    icon?: string;
}

export interface Category {
    id: string;
    name: string;
    description: string | null;
    handle: string;
    rank: number;
    is_active?: boolean;
    is_internal?: boolean;
    parent_category_id: string | null;
    parent_category?: { id: string; name: string; handle: string } | null;
}

export interface ProductVariant {
    id: string;
    title: string;
    sku: string | null;
    barcode: string | null;
    options: Record<string, unknown>;
    price: { amount: number; currency_code: string } | null;
    inventory: {
        managed: boolean;
        available_quantity: number | null;
        in_stock: boolean;
        allow_backorder: boolean;
    };
    metadata: unknown;
}

export interface ProductImage {
    id: string;
    url: string;
    alt: string;
}

export interface Product {
    id: string;
    title: string;
    subtitle: string | null;
    handle: string;
    description: string;
    status: string;
    kind: string;
    thumbnail: string | null;
    images: ProductImage[];
    categories: { id: string; name: string; handle: string }[];
    specs: Record<string, unknown>;
    price_from: number | null;
    in_stock: boolean;
    variants: ProductVariant[];
    created_at: string;
    updated_at: string;
    compatible_moulds?: { id: string; title: string; handle: string; thumbnail: string | null }[];
    compatible_machines?: { id: string; title: string; handle: string; thumbnail: string | null }[];
}

export interface Mould extends Product {}

export interface Client {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    phone: string | null;
    company_name: string | null;
    created_at: string;
    status: string;
    tags: string[];
    order_count: number;
    total_spend: number;
    last_order_at: string | null;
}

export interface ClientAddress {
    id: string;
    address_name: string;
    is_default_shipping: boolean;
    is_default_billing: boolean;
    company: string | null;
    first_name: string;
    last_name: string;
    address_1: string;
    address_2: string | null;
    city: string;
    country_code: string;
    province: string | null;
    postal_code: string | null;
    phone: string | null;
    metadata: unknown;
    customer_id: string;
    created_at: string;
    updated_at: string;
    deleted_at: string | null;
}

export interface ClientProfile {
    id: string;
    customer_id: string;
    auth_identity_id: string | null;
    tax_id: string | null;
    preferred_language: string;
    preferred_currency: string;
    status: string;
    tags: string[];
    notes: string | null;
    notification_preferences: Record<string, unknown>;
    created_at: string;
    updated_at: string;
    deleted_at: string | null;
}

export interface ClientStats {
    order_count: number;
    total_spend_by_currency: Record<string, number>;
    average_order_value_by_currency: Record<string, number>;
}

export interface ClientOrder {
    id: string;
    display_id: number | null;
    status: string;
    total: number;
    currency_code: string;
    placed_at: string;
}

export interface DashboardRecentOrder extends ClientOrder {
    email: string;
}

export interface ClientDetail {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    phone: string | null;
    company_name: string | null;
    has_login: boolean;
    created_at: string;
    addresses: ClientAddress[];
    profile: ClientProfile | null;
    stats: ClientStats;
    recent_orders: ClientOrder[];
}

export type OrderStatus =
    | 'pending'
    | 'confirmed'
    | 'processing'
    | 'shipped'
    | 'delivered'
    | 'cancelled'
    | 'refunded';

export type PaymentStatus = 'unpaid' | 'paid';

export interface OrderItem {
    variant_id: string;
    product_id: string;
    product_title: string;
    variant_title: string;
    sku: string | null;
    thumbnail: string | null;
    quantity: number;
    unit_price: number;
    total: number;
}

export interface OrderAddress {
    first_name: string;
    last_name: string;
    company?: string;
    phone?: string;
    address_1: string;
    address_2?: string;
    city: string;
    province?: string;
    postal_code: string;
    country_code: string;
}

export interface OrderTracking {
    number: string | null;
    carrier: string | null;
}

export interface OrderHistoryEvent {
    id: string;
    from_status: OrderStatus | null;
    to_status: OrderStatus;
    note: string | null;
    at: string;
    actor_id?: string;
    actor_role?: string;
}

export interface Order {
    id: string;
    display_id: number | null;
    status: OrderStatus;
    payment_status: PaymentStatus;
    paid_at: string | null;
    customer: { id: string; email: string };
    currency_code: string;
    total: number;
    item_count: number;
    tracking_number: string | null;
    placed_at: string;
    subtotal: number;
    shipping_total: number;
    items: OrderItem[];
    shipping_address: OrderAddress | null;
    billing_address: OrderAddress | null;
    customer_note: string | null;
    tracking: OrderTracking;
    history: OrderHistoryEvent[];
}

export interface OrderListParams {
    page: number;
    limit: number;
    q?: string;
    status?: OrderStatus[];
    payment_status?: PaymentStatus;
    date_from?: string;
    date_to?: string;
    customer_id?: string;
    sort: 'placed_at' | 'total';
    order: 'asc' | 'desc';
}

export interface OrderDraftItem {
    variant_id: string;
    quantity: number;
}

export interface CreateOrderPayload {
    customer_id: string;
    currency: string;
    items: OrderDraftItem[];
    shipping_address: OrderAddress;
    customer_note?: string;
}

export interface TransitionOrderPayload {
    status: OrderStatus;
    note?: string;
    tracking_number?: string;
    carrier?: string;
}

export interface UpdateOrderPayload {
    customer_note?: string | null;
    shipping_address?: OrderAddress;
    billing_address?: OrderAddress;
    tracking_number?: string | null;
    carrier?: string | null;
}

export type StaffStatus = 'active' | 'inactive';

export interface StaffUser {
    id: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
    role: Exclude<AuthUserRole, 'client'>;
    status: StaffStatus;
    created_at: string;
    updated_at: string;
}

export interface StaffListParams {
    page: number;
    limit: number;
    q?: string;
    role?: Exclude<AuthUserRole, 'client'>;
    status?: StaffStatus;
    sort: 'created_at' | 'email' | 'name';
    order: 'asc' | 'desc';
}

export interface CreateStaffPayload {
    email: string;
    password: string;
    first_name: string;
    last_name: string;
    role: Exclude<AuthUserRole, 'client'>;
}

export interface UpdateStaffPayload {
    first_name?: string;
    last_name?: string;
    role?: Exclude<AuthUserRole, 'client'>;
}

export interface AccountProfile {
    id: string;
    role: AuthUserRole;
    email: string;
    first_name: string | null;
    last_name: string | null;
    phone: string | null;
    company_name: string | null;
    profile?: {
        id: string;
        customer_id: string;
        tax_id: string | null;
        preferred_language: string;
        preferred_currency: string;
        status: string;
    } | null;
}

export interface UpdateAccountPayload {
    first_name?: string;
    last_name?: string;
    phone?: string | null;
    company_name?: string | null;
}

export interface ChangePasswordPayload {
    current_password: string;
    new_password: string;
}

export interface DashboardOverview {
    range: { from: string; to: string; currency: string };
    total_revenue: number;
    order_count: number;
    average_order_value: number;
    new_clients: number;
    low_stock_items: number;
    low_stock_threshold: number;
}

export interface DashboardSalesSeries {
    period: string;
    revenue: number;
    orders: number;
}

export interface DashboardOrderStatus {
    status: string;
    count: number;
    total: number;
}

export interface DashboardTopProduct {
    product_id: string;
    title: string;
    thumbnail: string | null;
    kind: string;
    units_sold: number;
    revenue: number;
}

export interface DashboardLowStockItem {
    variant_id: string;
    sku: string;
    product_id: string;
    product_title: string;
    variant_title: string;
    available_quantity: number;
}

