<script setup lang="ts">
/** 管理客房资料、两档房价及全店节假日计价日期。 */
import HolidayPriceCalendar from './HolidayPriceCalendar.vue'
/** R05-R09 客房资料维护。具体日期占用由房态模块统一校验。 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import AdminNoticeDialog from '../../components/AdminNoticeDialog.vue'
import { roomApi } from '../../api/rooms'
import type { Room, RoomSaveRequest } from '../../types/catalog'

const ROOM_NUMBERS = ['101', '102', '103', '201', '202', '203']

interface RoomForm {
  number: string
  name: string
  floor: number
  price: string
  holiday_price: string
  capacity: string
  bed_info: string
  area: string
  facilities_text: string
  images_text: string
  description: string
}

const rooms = ref<Room[]>([])
const loading = ref(false)
const saving = ref(false)
const uploading = ref(false)
const imageInput = ref<HTMLInputElement | null>(null)
const imageUploadError = ref('')
const errorMessage = ref('')
const successMessage = ref('')
const dialogOpen = ref(false)
const calendarOpen = ref<boolean | null>(null)
const editingRoom = ref<Room | null>(null)
const busyRoomIds = ref<number[]>([])
const form = reactive<RoomForm>(emptyForm())
const roomImages = computed(() => splitLines(form.images_text))
const imageControlsDisabled = computed(() => saving.value || uploading.value)

const availableNumbers = computed(() => ROOM_NUMBERS.filter((number) =>
  !rooms.value.some((room) => room.number === number && room.id !== editingRoom.value?.id),
))

watch(() => form.number, (number) => {
  if (number) form.floor = number.startsWith('1') ? 1 : 2
})

onMounted(() => { void loadRooms() })

function emptyForm(): RoomForm {
  return {
    number: '', name: '', floor: 1, price: '', holiday_price: '', capacity: '', bed_info: '', area: '',
    facilities_text: '', images_text: '', description: '',
  }
}

async function loadRooms(): Promise<void> {
  loading.value = true
  errorMessage.value = ''
  try {
    rooms.value = await roomApi.list()
  } catch (error) {
    errorMessage.value = messageOf(error, '客房资料读取失败')
  } finally {
    loading.value = false
  }
}

function beginAdd(): void {
  editingRoom.value = null
  Object.assign(form, emptyForm(), { number: availableNumbers.value[0] || '' })
  errorMessage.value = ''
  imageUploadError.value = ''
  successMessage.value = ''
  dialogOpen.value = true
}

function beginEdit(room: Room): void {
  editingRoom.value = room
  Object.assign(form, {
    number: room.number,
    name: room.name,
    floor: room.floor,
    price: room.price,
    holiday_price: room.holiday_price ?? '',
    capacity: String(room.capacity),
    bed_info: room.bed_info || '',
    area: room.area == null ? '' : String(room.area),
    facilities_text: (room.facilities || []).join('\n'),
    images_text: (room.images || []).join('\n'),
    description: room.description || '',
  })
  errorMessage.value = ''
  imageUploadError.value = ''
  successMessage.value = ''
  dialogOpen.value = true
}

function closeDialog(): void {
  if (!imageControlsDisabled.value) dialogOpen.value = false
}

/** 依次追加上传成功的地址，保持选择顺序，单张失败时继续处理其余图片。 */
async function uploadImages(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length || imageControlsDisabled.value) return

  uploading.value = true
  imageUploadError.value = ''
  const failedFiles: string[] = []
  try {
    for (const file of files) {
      try {
        const url = await roomApi.uploadImage(file)
        form.images_text = [...roomImages.value, url].join('\n')
      } catch (error) {
        failedFiles.push(`${file.name}（${messageOf(error, '上传失败')}）`)
      }
    }
    if (failedFiles.length) imageUploadError.value = `请重新选择上传失败的图片：${failedFiles.join('、')}`
  } finally {
    uploading.value = false
  }
}

/** 图片地址与排序列表共用同一份表单数据。 */
function moveImage(index: number, offset: number): void {
  const target = index + offset
  if (imageControlsDisabled.value || target < 0 || target >= roomImages.value.length) return
  const images = [...roomImages.value]
  const [image] = images.splice(index, 1)
  images.splice(target, 0, image)
  form.images_text = images.join('\n')
}

function removeImage(index: number): void {
  if (imageControlsDisabled.value) return
  form.images_text = roomImages.value.filter((_, position) => position !== index).join('\n')
}

async function saveRoom(): Promise<void> {
  if (imageControlsDisabled.value) return
  const price = form.price.trim()
  const holidayPrice = form.holiday_price.trim()
  const pricePattern = /^\d{1,10}(?:\.\d{1,2})?$/
  const capacity = Number(form.capacity)
  if (!form.number || !form.name.trim()) {
    errorMessage.value = '请填写房号和房间名称'
    return
  }
  if (!pricePattern.test(price)) {
    errorMessage.value = '房价须为不超过两位小数的非负金额'
    return
  }
  if (holidayPrice && !pricePattern.test(holidayPrice)) {
    errorMessage.value = '节假日房价须为不超过两位小数的非负金额'
    return
  }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 65535) {
    errorMessage.value = '入住人数须为正整数'
    return
  }
  if (form.area && !/^\d{1,4}(?:\.\d{1,2})?$/.test(form.area.trim())) {
    errorMessage.value = '面积须为不超过两位小数的非负数字'
    return
  }

  const request: RoomSaveRequest = {
    number: form.number,
    name: form.name.trim(),
    floor: form.floor,
    price,
    // 节假日价有变化时才提交该字段，空值用于显式清除旧配置。
    ...(holidayPrice !== (editingRoom.value?.holiday_price ?? '') ? { holiday_price: holidayPrice || null } : {}),
    capacity,
    bed_info: form.bed_info.trim() || null,
    area: form.area ? Number(form.area) : null,
    facilities: splitLines(form.facilities_text),
    images: roomImages.value,
    description: form.description.trim() || null,
  }

  saving.value = true
  errorMessage.value = ''
  try {
    if (editingRoom.value) await roomApi.update(editingRoom.value.id, request)
    else await roomApi.create(request)
    dialogOpen.value = false
    successMessage.value = editingRoom.value ? '客房资料已更新' : '客房已创建'
    await loadRooms()
  } catch (error) {
    errorMessage.value = messageOf(error, '客房保存失败')
  } finally {
    saving.value = false
  }
}

async function toggleRoom(room: Room): Promise<void> {
  busyRoomIds.value = [...busyRoomIds.value, room.id]
  errorMessage.value = ''
  try {
    await roomApi.setEnabled(room.id, !room.enabled)
    successMessage.value = room.enabled ? `${room.number} 已下架` : `${room.number} 已上架`
    await loadRooms()
  } catch (error) {
    errorMessage.value = messageOf(error, '客房状态更新失败')
  } finally {
    busyRoomIds.value = busyRoomIds.value.filter((id) => id !== room.id)
  }
}

function splitLines(value: string): string[] {
  return value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean)
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}
</script>

<template>
  <section class="catalog-page">
    <div class="page-heading-row">
      <div>
        <p class="page-eyebrow">ROOMS</p>
        <h1>客房管理</h1>
        <p class="page-description">维护客房资料、平时价和节假日价。</p>
      </div>
      <div class="room-heading-actions">
        <button class="button button-outline" type="button" :aria-expanded="calendarOpen === true"
          aria-controls="holiday-price-calendar" @click="calendarOpen = !calendarOpen">
          {{ calendarOpen ? '收起节假日价格日历' : '节假日价格日历' }}
        </button>
        <button class="button button-primary" type="button" :disabled="availableNumbers.length === 0" @click="beginAdd">
          新增客房
        </button>
      </div>
    </div>

    <HolidayPriceCalendar v-if="calendarOpen !== null" v-show="calendarOpen" />

    <div class="summary-strip">
      <span>客房总数 <strong>{{ rooms.length }}</strong> / 6</span>
      <span>当前上架 <strong>{{ rooms.filter((room) => room.enabled).length }}</strong></span>
    </div>

    <AdminNoticeDialog v-model:message="successMessage" kind="success" />
    <AdminNoticeDialog v-model:message="errorMessage" />

    <div class="table-card">
      <div v-if="loading" class="table-state">正在读取客房资料…</div>
      <div v-else-if="rooms.length === 0" class="table-state">
        <strong>还没有客房资料</strong>
        <span>添加 101、102、103、201、202、203 房间后，小程序即可展示房型。</span>
      </div>
      <div v-else class="table-scroll">
        <table class="data-table rooms-table">
          <thead>
            <tr><th>房间</th><th>房型与床型</th><th>楼层</th><th>可住人数</th><th>平时价</th><th>节假日价</th><th>设施 / 图片</th><th>状态</th><th class="actions-column">操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="room in rooms" :key="room.id">
              <td><strong class="room-number">{{ room.number }}</strong></td>
              <td>
                <div class="catalog-identity">
                  <span class="catalog-thumb" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
                      <rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m4 18 5-4 3 2 5-6 4 5"/>
                    </svg>
                    <img v-if="room.images?.[0]" :src="room.images[0]" loading="lazy" alt="" @error="($event.target as HTMLImageElement).hidden = true" @load="($event.target as HTMLImageElement).hidden = false" />
                  </span>
                  <div><strong>{{ room.name }}</strong><small>{{ room.bed_info || '未填写床型' }}</small></div>
                </div>
              </td>
              <td>{{ room.floor }} 楼</td>
              <td>{{ room.capacity }} 人</td>
              <td class="price-cell">¥{{ room.price }} <small>/ 晚</small></td>
              <td v-if="room.holiday_price != null" class="price-cell holiday-price">¥{{ room.holiday_price }} <small>/ 晚</small></td>
              <td v-else>沿用平时价</td>
              <td>{{ room.facilities.length }} 项设施 · {{ room.images.length }} 张图片</td>
              <td><span class="status-pill" :class="room.enabled ? 'is-enabled' : 'is-disabled'">{{ room.enabled ? '已上架' : '已下架' }}</span></td>
              <td class="row-actions">
                <button class="button button-quiet" type="button" @click="beginEdit(room)">编辑</button>
                <button class="button button-quiet" type="button" :disabled="busyRoomIds.includes(room.id)" @click="toggleRoom(room)">
                  {{ busyRoomIds.includes(room.id) ? '处理中…' : room.enabled ? '下架' : '上架' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="dialogOpen" class="dialog-backdrop">
      <section class="form-dialog" role="dialog" aria-modal="true" :aria-label="editingRoom ? '编辑客房' : '新增客房'">
        <header class="dialog-header">
          <div><p class="page-eyebrow">ROOM PROFILE</p><h2>{{ editingRoom ? '编辑客房' : '新增客房' }}</h2></div>
          <button class="icon-button" type="button" aria-label="关闭" :disabled="imageControlsDisabled" @click="closeDialog">×</button>
        </header>
        <form class="catalog-form" @submit.prevent="saveRoom">
          <div class="form-grid">
            <label>房号
              <select v-model="form.number" required>
                <option value="" disabled>选择房号</option>
                <option v-for="number in availableNumbers" :key="number" :value="number">{{ number }}</option>
              </select>
            </label>
            <label>楼层
              <input v-model.number="form.floor" type="number" min="1" max="2" required readonly />
            </label>
            <label class="form-span">房间名称
              <input v-model="form.name" maxlength="80" placeholder="例如：智能大床房" required />
            </label>
            <label>平时价（元 / 晚）
              <input v-model="form.price" class="money-value" inputmode="decimal" maxlength="13" placeholder="如 198.00" required />
            </label>
            <label>节假日价（元 / 晚）
              <input v-model="form.holiday_price" class="money-value" inputmode="decimal" maxlength="13" placeholder="留空沿用平时价" />
            </label>
            <label>可入住人数
              <input v-model="form.capacity" type="number" min="1" max="65535" placeholder="人数" required />
            </label>
            <label>床型与数量
              <input v-model="form.bed_info" maxlength="120" placeholder="如：大床 1.8m" />
            </label>
            <label>面积（平方米）
              <input v-model="form.area" inputmode="decimal" placeholder="可选" />
            </label>
            <label class="form-span">设施（每行一项）
              <textarea v-model="form.facilities_text" rows="3" placeholder="全屋智能&#10;独立卫浴" />
            </label>
            <div class="form-span room-image-field" role="group" aria-labelledby="room-images-label">
              <label id="room-images-label" for="room-image-input">客房图片</label>
              <input id="room-image-input" ref="imageInput" type="file" hidden multiple :disabled="imageControlsDisabled"
                accept="image/jpeg,image/png,image/gif,image/bmp,image/webp" @change="uploadImages" />
              <div class="room-image-toolbar">
                <button class="button button-outline" type="button" :disabled="imageControlsDisabled" @click="imageInput?.click()">
                  {{ uploading ? '上传中…' : '选择并上传图片' }}
                </button>
                <small>支持 JPG、PNG、GIF、BMP、WebP。保存后，第一张作为小程序房型封面。</small>
              </div>
              <p v-if="imageUploadError" class="room-image-error" role="alert">{{ imageUploadError }}</p>
              <ol v-if="roomImages.length" class="room-image-list">
                <li v-for="(image, index) in roomImages" :key="`${index}:${image}`">
                  <img v-if="/^https?:\/\//.test(image)" :src="image" :alt="`客房图片 ${index + 1}`" loading="lazy" />
                  <span class="room-image-position" :title="image">{{ index === 0 ? '封面' : `图片 ${index + 1}` }}</span>
                  <button class="button button-quiet" type="button" :disabled="index === 0 || imageControlsDisabled"
                    :aria-label="`上移第 ${index + 1} 张图片`" @click="moveImage(index, -1)">上移</button>
                  <button class="button button-quiet" type="button" :disabled="index === roomImages.length - 1 || imageControlsDisabled"
                    :aria-label="`下移第 ${index + 1} 张图片`" @click="moveImage(index, 1)">下移</button>
                  <button class="button button-quiet" type="button" :disabled="imageControlsDisabled"
                    :aria-label="`移除第 ${index + 1} 张图片`" @click="removeImage(index)">移除</button>
                </li>
              </ol>
              <small v-else>还没有客房图片。</small>
              <details>
                <summary>编辑图片地址</summary>
                <label>图片地址（每行一项）
                  <textarea v-model="form.images_text" rows="3" placeholder="请输入 HTTPS 图片地址" :disabled="imageControlsDisabled" />
                </label>
              </details>
            </div>
            <label class="form-span">房间介绍
              <textarea v-model="form.description" rows="4" placeholder="填写房间介绍" />
            </label>
          </div>
          <footer class="dialog-actions">
            <button class="button button-outline" type="button" :disabled="imageControlsDisabled" @click="closeDialog">取消</button>
            <button class="button button-primary" type="submit" :disabled="imageControlsDisabled">{{ saving ? '保存中…' : '保存客房' }}</button>
          </footer>
        </form>
      </section>
    </div>
  </section>
</template>

<style scoped>
.room-heading-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.room-image-field { display: grid; gap: 10px; }
.room-image-toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 12px; }
.room-image-field small { color: var(--qx-muted); }
.room-image-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 245px), 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.room-image-list li {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  padding: 8px;
  border: 1px solid var(--qx-border);
  border-radius: 10px;
}
.room-image-list img { width: 56px; height: 56px; object-fit: cover; border-radius: 6px; }
.room-image-position { flex: 1; min-width: 42px; font-size: 12px; }
.room-image-field summary { width: fit-content; color: var(--qx-primary); cursor: pointer; font-size: 12px; }
.room-image-field details[open] > label { margin-top: 8px; }
.room-image-error { margin: 0; color: var(--qx-danger); font-size: 12px; overflow-wrap: anywhere; }
</style>

<style scoped src="../../styles/catalog-workspace.css"></style>
