import Vue from 'vue'
import App from './App.vue'
import router from './router'
import store from './store'

import './assets/tailwind.css'

import Vuesax from 'vuesax'
import 'vuesax/dist/vuesax.css'

import { BootstrapVue, IconsPlugin } from 'bootstrap-vue'

import 'bootstrap/dist/css/bootstrap.css'
import 'bootstrap-vue/dist/bootstrap-vue.css'

import VueMaterial from 'vue-material'
import 'vue-material/dist/vue-material.min.css'
import 'vue-material/dist/theme/default.css'

import VueApexCharts from 'vue-apexcharts'

import axios from 'axios'
import VueAxios from 'vue-axios'
import notification, { shouldShow } from '@/components/hook/notify';
import formatNumber from '@/components/hook/formatNumber';
import DateField from '@/components/DateField.vue';
import Avatar from '@/components/Avatar.vue';



// Loading overlay for anything that saves or is slow. It blocks the whole page, so a
// button cannot be clicked twice while a save runs, and it stays open across a series
// of requests (a save made of several calls shows one overlay). POSTs and the heavy
// actions (HEAVY below) open it IMMEDIATELY: a double click arrives within ~150 ms,
// so any delay lets the second click through. Other writes and slow reads open it
// after 300 ms so quick edits do not flash. A safety timer closes it after 60 s.
const HEAVY = /\/api\/(approvePayment|generateInvoice|regenerateinvoice|finalize-move-out|confirm-move-out|transfer-room|importWater|importElectric|importCombinedMeter|create-checkout-session|support-request)(\?|$)/i
const SLOW_GET = /\/api\/(generateInvoice|regenerateinvoice|former-tenant-debts)(\?|$)/i
let pendingRequests = 0
let busyOverlay = null
let showTimer = null
let closeTimer = null
let safetyTimer = null

function openBusyOverlay() {
  if (busyOverlay) return
  busyOverlay = Vue.prototype.$vs.loading({ text: 'กำลังดำเนินการ กรุณารอสักครู่...' })
  safetyTimer = setTimeout(closeBusyOverlay, 60000)
}
function closeBusyOverlay() {
  clearTimeout(safetyTimer)
  pendingRequests = 0
  if (busyOverlay) {
    busyOverlay.close()
    busyOverlay = null
  }
}
function busyBegin(immediate) {
  pendingRequests += 1
  clearTimeout(closeTimer)
  if (busyOverlay) return
  if (immediate) {
    clearTimeout(showTimer)
    showTimer = null
    openBusyOverlay()
    return
  }
  if (!showTimer) {
    showTimer = setTimeout(() => {
      showTimer = null
      if (pendingRequests > 0) openBusyOverlay()
    }, 300)
  }
}
function busyEnd() {
  pendingRequests = Math.max(0, pendingRequests - 1)
  if (pendingRequests === 0) {
    clearTimeout(showTimer)
    showTimer = null
    // short grace so the next call of a series keeps the same overlay
    closeTimer = setTimeout(closeBusyOverlay, 250)
  }
}

// Every write (POST/PUT/PATCH/DELETE) to the API carries the signed-in user's
// token, because the backend guards the building routes by who the user is
// (global::is-record-building-staff). Reads are left as they were. Login and
// the /users routes are skipped on purpose: they must not change role, and
// tenants/admins are created through /users.
axios.interceptors.request.use((config) => {
  const method = String(config.method || 'get').toLowerCase()
  const url = String(config.url || '')
  const isWrite = ['post', 'put', 'patch', 'delete'].includes(method)
  const isApi = url.startsWith('https://api.resguru.app/api')
  const skip = /\/api\/(auth|users)(\/|\?|$)/.test(url)
  if (isWrite && isApi && !skip && !(config.headers && config.headers.Authorization)) {
    const jwt = store.state.jwt
    if (jwt) config.headers = { ...config.headers, Authorization: 'Bearer ' + jwt }
  }
  // login/register get the overlay too (writes), only the token part is skipped
  if (isApi && (isWrite || SLOW_GET.test(url))) {
    config.__busy = true
    busyBegin(method === 'post' || HEAVY.test(url))
  }
  return config
})
axios.interceptors.response.use(
  (response) => {
    if (response.config && response.config.__busy) busyEnd()
    return response
  },
  (error) => {
    if (error && error.config && error.config.__busy) busyEnd()
    // Strapi answers 401 to ANY request carrying a stale/invalid JWT, even on
    // routes that need no login. A token left over from an old session made
    // every save fail with "session expired". Drop the bad token and retry
    // the write once without it; if the backend really requires a login it
    // answers 401/403 again and the normal error message shows.
    const cfg = error && error.config
    if (cfg && error.response && error.response.status === 401 && !cfg.__retriedNoToken &&
        cfg.headers && cfg.headers.Authorization && !/\/api\/(auth|users)(\/|\?|$)/.test(String(cfg.url || ''))) {
      cfg.__retriedNoToken = true
      store.commit('setJwt', '')
      delete cfg.headers.Authorization
      if (cfg.headers.common) delete cfg.headers.common.Authorization
      return axios(cfg)
    }
    return Promise.reject(error)
  }
)

Vue.config.productionTip = false
Vue.use(Vuesax).use(IconsPlugin).use(BootstrapVue).use(VueApexCharts)
Vue.use(VueMaterial)
// Vue.use(axios);
Vue.use(VueAxios, axios)
Vue.use(notification);
Vue.use(formatNumber);

// dd/mm/yyyy date picker, drop-in for <input type="date"> (v-model = "YYYY-MM-DD")
Vue.component('DateField', DateField);
// unified user/building photo slot with standard placeholders
Vue.component('Avatar', Avatar);

// Safety net for anything that slips past individual .catch()/try-catch.
// The visible recovery UX for render crashes is the error boundary in App.vue;
// these handlers just log and (at most) show ONE calm, auto-dismissing toast.
const GENERIC_ERROR = 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง';

function toastOnce(title) {
  if (!shouldShow(title, 6000)) return;
  Vue.prototype.$vs.notification({
    duration: 6000,
    color: 'danger',
    position: 'top-right',
    title,
  });
}

function isBenign(reason) {
  if (!reason) return true;
  const name = reason.name || '';
  if (/^Navigation(Duplicated|Redirected|Cancelled|Aborted)$/.test(name)) return true;
  const msg = String(reason.message || reason);
  if (/ResizeObserver loop/i.test(msg)) return true;
  if (/loading chunk \S+ failed|ChunkLoadError|loading css chunk/i.test(msg)) return true; // router.onError reloads
  if (axios.isCancel && axios.isCancel(reason)) return true;
  return false;
}

window.addEventListener('unhandledrejection', (event) => {
  if (isBenign(event.reason)) {
    event.preventDefault();
    return;
  }
  console.error('Unhandled promise rejection:', event.reason);
  toastOnce(GENERIC_ERROR);
  event.preventDefault();
});

Vue.config.errorHandler = (err, vm, info) => {
  console.error('Vue error:', err, info);
  toastOnce(GENERIC_ERROR);
};

new Vue({
  router,
  store,
  render: h => h(App)
}).$mount('#app')
