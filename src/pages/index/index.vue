<template>
  <view class="page">
    <view class="status-bar"></view>

    <view class="hud">
      <text class="level">第 {{ level }} 关</text>
      <view class="stats">
        <view class="stat">
          <text class="stat-num">{{ moves }}</text>
          <text class="stat-label">当前步数</text>
        </view>
        <view class="stat">
          <text class="stat-num">{{ completed }} / 5</text>
          <text class="stat-label">完成瓶子</text>
        </view>
        <view class="stat">
          <text class="stat-num">{{ elapsedText }}</text>
          <text class="stat-label">用时</text>
        </view>
      </view>
    </view>

    <view class="board">
      <view class="rows">
        <view class="row" v-for="(row, rowIndex) in rows" :key="rowIndex">
          <view
            class="bottle-wrap"
            v-for="tubeIndex in row"
            :key="tubeIndex"
            :class="bottleClass(tubeIndex)"
            @tap="onTubeTap(tubeIndex)"
          >
            <view class="bottle-shadow"></view>
            <view class="bottle">
              <view class="rim"></view>
              <view class="glass">
                <view class="inner">
                  <view
                    class="liquid"
                    v-for="(color, layerIndex) in tubes[tubeIndex]"
                    :key="layerIndex"
                    :class="'c-' + color"
                  ></view>
                  <view class="bottom-light"></view>
                </view>
                <view class="target-ring" v-if="isTarget(tubeIndex)"></view>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <view class="controls">
      <button class="btn" hover-class="btn-hover" @tap="undo">撤销</button>
      <button class="btn" hover-class="btn-hover" @tap="restart">重开</button>
      <button class="btn primary" hover-class="btn-hover" @tap="hint">提示</button>
    </view>

    <view class="overlay" v-if="showGuide">
      <view class="card">
        <view class="card-icon">?</view>
        <text class="card-title">怎么玩</text>
        <view class="guide-steps">
          <view class="guide-step"><text class="guide-num">1</text><text>点击一个瓶子，选中瓶口同色水块。</text></view>
          <view class="guide-step"><text class="guide-num">2</text><text>再点空瓶或同色瓶口即可倒水。</text></view>
          <view class="guide-step"><text class="guide-num">3</text><text>每瓶装满 4 格且颜色一致即完成。</text></view>
        </view>
        <view class="actions">
          <button class="btn primary" hover-class="btn-hover" @tap="closeGuide">开始游戏</button>
        </view>
      </view>
    </view>

    <view class="overlay" v-if="showWin">
      <view class="card">
        <view class="card-icon success">✓</view>
        <text class="card-title">通关成功</text>
        <view class="stars">★★★</view>
        <view class="actions">
          <button class="btn" hover-class="btn-hover" @tap="restart">再来一次</button>
          <button class="btn primary" hover-class="btn-hover" @tap="nextLevel">下一关</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import {
  TOTAL_LEVELS,
  createLevel,
  cloneTubes,
  pour,
  canPour,
  isSolved,
  completedCount,
  findSolution,
  formatTime
} from '../../utils/game.js'

const STORAGE_UNLOCKED = 'ws_unlocked_level'
const STORAGE_GUIDE = 'ws_guide_seen'
const STORAGE_BEST = 'ws_best_'

const level = ref(1)
const tubes = ref([])
const selected = ref(-1)
const moves = ref(0)
const history = ref([])
const hintPair = ref(null)
const hintPlan = ref([])
const showGuide = ref(false)
const showWin = ref(false)
const elapsed = ref(0)

let startTime = 0
let timer = null

const completed = computed(() => completedCount(tubes.value))
const elapsedText = computed(() => formatTime(elapsed.value))

const rows = computed(() => {
  const list = tubes.value.map((_, i) => i)
  if (list.length === 7) return [list.slice(0, 3), list.slice(3)]
  const result = []
  for (let i = 0; i < list.length; i += 4) result.push(list.slice(i, i + 4))
  return result
})

function stopTimer() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

function startTimer() {
  stopTimer()
  startTime = Date.now()
  elapsed.value = 0
  timer = setInterval(() => {
    elapsed.value = Math.floor((Date.now() - startTime) / 1000)
  }, 1000)
}

function safeStorageGet(key, fallback) {
  try {
    const value = uni.getStorageSync(key)
    return value === '' || value === null || value === undefined ? fallback : value
  } catch (e) {
    return fallback
  }
}

function safeStorageSet(key, value) {
  try {
    uni.setStorageSync(key, value)
  } catch (e) {}
}

function vibrate() {
  try {
    uni.vibrateShort()
  } catch (e) {}
}

function loadLevel(n) {
  stopTimer()
  level.value = Math.max(1, Math.min(TOTAL_LEVELS, n))
  tubes.value = createLevel(level.value)
  selected.value = -1
  moves.value = 0
  history.value = []
  hintPair.value = null
  hintPlan.value = []
  showWin.value = false
  startTimer()
}

function onTubeTap(index) {
  if (showGuide.value || showWin.value) return
  hintPair.value = null
  const tube = tubes.value[index]

  if (selected.value === -1) {
    if (!tube.length) {
      uni.showToast({ title: '空瓶不能倒水', icon: 'none' })
      return
    }
    selected.value = index
    return
  }

  if (selected.value === index) {
    selected.value = -1
    return
  }

  const from = selected.value
  const result = pour(tubes.value, from, index)
  if (result) {
    const plan = hintPlan.value
    if (plan.length && plan[0].from === from && plan[0].to === index) {
      hintPlan.value = plan.slice(1)
    } else {
      hintPlan.value = []
    }
    history.value.push({ tubes: cloneTubes(tubes.value), moves: moves.value })
    tubes.value = result.tubes
    moves.value += 1
    selected.value = -1
    vibrate()
    if (isSolved(tubes.value)) finishLevel()
  } else if (tube.length) {
    selected.value = index
  } else {
    uni.showToast({ title: '不能倒入该瓶', icon: 'none' })
  }
}

function isSelected(index) {
  if (hintPair.value) return hintPair.value.from === index
  return selected.value === index
}

function isTarget(index) {
  if (index === selected.value && !hintPair.value) return false
  if (hintPair.value) return hintPair.value.to === index
  if (selected.value >= 0 && selected.value !== index) {
    return canPour(tubes.value, selected.value, index)
  }
  return false
}

function bottleClass(index) {
  const classes = []
  if (isSelected(index)) classes.push('is-selected')
  if (isTarget(index)) classes.push('is-target')
  return classes
}

function undo() {
  if (showGuide.value || showWin.value) return
  if (!history.value.length) {
    uni.showToast({ title: '没有可撤销的操作', icon: 'none' })
    return
  }
  const last = history.value.pop()
  tubes.value = last.tubes
  moves.value = last.moves
  selected.value = -1
  hintPair.value = null
  hintPlan.value = []
}

function restart() {
  if (showGuide.value) return
  loadLevel(level.value)
}

function hint() {
  if (showGuide.value || showWin.value) return
  let plan = hintPlan.value
  if (!plan.length) {
    plan = findSolution(tubes.value) || []
    hintPlan.value = plan
  }
  if (!plan.length) {
    uni.showToast({ title: '当前局面无解，请撤销或重开', icon: 'none' })
    return
  }
  selected.value = -1
  hintPair.value = plan[0]
  vibrate()
}

function finishLevel() {
  stopTimer()
  showWin.value = true
  vibrate()
  const unlocked = Number(safeStorageGet(STORAGE_UNLOCKED, 1))
  const next = Math.min(TOTAL_LEVELS, level.value + 1)
  if (next > unlocked) safeStorageSet(STORAGE_UNLOCKED, next)
  const bestKey = STORAGE_BEST + level.value
  const best = Number(safeStorageGet(bestKey, 0))
  if (!best || moves.value < best) safeStorageSet(bestKey, moves.value)
}

function nextLevel() {
  if (level.value >= TOTAL_LEVELS) {
    showWin.value = false
    uni.showToast({ title: '已通关全部关卡', icon: 'none' })
    return
  }
  loadLevel(level.value + 1)
}

function closeGuide() {
  showGuide.value = false
  safeStorageSet(STORAGE_GUIDE, 1)
}

onMounted(() => {
  const seen = safeStorageGet(STORAGE_GUIDE, 0)
  showGuide.value = !seen
  const unlocked = Number(safeStorageGet(STORAGE_UNLOCKED, 1))
  loadLevel(Math.min(TOTAL_LEVELS, unlocked))
})

onUnmounted(() => {
  stopTimer()
})
</script>

<style scoped>
.page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #eaf9ff;
  padding-bottom: env(safe-area-inset-bottom);
}

.status-bar {
  height: var(--status-bar-height);
  min-height: 32rpx;
  background: linear-gradient(180deg, #f7fbff, #fff);
}

.hud {
  padding: 20rpx 28rpx 24rpx;
  background: linear-gradient(135deg, #f3f9ff, #e9f4ff);
  border-bottom: 2rpx solid #d9e9f6;
}

.level {
  display: block;
  width: 168rpx;
  line-height: 56rpx;
  text-align: center;
  margin: 0 auto;
  background: #2f8cff;
  color: #fff;
  font-size: 28rpx;
  font-weight: 800;
  border-radius: 999rpx;
  box-shadow: 0 8rpx 20rpx rgba(47, 140, 255, 0.28);
}

.stats {
  display: flex;
  gap: 16rpx;
  margin-top: 20rpx;
}

.stat {
  flex: 1;
  background: rgba(255, 255, 255, 0.9);
  border: 2rpx solid #d9e9f6;
  border-radius: 20rpx;
  padding: 12rpx 10rpx;
  text-align: center;
}

.stat-num {
  display: block;
  font-size: 30rpx;
  font-weight: 800;
  line-height: 1.1;
  color: #17324a;
}

.stat-label {
  display: block;
  font-size: 18rpx;
  color: #6d8798;
  margin-top: 6rpx;
}

.board {
  flex: 1;
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 36rpx 20rpx;
  background: radial-gradient(circle at 28% 18%, rgba(255, 255, 255, 0.65), transparent 34%),
    linear-gradient(180deg, #c6f1f7 0%, #8ddcea 55%, #62c9dd 100%);
}

.board::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: repeating-radial-gradient(circle at 18% 82%, transparent 0 44rpx, rgba(255, 255, 255, 0.16) 45rpx 48rpx);
  opacity: 0.8;
}

.rows {
  position: relative;
  z-index: 1;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 32rpx;
}

.row {
  display: flex;
  justify-content: center;
  gap: 20rpx;
  width: 100%;
}

.bottle-wrap {
  width: 132rpx;
  height: 300rpx;
  position: relative;
  transition: transform 0.2s;
}

.bottle-shadow {
  position: absolute;
  left: 18rpx;
  right: 18rpx;
  bottom: -10rpx;
  height: 20rpx;
  border-radius: 50%;
  background: rgba(16, 42, 56, 0.32);
  filter: blur(3rpx);
}

.bottle {
  position: relative;
  width: 132rpx;
  height: 300rpx;
  transition: transform 0.2s;
}

/* 瓶口：两道横线的口沿 */
.rim {
  position: absolute;
  top: 0;
  left: 36rpx;
  width: 60rpx;
  height: 26rpx;
  border: 5rpx solid #26333c;
  border-bottom: 0;
  border-radius: 12rpx 12rpx 0 0;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.8), rgba(214, 226, 236, 0.5));
  z-index: 6;
  overflow: hidden;
}

.rim::before,
.rim::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  height: 5rpx;
  background: #26333c;
}

.rim::before { top: 18rpx; }
.rim::after { top: 30rpx; }

/* 瓶身：圆肩直筒一体轮廓，卡通粗描边 + 半透明白玻璃 */
.glass {
  position: absolute;
  top: 24rpx;
  left: 0;
  width: 132rpx;
  height: 276rpx;
  border: 5rpx solid #26333c;
  border-radius: 42rpx 42rpx 24rpx 24rpx;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.72) 0 10%, rgba(255, 255, 255, 0.12) 26%, rgba(255, 255, 255, 0.05) 55%, rgba(214, 226, 236, 0.4) 100%);
  box-sizing: border-box;
  z-index: 4;
}

.inner {
  position: absolute;
  left: 0;
  right: 0;
  top: 44rpx;
  bottom: 0;
  overflow: hidden;
  border-radius: 0 0 20rpx 20rpx;
  background: linear-gradient(180deg, rgba(196, 238, 246, 0.18), rgba(196, 238, 246, 0) 30%);
  display: flex;
  flex-direction: column-reverse;
}

/* 液体：纯色无渐变，贴合卡通原作 */
.liquid {
  width: 100%;
  height: 55rpx;
  flex: none;
}

.c-0 { background: #f23a7b; }
.c-1 { background: #00a8e8; }
.c-2 { background: #f7d400; }
.c-3 { background: #2ecc5b; }
.c-4 { background: #9b59d0; }

/* 瓶底左侧短横高光 */
.bottom-light {
  position: absolute;
  left: 16rpx;
  bottom: 8rpx;
  width: 34rpx;
  height: 8rpx;
  border-radius: 6rpx;
  background: rgba(255, 255, 255, 0.8);
  z-index: 3;
}

.target-ring {
  position: absolute;
  left: -14rpx;
  right: -14rpx;
  top: -6rpx;
  bottom: -6rpx;
  border: 4rpx dashed #22c58b;
  border-radius: 24rpx 24rpx 34rpx 34rpx;
  z-index: 8;
  box-sizing: border-box;
}

.is-selected .bottle {
  transform: translateY(-22rpx);
}

.is-selected .glass {
  box-shadow: 0 0 0 8rpx rgba(47, 140, 255, 0.22), 0 18rpx 30rpx rgba(47, 140, 255, 0.32);
}

.is-selected .rim {
  border-color: #2f8cff;
}

.is-selected .rim::before,
.is-selected .rim::after {
  background: #2f8cff;
}

.is-target .glass {
  box-shadow: 0 0 0 6rpx rgba(34, 197, 139, 0.2);
}

.controls {
  display: flex;
  gap: 16rpx;
  padding: 20rpx 28rpx 28rpx;
  background: #fff;
  border-top: 2rpx solid #d9e9f6;
}

.btn {
  flex: 1;
  height: 80rpx;
  line-height: 76rpx;
  margin: 0;
  padding: 0;
  border-radius: 20rpx;
  border: 2rpx solid #d9e9f6;
  background: #fff;
  color: #17324a;
  font-size: 26rpx;
  font-weight: 700;
}

.btn.primary {
  background: #2f8cff;
  border-color: #2f8cff;
  color: #fff;
}

.btn-hover {
  opacity: 0.82;
}

.overlay {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(15, 42, 63, 0.42);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 36rpx;
  z-index: 99;
}

.card {
  width: 100%;
  max-width: 640rpx;
  background: #fff;
  border-radius: 36rpx;
  padding: 44rpx 36rpx;
  text-align: center;
  box-shadow: 0 20rpx 45rpx rgba(15, 42, 63, 0.24);
}

.card-icon {
  width: 110rpx;
  height: 110rpx;
  line-height: 110rpx;
  margin: 0 auto 20rpx;
  border-radius: 50%;
  background: #e8f2ff;
  color: #2f8cff;
  font-size: 54rpx;
  font-weight: 800;
}

.card-icon.success {
  background: #e7faf3;
  color: #22c58b;
}

.card-title {
  display: block;
  font-size: 38rpx;
  font-weight: 800;
  color: #17324a;
}

.stars {
  font-size: 54rpx;
  letter-spacing: 12rpx;
  color: #ffb02e;
  margin: 20rpx 0 36rpx;
}

.guide-steps {
  text-align: left;
  margin: 28rpx 0 36rpx;
}

.guide-step {
  display: flex;
  gap: 16rpx;
  align-items: flex-start;
  margin: 18rpx 0;
  font-size: 24rpx;
  line-height: 1.5;
  color: #17324a;
}

.guide-num {
  flex: none;
  width: 40rpx;
  height: 40rpx;
  line-height: 40rpx;
  border-radius: 50%;
  background: #2f8cff;
  color: #fff;
  text-align: center;
  font-size: 22rpx;
  font-weight: 800;
}

.actions {
  display: flex;
  gap: 16rpx;
}

@media (min-width: 768px) {
  .page {
    max-width: 480px;
    margin: 0 auto;
    box-shadow: 0 0 80rpx rgba(23, 50, 74, 0.18);
  }
}
</style>
