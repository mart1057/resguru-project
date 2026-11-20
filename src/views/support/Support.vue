<template>
  <div class="pl-[20px] pr-[20px] pt-[10px]">
    <div class="bg-white rounded-[22px] mt-[14px] p-[28px] max-w-[760px]">
      <div class="text-[24px] font-bold text-[#003765]">ติดต่อทีม Support</div>
      <div class="text-[#5C6B79] mt-[6px]">
        แจ้งปัญหาการใช้งาน หรือขอให้ทีมงานช่วยตั้งค่า (เช่น อัตราค่าน้ำ-ไฟ บัญชีธนาคาร/QR พนักงาน)
        ทีมงานจะติดต่อกลับทางอีเมลหรือเบอร์โทรที่ระบุ
      </div>

      <div class="mt-[24px]">
        <div class="text-custom">หัวข้อ</div>
        <select
          v-model="form.topic"
          class="w-full h-[40px] rounded-[12px] pl-[8px] pr-[8px] bg-[#F3F7FA] mt-[8px]"
        >
          <option v-for="t in topics" :key="t" :value="t">{{ t }}</option>
        </select>
      </div>

      <div class="mt-[16px]">
        <div class="text-custom">รายละเอียด <span class="text-[red]">*</span></div>
        <textarea
          v-model="form.message"
          rows="6"
          maxlength="2000"
          class="w-full rounded-[12px] p-[10px] bg-[#F3F7FA] mt-[8px]"
          placeholder="อธิบายปัญหาหรือสิ่งที่ต้องการให้ช่วย"
        ></textarea>
        <div class="text-[12px] text-[#8396A6] text-right">{{ form.message.length }}/2000</div>
      </div>

      <div class="mt-[8px]">
        <div class="text-custom">เบอร์โทรติดต่อกลับ</div>
        <input
          v-model="form.phone"
          maxlength="20"
          class="w-full h-[40px] rounded-[12px] pl-[10px] pr-[10px] bg-[#F3F7FA] mt-[8px]"
          placeholder="ไม่บังคับ"
        />
      </div>

      <div class="text-[12px] text-[#8396A6] mt-[16px]">
        ระบบจะแนบชื่อบัญชี อีเมล และชื่อหอพักที่คุณกำลังใช้งานไปกับข้อความโดยอัตโนมัติ
      </div>

      <div class="flex justify-end mt-[20px]">
        <button
          type="button"
          class="h-[40px] px-[24px] rounded-[12px] bg-[#003765] text-white disabled:opacity-50"
          :disabled="sending"
          @click="send"
        >
          {{ sending ? 'กำลังส่ง...' : 'ส่งข้อความ' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import axios from 'axios'
import { authHeaders } from '@/utils/authHeaders'

export default {
  name: 'SupportPage',
  data() {
    return {
      sending: false,
      topics: [
        'ปัญหาการใช้งานระบบ',
        'ขอให้ช่วยตั้งค่าหอพัก',
        'ปัญหาการชำระเงิน / แพ็กเกจ',
        'แจ้งข้อผิดพลาด (บั๊ก)',
        'อื่น ๆ',
      ],
      form: { topic: 'ปัญหาการใช้งานระบบ', message: '', phone: '' },
    }
  },
  methods: {
    async send() {
      const message = this.form.message.trim()
      if (!message) {
        this.$showNotification('danger', 'กรุณากรอกรายละเอียด')
        return
      }
      this.sending = true
      try {
        await axios.post(
          'https://api.resguru.app/api/support-request',
          {
            data: {
              topic: this.form.topic,
              message,
              phone: this.form.phone.trim(),
              buildingId: this.$store.state.building || null,
            },
          },
          authHeaders()
        )
        this.$showNotification('#3A89CB', 'ส่งข้อความถึงทีม Support แล้ว')
        this.form.message = ''
        this.form.phone = ''
      } catch (error) {
        this.$showNotification('danger', this.$errMsg(error, 'ส่งข้อความถึงทีม Support'))
      } finally {
        this.sending = false
      }
    },
  },
}
</script>
