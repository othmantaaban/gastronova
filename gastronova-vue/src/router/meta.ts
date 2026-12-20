import 'vue-router';

declare module 'vue-router' {
    interface RouteMeta {
        requireAuth?: boolean;
        requireGuest?: boolean;
        authorisations?: string | string[];
        layout?: string;
        bgColor?: string;
    }
}
