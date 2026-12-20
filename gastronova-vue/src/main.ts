import { createApp } from 'vue';
import { createPinia } from 'pinia';
import PrimeVue from 'primevue/config';
import ToastService from 'primevue/toastservice';
import ConfirmationService from 'primevue/confirmationservice';
import Tooltip from 'primevue/tooltip';
import '@fontsource-variable/inter';

import { primevueOptions } from '@/config/primevue';
import App from '@/App.vue';
import router from '@/router';
import { autorisation } from '@/directives/autorisation';

import '@/styles/app.scss';
import '@/styles/app.css';
import 'primeicons/primeicons.css';
import '@/plugins/axios';

const app = createApp(App);

app.use(createPinia());
app.use(PrimeVue, primevueOptions);
app.use(ToastService);
app.use(ConfirmationService);
app.use(router);
app.directive('tooltip', Tooltip);
app.directive('autorisation', autorisation);

app.mount('#app');
