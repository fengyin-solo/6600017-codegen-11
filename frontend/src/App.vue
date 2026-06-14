<template>
  <div class="flex h-screen">
    <!-- Sidebar -->
    <div class="w-72 bg-gray-900 p-4 flex flex-col gap-4 overflow-y-auto">
      <h1 class="text-xl font-bold text-blue-400">天文星图渲染器</h1>

      <!-- Search -->
      <div>
        <input v-model="store.searchQuery" placeholder="搜索天体..." class="w-full bg-gray-800 rounded px-3 py-2 text-sm" />
        <div v-if="store.filteredStars.length" class="mt-1">
          <div v-for="s in store.filteredStars" :key="s.name"
            @click="store.selectedStar = s"
            class="bg-gray-800 p-2 rounded mt-1 cursor-pointer hover:bg-gray-700 text-sm">
            {{ s.name }} <span class="text-gray-400">mag {{ s.mag }}</span>
          </div>
        </div>
      </div>

      <!-- Time Travel -->
      <div>
        <label class="text-gray-400 text-xs">时间旅行</label>
        <input type="datetime-local" v-model="dateStr" @input="updateDate"
          class="w-full bg-gray-800 rounded px-3 py-2 text-sm" />
      </div>

      <!-- Location -->
      <div>
        <label class="text-gray-400 text-xs">纬度: {{ store.latitude.toFixed(1) }}°</label>
        <input type="range" v-model.number="store.latitude" min="-90" max="90" step="0.1" class="w-full" />
      </div>

      <!-- Heading Calibration -->
      <div class="bg-gray-800 rounded-lg p-3">
        <div class="flex items-center justify-between mb-2">
          <label class="text-gray-400 text-xs font-semibold">方位校准</label>
          <span class="text-amber-400 text-xs font-mono">{{ headingText }}</span>
        </div>
        
        <!-- Compass Control -->
        <div class="relative w-28 h-28 mx-auto mb-2">
          <div class="absolute inset-0 rounded-full border-2 border-gray-600 bg-gray-900">
            <div class="absolute top-1 left-1/2 -translate-x-1/2 text-red-400 text-xs font-bold">N</div>
            <div class="absolute bottom-1 left-1/2 -translate-x-1/2 text-green-400 text-xs font-bold">S</div>
            <div class="absolute right-1 top-1/2 -translate-y-1/2 text-green-400 text-xs font-bold">E</div>
            <div class="absolute left-1 top-1/2 -translate-y-1/2 text-green-400 text-xs font-bold">W</div>
          </div>
          
          <div class="absolute inset-2 rounded-full flex flex-col items-center justify-center"
               :style="{ transform: `rotate(${store.heading}deg)` }">
            <div class="w-0 h-0 border-l-[8px] border-r-[8px] border-b-[28px] border-l-transparent border-r-transparent border-b-red-500"></div>
            <div class="w-0 h-0 border-l-[8px] border-r-[8px] border-t-[28px] border-l-transparent border-r-transparent border-t-gray-500"></div>
          </div>
          
          <button @click="store.calibrateNorth" 
                  class="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 w-7 h-7 bg-blue-600 hover:bg-blue-500 rounded-full text-white text-xs font-bold flex items-center justify-center shadow-lg transition-all active:scale-95 z-10">
            ↑
          </button>
          <button @click="store.calibrateSouth"
                  class="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1 w-7 h-7 bg-blue-600 hover:bg-blue-500 rounded-full text-white text-xs font-bold flex items-center justify-center shadow-lg transition-all active:scale-95 z-10">
            ↓
          </button>
          <button @click="store.calibrateEast"
                  class="absolute right-0 top-1/2 translate-x-1 -translate-y-1/2 w-7 h-7 bg-blue-600 hover:bg-blue-500 rounded-full text-white text-xs font-bold flex items-center justify-center shadow-lg transition-all active:scale-95 z-10">
            →
          </button>
          <button @click="store.calibrateWest"
                  class="absolute left-0 top-1/2 -translate-x-1 -translate-y-1/2 w-7 h-7 bg-blue-600 hover:bg-blue-500 rounded-full text-white text-xs font-bold flex items-center justify-center shadow-lg transition-all active:scale-95 z-10">
            ←
          </button>
        </div>
        
        <!-- Fine Adjustment Slider -->
        <div class="mb-2">
          <label class="text-gray-500 text-xs">微调: {{ store.heading.toFixed(0) }}°</label>
          <input type="range" v-model.number="store.heading" min="0" max="359" step="1" class="w-full" />
        </div>
        
        <!-- Compass Sensor -->
        <button v-if="!store.useDeviceOrientation"
                @click="store.enableCompass"
                class="w-full py-2 bg-amber-600 hover:bg-amber-500 rounded text-white text-xs font-medium transition-colors">
          🧭 使用设备指南针
        </button>
        <button v-else
                @click="store.disableCompass"
                class="w-full py-2 bg-gray-600 hover:bg-gray-500 rounded text-white text-xs font-medium transition-colors">
          停止使用指南针
        </button>
      </div>

      <!-- Zoom -->
      <div>
        <label class="text-gray-400 text-xs">缩放: {{ store.zoom.toFixed(1) }}x</label>
        <input type="range" v-model.number="store.zoom" min="0.3" max="3" step="0.1" class="w-full" />
      </div>

      <!-- Toggles -->
      <div class="flex flex-col gap-2">
        <label class="flex items-center gap-2 text-sm">
          <input type="checkbox" v-model="store.showLabels" /> 星名标签
        </label>
        <label class="flex items-center gap-2 text-sm">
          <input type="checkbox" v-model="store.showConstLines" /> 星座连线
        </label>
        <label class="flex items-center gap-2 text-sm">
          <input type="checkbox" v-model="store.showGrid" /> 坐标网格
        </label>
      </div>

      <!-- Star Info -->
      <div v-if="store.selectedStar" class="bg-gray-800 rounded-xl p-3">
        <h3 class="text-amber-400 font-bold">{{ store.selectedStar.name }}</h3>
        <div class="text-xs text-gray-300 mt-2 space-y-1">
          <p>赤经: {{ store.selectedStar.ra.toFixed(2) }}h</p>
          <p>赤纬: {{ store.selectedStar.dec.toFixed(2) }}°</p>
          <p>视星等: {{ store.selectedStar.mag }}</p>
          <p>光谱型: {{ store.selectedStar.spectral }}</p>
        </div>
      </div>

      <!-- Constellation list -->
      <div class="text-xs">
        <h4 class="text-gray-400 mb-1">可见星座</h4>
        <div v-for="c in store.CONSTELLATIONS" :key="c.name" class="py-1 text-gray-300">
          {{ c.nameCn }} <span class="text-gray-500">({{ c.name }})</span>
        </div>
      </div>

      <div class="text-xs text-gray-500 mt-auto">
        LST: {{ store.localSiderealTime.toFixed(2) }}h
      </div>
    </div>

    <!-- Sky Canvas -->
    <div class="flex-1 relative">
      <StarCanvas />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useSkyStore } from './store/sky'
import StarCanvas from './components/StarCanvas.vue'

const store = useSkyStore()
const dateStr = ref(new Date().toISOString().slice(0, 16))
function updateDate() { store.viewDate = new Date(dateStr.value) }

const headingText = computed(() => {
  const h = ((store.heading % 360) + 360) % 360
  if (h >= 337.5 || h < 22.5) return '北 ↑'
  if (h >= 22.5 && h < 67.5) return '东北 ↗'
  if (h >= 67.5 && h < 112.5) return '东 →'
  if (h >= 112.5 && h < 157.5) return '东南 ↘'
  if (h >= 157.5 && h < 202.5) return '南 ↓'
  if (h >= 202.5 && h < 247.5) return '西南 ↙'
  if (h >= 247.5 && h < 292.5) return '西 ←'
  return '西北 ↖'
})
</script>
