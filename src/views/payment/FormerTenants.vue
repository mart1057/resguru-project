<template>
  <div class="pl-[20px] pr-[20px] pt-[10px]">
    <div class="bg-white rounded-[12px] mt-[14px] p-[28px]">
      <div class="flex items-center justify-between">
        <div>
          <div class="text-[24px] font-bold text-[#003765]">ลูกหนี้ผู้เช่าเก่า</div>
          <div class="text-[#5C6B79] mt-[4px]">
            ยอดค้างชำระของผู้เช่าที่ย้ายออกแล้ว ยังไม่ปรากฏในห้องของผู้เช่าคนใหม่ บันทึกการรับชำระได้จากหน้านี้
          </div>
        </div>
        <div class="cursor-pointer text-[#003765]" @click="$router.push('/payment')">‹ กลับ</div>
      </div>

      <div v-if="loaded && rows.length === 0" class="text-center text-[#8396A6] py-[40px]">
        ไม่มียอดค้างชำระของผู้เช่าที่ย้ายออก
      </div>

      <table v-else-if="rows.length" class="w-full mt-[20px] border-collapse">
        <thead>
          <tr class="bg-[#F3F7FA] text-left">
            <th class="p-2">ผู้เช่า</th>
            <th class="p-2">ห้องล่าสุด</th>
            <th class="p-2 text-right">จำนวนบิล</th>
            <th class="p-2 text-right">ยอดค้างชำระ (บาท)</th>
            <th class="p-2"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.contractId" class="border-b">
            <td class="p-2">
              {{ fullName(r.tenant) }}
              <div class="text-[12px] text-[#8396A6]">{{ (r.tenant && r.tenant.phone) || '' }}</div>
            </td>
            <td class="p-2">{{ r.roomNumber || '-' }}</td>
            <td class="p-2 text-right">{{ r.billCount }}</td>
            <td class="p-2 text-right font-bold text-[#D44769]">{{ $formatNumber(r.owed) }}</td>
            <td class="p-2 text-right">
              <button
                type="button"
                class="h-[32px] px-[14px] rounded-[10px] bg-[#003765] text-white text-[13px]"
                @click="openPay(r)"
              >
                บันทึกการรับชำระ
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <vs-dialog v-model="payOpen" width="460px" not-close>
      <template #header>
        <div class="font-bold text-[16px]">บันทึกการรับชำระ</div>
      </template>
      <div v-if="current" class="text-[14px]">
        <div>{{ fullName(current.tenant) }} · ห้อง {{ current.roomNumber || '-' }}</div>
        <div class="text-[#5C6B79]">ยอดค้างทั้งหมด {{ $formatNumber(current.owed) }} บาท</div>

        <div class="mt-[14px]">จำนวนเงินที่รับ (บาท)</div>
        <input v-model="form.amount" type="number" min="0"
          class="w-full h-[36px] rounded-[12px] pl-[8px] pr-[8px] bg-[#F3F7FA] mt-[6px]" />

        <div class="mt-[12px]">วิธีชำระ</div>
        <select v-model="form.paymentType"
          class="w-full h-[36px] rounded-[12px] pl-[8px] pr-[8px] bg-[#F3F7FA] mt-[6px]">
          <option value="Cash">เงินสด</option>
          <option value="Bank">โอนธนาคาร</option>
          <option value="Other">อื่น ๆ</option>
        </select>

        <div class="mt-[12px]">ชื่อผู้ชำระ</div>
        <input v-model="form.payerName"
          class="w-full h-[36px] rounded-[12px] pl-[8px] pr-[8px] bg-[#F3F7FA] mt-[6px]" />

        <div class="mt-[12px]">วันที่ชำระ</div>
        <input v-model="form.paymentDate" type="date"
          class="w-full h-[36px] rounded-[12px] pl-[8px] pr-[8px] bg-[#F3F7FA] mt-[6px]" />

        <div class="text-[12px] text-[#8396A6] mt-[10px]">
          ระบบจะตัดยอดกับบิลเก่าสุดก่อน และออกใบเสร็จให้อัตโนมัติ
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <button type="button" class="h-[36px] px-[16px] rounded-[10px] bg-[#F3F7FA]" @click="payOpen = false">ยกเลิก</button>
          <button type="button" class="h-[36px] px-[16px] rounded-[10px] bg-[#003765] text-white disabled:opacity-50"
            :disabled="saving" @click="submit">
            {{ saving ? 'กำลังบันทึก...' : 'บันทึก' }}
          </button>
        </div>
      </template>
    </vs-dialog>
  </div>
</template>

<script>
import axios from 'axios'
import { authHeaders } from '@/utils/authHeaders'

const today = () => new Date().toISOString().slice(0, 10)

export default {
  name: 'FormerTenants',
  data() {
    return {
      rows: [],
      loaded: false,
      payOpen: false,
      current: null,
      saving: false,
      form: { amount: '', paymentType: 'Cash', payerName: '', paymentDate: today() },
    }
  },
  mounted() {
    this.load()
  },
  methods: {
    fullName(t) {
      return t ? [t.firstName, t.lastName].filter(Boolean).join(' ') || '-' : '-'
    },
    async load() {
      const loading = this.$vs.loading()
      try {
        const res = await axios.get(
          `https://api.resguru.app/api/former-tenant-debts?buildingid=${this.$store.state.building}`,
          authHeaders()
        )
        this.rows = (res.data && res.data.data) || []
      } catch (error) {
        this.$showNotification('danger', this.$errMsg(error, 'โหลดข้อมูลลูกหนี้ผู้เช่าเก่า'))
      } finally {
        this.loaded = true
        loading.close()
      }
    },
    openPay(row) {
      this.current = row
      this.form = {
        amount: row.owed,
        paymentType: 'Cash',
        payerName: this.fullName(row.tenant) === '-' ? '' : this.fullName(row.tenant),
        paymentDate: today(),
      }
      this.payOpen = true
    },
    async submit() {
      const amount = Number(this.form.amount)
      if (!amount || amount <= 0) {
        this.$showNotification('danger', 'กรุณากรอกจำนวนเงิน')
        return
      }
      const row = this.current
      this.saving = true
      try {
        // 1) the payment record, 2) approve it against this contract's bills only.
        const evidence = await axios.post('https://api.resguru.app/api/tenant-evidence-payments', {
          data: {
            user_sign_contract: row.contractId,
            building: this.$store.state.building,
            room: row.roomId,
            amount,
            payerName: this.form.payerName,
            paymentType: this.form.paymentType,
            paymentDate: this.form.paymentDate,
            paymentTime: '12:00:00.000',
          },
        })
        const now = new Date()
        await axios.post(
          'https://api.resguru.app/api/approvePayment',
          {
            data: {
              buildingid: this.$store.state.building,
              roomid: row.roomId,
              contractid: row.contractId,
              month: now.getMonth() + 1,
              year: now.getFullYear(),
              evidenceid: evidence.data.data.id,
              paidAmount: amount,
              fineAmount: 0,
              paidDate: this.form.paymentDate,
            },
          },
          authHeaders()
        )
        this.$showNotification('#3A89CB', 'บันทึกการรับชำระสำเร็จ')
        this.payOpen = false
        await this.load()
      } catch (error) {
        this.$showNotification('danger', this.$errMsg(error, 'บันทึกการรับชำระ'))
      } finally {
        this.saving = false
      }
    },
  },
}
</script>
