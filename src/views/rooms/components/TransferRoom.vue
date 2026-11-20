<template>
  <div class="mt-[24px]">
    <div class="font-bold text-[16px] text-[#003765]">ย้ายผู้เช่าไปห้องอื่น</div>
    <div class="text-[#5C6B79] mt-[6px]">
      ห้อง {{ roomNumber }} → ห้องใหม่ที่ว่างในหอพักเดียวกัน
    </div>

    <div class="rounded-[16px] border border-[#BFDBFE] bg-[#EFF6FF] p-[14px] mt-[16px] text-[14px] text-[#003765]">
      เมื่อยืนยันการย้ายห้อง ระบบจะ
      <ul class="list-disc pl-[20px] mt-[6px]">
        <li>เปลี่ยนเลขห้องในสัญญา ข้อมูลอื่นยังอิงสัญญาเดิม</li>
        <li>ย้ายบิลเก่าทั้งหมดของผู้เช่าไปห้องใหม่</li>
        <li>เปลี่ยนห้องเดิมเป็น "รอดำเนินการ" และห้องใหม่เป็น "มีผู้เข้าพัก"</li>
        <li>แจ้งเตือนเจ้าของ ผู้ดูแล และผู้เช่า พร้อมบันทึกประวัติการแก้ไข</li>
      </ul>
      <div class="mt-[6px] text-[#D48C00]">
        ก่อนย้าย ควรจดมิเตอร์และออกบิลค่าน้ำ-ไฟของห้องเดิมจนถึงวันนี้ให้เรียบร้อย
      </div>
    </div>

    <div class="mt-[18px]">ห้องใหม่ <span class="text-[red]">*</span></div>
    <select
      v-model="toRoomId"
      class="w-full max-w-[420px] h-[40px] rounded-[12px] pl-[8px] pr-[8px] bg-[#F3F7FA] mt-[8px]"
    >
      <option value="" disabled>เลือกห้องว่าง</option>
      <option v-for="r in rooms" :key="r.id" :value="r.id">{{ r.label }}</option>
    </select>
    <div v-if="loaded && rooms.length === 0" class="text-[#D44769] text-[13px] mt-[6px]">
      ไม่มีห้องว่างในหอพักนี้
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-[640px] mt-[16px]">
      <div>
        <div>เลขมิเตอร์น้ำของห้องใหม่ ณ วันนี้</div>
        <input v-model="startWater" type="number" min="0"
          class="w-full h-[40px] rounded-[12px] pl-[10px] bg-[#F3F7FA] mt-[8px]" placeholder="ไม่บังคับ" />
      </div>
      <div>
        <div>เลขมิเตอร์ไฟของห้องใหม่ ณ วันนี้</div>
        <input v-model="startElectric" type="number" min="0"
          class="w-full h-[40px] rounded-[12px] pl-[10px] bg-[#F3F7FA] mt-[8px]" placeholder="ไม่บังคับ" />
      </div>
    </div>

    <div class="mt-[24px] mb-[36px]">
      <button
        type="button"
        class="h-[40px] px-[24px] rounded-[12px] bg-[#003765] text-white disabled:opacity-50"
        :disabled="!toRoomId || saving"
        @click="submit"
      >
        {{ saving ? 'กำลังย้าย...' : 'ยืนยันการย้ายห้อง' }}
      </button>
    </div>
  </div>
</template>

<script>
import axios from 'axios'
import { authHeaders } from '@/utils/authHeaders'

export default {
  name: 'TransferRoom',
  data() {
    return { rooms: [], loaded: false, toRoomId: '', startWater: '', startElectric: '', saving: false }
  },
  computed: {
    roomNumber() {
      return this.$route.query.number_room
    },
  },
  mounted() {
    this.loadRooms()
  },
  methods: {
    async loadRooms() {
      try {
        const res = await fetch(
          `https://api.resguru.app/api/rooms?filters[room_building][id][$eq]=${this.$store.state.building}` +
            `&filters[roomStatus][$eq]=Available&populate=building_floor&pagination[pageSize]=200&sort[0]=RoomNumber:asc`
        ).then((r) => r.json())
        this.rooms = (res.data || []).map((r) => {
          const floor = r.attributes.building_floor?.data?.attributes?.floorName
          return { id: r.id, label: `ห้อง ${r.attributes.RoomNumber}${floor ? ' (' + floor + ')' : ''}` }
        })
      } catch (error) {
        this.$showNotification('danger', this.$errMsg(error, 'โหลดรายการห้องว่าง'))
      } finally {
        this.loaded = true
      }
    },
    async submit() {
      this.saving = true
      try {
        const res = await axios.post(
          'https://api.resguru.app/api/transfer-room',
          {
            data: {
              buildingId: this.$store.state.building,
              contractId: this.$route.query.id_contract,
              toRoomId: this.toRoomId,
              startWater: this.startWater === '' ? undefined : this.startWater,
              startElectric: this.startElectric === '' ? undefined : this.startElectric,
            },
          },
          authHeaders()
        )
        this.$showNotification('#3A89CB', `ย้ายห้องสำเร็จ (ย้ายบิล ${res.data?.data?.billsMoved ?? 0} ใบ)`)
        this.$router.push('/rooms')
      } catch (error) {
        this.$showNotification('danger', this.$errMsg(error, 'ย้ายห้อง'))
      } finally {
        this.saving = false
      }
    },
  },
}
</script>
