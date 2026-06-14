import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { STARS, CONSTELLATIONS } from '../data/stars'
import type { Star } from '../types'

export const useSkyStore = defineStore('sky', () => {
  const viewDate = ref(new Date())
  const zoom = ref(1.0)
  const panX = ref(0)
  const panY = ref(0)
  const showLabels = ref(true)
  const showConstLines = ref(true)
  const showGrid = ref(true)
  const selectedStar = ref<Star | null>(null)
  const searchQuery = ref('')
  const latitude = ref(39.9) // Beijing default
  const heading = ref(0) // 0 = 北朝上, 90 = 东朝上, 180 = 南朝上, 270 = 西朝上
  const useDeviceOrientation = ref(false)
  const compassAvailable = ref(false)

  const localSiderealTime = computed(() => {
    const d = viewDate.value
    const jd = d.getTime() / 86400000 + 2440587.5
    const T = (jd - 2451545.0) / 36525.0
    let lst = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + T * T * (0.000387933 - T / 38710000)
    lst = ((lst % 360) + 360) % 360
    return lst / 15 // convert to hours
  })

  const filteredStars = computed(() => {
    if (!searchQuery.value) return []
    const q = searchQuery.value.toLowerCase()
    return STARS.filter(s => s.name.toLowerCase().includes(q)).slice(0, 5)
  })

  function projectStar(ra: number, dec: number, cx: number, cy: number, scale: number): [number, number] {
    const ha = (localSiderealTime.value - ra) * 15 * Math.PI / 180
    const decRad = dec * Math.PI / 180
    const latRad = latitude.value * Math.PI / 180

    const alt = Math.asin(Math.sin(decRad) * Math.sin(latRad) + Math.cos(decRad) * Math.cos(latRad) * Math.cos(ha))
    const az = Math.atan2(-Math.cos(decRad) * Math.sin(ha), Math.sin(decRad) * Math.cos(latRad) - Math.cos(decRad) * Math.sin(latRad) * Math.cos(ha))

    if (alt < -0.1) return [-999, -999]

    const headingRad = heading.value * Math.PI / 180
    const azAdjusted = az - headingRad

    const r = (Math.PI / 2 - alt) * scale * 0.45
    const x = cx + panX.value + r * Math.sin(azAdjusted)
    const y = cy + panY.value - r * Math.cos(azAdjusted)
    return [x, y]
  }

  function calibrateNorth() { heading.value = 0 }
  function calibrateSouth() { heading.value = 180 }
  function calibrateEast() { heading.value = 90 }
  function calibrateWest() { heading.value = 270 }

  function getAzimuthLabel(az: number, cx: number, cy: number, scale: number): [number, number, string] {
    const headingRad = heading.value * Math.PI / 180
    const azRad = az * Math.PI / 180 - headingRad
    const r = (Math.PI / 2) * scale * 0.45 + 25
    const x = cx + panX.value + r * Math.sin(azRad)
    const y = cy + panY.value - r * Math.cos(azRad)
    const labels: Record<number, string> = { 0: '北', 90: '东', 180: '南', 270: '西' }
    return [x, y, labels[az] || '']
  }

  async function enableCompass() {
    if (typeof (window as any).DeviceOrientationEvent !== 'undefined') {
      if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
        try {
          const permission = await (DeviceOrientationEvent as any).requestPermission()
          if (permission === 'granted') {
            compassAvailable.value = true
            useDeviceOrientation.value = true
            window.addEventListener('deviceorientation', handleOrientation)
          }
        } catch (e) {
          console.log('Compass permission denied')
        }
      } else {
        compassAvailable.value = true
        useDeviceOrientation.value = true
        window.addEventListener('deviceorientation', handleOrientation)
      }
    }
  }

  function disableCompass() {
    useDeviceOrientation.value = false
    window.removeEventListener('deviceorientation', handleOrientation)
  }

  function handleOrientation(event: DeviceOrientationEvent) {
    if (!useDeviceOrientation.value) return
    if (event.alpha !== null) {
      heading.value = 360 - event.alpha
    }
  }

  function starRadius(mag: number): number {
    return Math.max(1, 5 - mag) * zoom.value
  }

  function spectralColor(spectral: string): string {
    const colors: Record<string, string> = {
      'O': '#9bb0ff', 'B': '#aabfff', 'A': '#cad7ff',
      'F': '#f8f7ff', 'G': '#fff4ea', 'K': '#ffd2a1', 'M': '#ffcc6f'
    }
    return colors[spectral] || '#ffffff'
  }

  function selectStar(x: number, y: number, cx: number, cy: number, scale: number) {
    let closest: Star | null = null
    let minDist = 20
    for (const star of STARS) {
      const [sx, sy] = projectStar(star.ra, star.dec, cx, cy, scale)
      const dist = Math.hypot(sx - x, sy - y)
      if (dist < minDist) { minDist = dist; closest = star }
    }
    selectedStar.value = closest
  }

  return {
    viewDate, zoom, panX, panY, showLabels, showConstLines, showGrid,
    selectedStar, searchQuery, latitude, localSiderealTime, filteredStars,
    heading, useDeviceOrientation, compassAvailable,
    projectStar, starRadius, spectralColor, selectStar,
    calibrateNorth, calibrateSouth, calibrateEast, calibrateWest,
    getAzimuthLabel, enableCompass, disableCompass,
    STARS, CONSTELLATIONS
  }
})
